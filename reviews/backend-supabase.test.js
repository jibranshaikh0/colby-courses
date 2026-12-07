// Tests for the real Supabase adapter. All network is faked via the injected
// fetchImpl; storage is an in-memory stub. No real request ever leaves Node.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const URL_BASE = 'https://example.supabase.co';
const KEY = 'anon-test-key';

let calls;       // [{url, method, headers, body}]
let responder;   // (call) => {status, data}
let mem;         // storage stub map

function makeStorage() {
  mem = new Map();
  return {
    get: (k) => (mem.has(k) ? mem.get(k) : null),
    set: (k, v) => mem.set(k, String(v)),
    del: (k) => mem.delete(k),
  };
}

function fakeFetch() {
  calls = [];
  return async (url, opts) => {
    const call = {
      url, method: opts.method || 'GET',
      headers: opts.headers || {},
      body: opts.body ? JSON.parse(opts.body) : undefined,
    };
    calls.push(call);
    const r = responder(call);
    return { status: r.status, text: async () => (r.data === undefined ? '' : JSON.stringify(r.data)) };
  };
}

let supa;
beforeEach(async () => {
  responder = () => ({ status: 200, data: {} });
  supa = await import('./backend-supabase.js');
  supa._init({ fetchImpl: fakeFetch(), storage: makeStorage(), supabaseUrl: URL_BASE, anonKey: KEY });
});

const SESSION = {
  access_token: 'tok-1', refresh_token: 'ref-1',
  expires_at: Date.now() + 3600 * 1000,
  user: { id: 'u1', email: 'a@colby.edu' },
};

test('empty config throws a loud not-configured error', async () => {
  const unconfigured = await import('./backend-supabase.js?empty=1');
  // default config.js ships with empty SUPABASE_URL/ANON_KEY
  await assert.rejects(() => unconfigured.sendCode('a@colby.edu'), /not configured/i);
  await assert.rejects(() => unconfigured.publicStats('CS 151', null), /not configured/i);
  assert.equal(unconfigured.moderate().ok, false);
});

test('non-colby emails are rejected client-side before any network call', async () => {
  const r = await supa.sendCode('someone@gmail.com');
  assert.equal(r.ok, false);
  assert.match(r.error, /@colby\.edu/);
  assert.equal(calls.length, 0, 'no request for a rejected address');
});

test('sendCode posts an OTP request with apikey and captcha token', async () => {
  responder = () => ({ status: 200, data: {} });
  const r = await supa.sendCode(' A@Colby.edu ', { captchaToken: 'tok123' });
  assert.equal(r.ok, true);
  assert.equal(calls.length, 1);
  const c = calls[0];
  assert.equal(c.url, URL_BASE + '/auth/v1/otp');
  assert.equal(c.method, 'POST');
  assert.equal(c.headers.apikey, KEY);
  assert.equal(c.body.email, 'a@colby.edu', 'email normalized');
  assert.equal(c.body.options.should_create_user, true);
  assert.equal(c.body.options.captcha_token, 'tok123');
});

test('sendCode maps an API error and a network failure', async () => {
  responder = () => ({ status: 429, data: { msg: 'rate limited' } });
  assert.deepEqual(await supa.sendCode('a@colby.edu'), { ok: false, error: 'rate limited' });
  supa._init({ fetchImpl: async () => { throw new Error('boom'); } });
  const r = await supa.sendCode('a@colby.edu');
  assert.equal(r.ok, false);
  assert.match(r.error, /network/i);
});

test('verifyCode stores the session and returns the user', async () => {
  responder = (c) => {
    assert.equal(c.url, URL_BASE + '/auth/v1/verify');
    assert.equal(c.body.type, 'email');
    assert.equal(c.body.token, '123456');
    return { status: 200, data: { access_token: 'at', refresh_token: 'rt', expires_in: 3600, user: { id: 'u9', email: 'a@colby.edu' } } };
  };
  const r = await supa.verifyCode('a@colby.edu', '123456');
  assert.equal(r.ok, true);
  assert.deepEqual(r.user, { id: 'u9', email: 'a@colby.edu' });
  const stored = JSON.parse(mem.get('rateamule-reviews-supabase-session-v1'));
  assert.equal(stored.access_token, 'at');
  assert.equal(stored.refresh_token, 'rt');
  assert.ok(stored.expires_at > Date.now());
  // wrong code path
  responder = () => ({ status: 403, data: {} });
  const bad = await supa.verifyCode('a@colby.edu', '000000');
  assert.equal(bad.ok, false);
  assert.match(bad.error, /wrong code/i);
});

test('currentUser refreshes an expired session once', async () => {
  mem.set('rateamule-reviews-supabase-session-v1', JSON.stringify({
    ...SESSION, access_token: 'old', expires_at: Date.now() - 1000,
  }));
  responder = (c) => {
    assert.ok(c.url.startsWith(URL_BASE + '/auth/v1/token?grant_type=refresh_token'));
    assert.equal(c.body.refresh_token, 'ref-1');
    return { status: 200, data: { access_token: 'new', refresh_token: 'ref-2', expires_in: 3600, user: SESSION.user } };
  };
  const u = await supa.currentUser();
  assert.deepEqual(u, { id: 'u1', email: 'a@colby.edu' });
  assert.equal(JSON.parse(mem.get('rateamule-reviews-supabase-session-v1')).access_token, 'new');
});

test('currentUser drops a session whose refresh fails', async () => {
  mem.set('rateamule-reviews-supabase-session-v1', JSON.stringify({
    ...SESSION, expires_at: Date.now() - 1000,
  }));
  responder = () => ({ status: 400, data: {} });
  assert.equal(await supa.currentUser(), null);
  assert.equal(mem.get('rateamule-reviews-supabase-session-v1'), undefined);
});

test('submitReview validates answers before any network call', async () => {
  mem.set('rateamule-reviews-supabase-session-v1', JSON.stringify(SESSION));
  const r = await supa.submitReview(SESSION.user, {
    courseId: 'CS 151', instructorId: null, term: 'Fall 2026',
    answers: { q1: 9 }, comment: '',
  });
  assert.equal(r.ok, false);
  assert.ok(r.errors.length > 0);
  assert.equal(calls.length, 0, 'invalid answers must not reach the network');
  const long = await supa.submitReview(SESSION.user, {
    courseId: 'CS 151', instructorId: null, term: 'Fall 2026',
    answers: { q1: 4, q2: 3, q3: 5, q4: 4, q5: null }, comment: 'x'.repeat(1501),
  });
  assert.equal(long.ok, false);
  assert.match(long.errors[0], /1500/);
  assert.equal(calls.length, 0);
});

test('submitReview posts the review and maps 409 to the duplicate error', async () => {
  mem.set('rateamule-reviews-supabase-session-v1', JSON.stringify(SESSION));
  responder = (c) => {
    assert.equal(c.url, URL_BASE + '/rest/v1/reviews');
    assert.equal(c.headers.Authorization, 'Bearer tok-1');
    assert.equal(c.headers.Prefer, 'return=representation');
    assert.equal(c.body.user_id, 'u1');
    assert.equal(c.body.course_id, 'CS 151');
    assert.equal(c.body.instructor_id, null);
    assert.equal(c.body.survey_version, 'v1');
    assert.equal(c.body.status, undefined, 'status is assigned by the DB trigger, never the client');
    assert.equal(typeof c.body.score, 'number');
    return { status: 201, data: [{ id: 'r1', user_id: 'u1', course_id: 'CS 151', instructor_id: null, term: 'Fall 2026', survey_version: 'v1', answers: c.body.answers, comment: '', score: c.body.score, status: 'pending', created_at: 't' }] };
  };
  const r = await supa.submitReview(SESSION.user, {
    courseId: 'CS 151', instructorId: null, term: 'Fall 2026',
    answers: { q1: 4, q2: 3, q3: 5, q4: 4, q5: null }, comment: '',
  });
  assert.equal(r.ok, true);
  assert.equal(r.review.id, 'r1');
  assert.equal(r.review.courseId, 'CS 151');
  responder = () => ({ status: 409, data: { code: '23505', message: 'duplicate key value' } });
  const dupe = await supa.submitReview(SESSION.user, {
    courseId: 'CS 151', instructorId: null, term: 'Fall 2026',
    answers: { q1: 4, q2: 3, q3: 5, q4: 4, q5: null }, comment: '',
  });
  assert.equal(dupe.ok, false);
  assert.match(dupe.errors[0], /already reviewed/);
});

test('publicStats calls the RPC and passes its shape through', async () => {
  const shape = { n: 7, gated: false, score: 0.5, limited: true, comments: [{ id: 'r1', term: 'Fall 2026', comment: 'fine' }] };
  responder = (c) => {
    assert.equal(c.url, URL_BASE + '/rest/v1/rpc/public_stats');
    assert.equal(c.method, 'POST');
    assert.deepEqual(c.body, { course_id: 'CS 151', instructor_id: null });
    assert.equal(c.headers.Authorization, undefined, 'public path uses no bearer token');
    return { status: 200, data: shape };
  };
  assert.deepEqual(await supa.publicStats('CS 151', null), shape);
});

test('myReviews builds the owner-scoped query and maps rows', async () => {
  mem.set('rateamule-reviews-supabase-session-v1', JSON.stringify(SESSION));
  responder = (c) => {
    assert.ok(c.url.startsWith(URL_BASE + '/rest/v1/reviews?'));
    assert.ok(c.url.includes('user_id=eq.u1'));
    assert.ok(c.url.includes('course_id=eq.' + encodeURIComponent('CS 151')));
    assert.ok(c.url.includes('instructor_id=is.null'));
    assert.ok(c.url.includes('status=neq.deleted'));
    assert.equal(c.headers.Authorization, 'Bearer tok-1');
    return { status: 200, data: [{ id: 'r1', user_id: 'u1', course_id: 'CS 151', instructor_id: null, term: 'Fall 2026', survey_version: 'v1', answers: {}, comment: 'x', score: 0.5, status: 'pending', created_at: 't' }] };
  };
  const rows = await supa.myReviews(SESSION.user, 'CS 151', null);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].courseId, 'CS 151');
  assert.equal(rows[0].status, 'pending');
});

test('myReviews uses eq. (not is.) for a non-null instructorId', async () => {
  mem.set('rateamule-reviews-supabase-session-v1', JSON.stringify(SESSION));
  responder = (c) => {
    assert.ok(c.url.includes('instructor_id=eq.prof-7'), c.url);
    assert.ok(!c.url.includes('instructor_id=is.prof-7'), c.url);
    return { status: 200, data: [] };
  };
  const rows = await supa.myReviews(SESSION.user, 'CS 151', 'prof-7');
  assert.deepEqual(rows, []);
});

test('reportReview posts and maps the duplicate-report 409', async () => {
  mem.set('rateamule-reviews-supabase-session-v1', JSON.stringify(SESSION));
  responder = (c) => {
    assert.equal(c.url, URL_BASE + '/rest/v1/reports');
    assert.deepEqual(c.body, { review_id: 'r9' });
    return { status: 201, data: null };
  };
  assert.deepEqual(await supa.reportReview(SESSION.user, 'r9'), { ok: true, hidden: false });
  responder = () => ({ status: 409, data: { code: '23505' } });
  const dupe = await supa.reportReview(SESSION.user, 'r9');
  assert.equal(dupe.ok, false);
  assert.match(dupe.error, /already reported/);
});

test('signOut clears the local session and best-effort calls logout', async () => {
  mem.set('rateamule-reviews-supabase-session-v1', JSON.stringify(SESSION));
  responder = (c) => {
    assert.equal(c.url, URL_BASE + '/auth/v1/logout');
    assert.equal(c.headers.Authorization, 'Bearer tok-1');
    return { status: 204, data: undefined };
  };
  await supa.signOut();
  assert.equal(mem.get('rateamule-reviews-supabase-session-v1'), undefined);
  assert.equal(calls.length, 1);
  // logout failure still clears locally
  mem.set('rateamule-reviews-supabase-session-v1', JSON.stringify(SESSION));
  supa._init({ fetchImpl: async () => { throw new Error('down'); } });
  await supa.signOut();
  assert.equal(mem.get('rateamule-reviews-supabase-session-v1'), undefined);
});
