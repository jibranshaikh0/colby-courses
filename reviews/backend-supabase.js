// REAL backend adapter for Rate A Mule student reviews: Supabase Auth (email
// OTP) + PostgREST over raw fetch, no SDK, matching backend-mock.js's surface.
// Ship-dark: config.js's SUPABASE_URL / SUPABASE_ANON_KEY stay empty until the
// account-owned project exists (docs/reviews-supabase-setup.md); while empty,
// every function throws a loud not-configured error instead of pretending.
//
// Privacy contract mirrors the mock and is enforced server-side by RLS + the
// SECURITY DEFINER public_stats RPC (full SQL in the setup doc):
// - public reads go through public_stats only (count-gated, no user ids);
// - a user can insert and read only their own reviews and reports;
// - first review starts 'pending' (DB trigger), later ones publish;
// - 3 distinct reporters move a review back to 'pending' (DB trigger).
// The service_role key must NEVER appear in this repo.
import { QUESTIONS, SURVEY_VERSION } from './survey.js';
import { validateAnswers, reviewScore } from './score.js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';
import { isColbyEmail } from './backend-mock.js';

export const kind = 'supabase';
export { isColbyEmail };

const SESSION_KEY = 'rateamule-reviews-supabase-session-v1';
const NOT_CONFIGURED =
  'Supabase backend is not configured. The account-owned project, custom SMTP and ' +
  'Turnstile setup must happen first (docs/reviews-supabase-setup.md); use BACKEND="mock" for local preview.';
const NETWORK_ERROR = 'Network error. Check your connection and try again.';

// Injectable seams for tests (no real network in backend-supabase.test.js).
// supabaseUrl/anonKey override config only when explicitly passed.
let _fetch = (...args) => globalThis.fetch(...args);
let _storage = {
  get: (k) => localStorage.getItem(k),
  set: (k, v) => localStorage.setItem(k, v),
  del: (k) => localStorage.removeItem(k),
};
let _url = SUPABASE_URL;
let _anonKey = SUPABASE_ANON_KEY;
export function _init({ fetchImpl, storage, supabaseUrl, anonKey } = {}) {
  if (fetchImpl) _fetch = fetchImpl;
  if (storage) _storage = storage;
  if (supabaseUrl !== undefined) _url = supabaseUrl;
  if (anonKey !== undefined) _anonKey = anonKey;
}

function requireConfigured() {
  if (!_url || !_anonKey) throw new Error(NOT_CONFIGURED);
}

function normalizeEmail(email) { return String(email || '').trim().toLowerCase(); }

function loadSession() {
  try { return JSON.parse(_storage.get(SESSION_KEY)) || null; } catch { return null; }
}
function saveSession(s) { _storage.set(SESSION_KEY, JSON.stringify(s)); }
function clearSession() { _storage.del(SESSION_KEY); }

function baseHeaders() {
  return { apikey: _anonKey, 'Content-Type': 'application/json' };
}
function authHeaders(session) {
  return { ...baseHeaders(), Authorization: 'Bearer ' + session.access_token };
}

async function call(path, { method = 'GET', headers, body } = {}) {
  const res = await _fetch(_url + path, {
    method,
    headers: headers || baseHeaders(),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = null;
  const text = await res.text();
  if (text) { try { data = JSON.parse(text); } catch { data = null; } }
  return { status: res.status, data };
}

function errMsg(data, fallback) {
  return (data && (data.error_description || data.msg || data.message || data.error)) || fallback;
}

async function freshSession() {
  const s = loadSession();
  if (!s || !s.access_token) return null;
  if (s.expires_at && s.expires_at > Date.now() + 30 * 1000) return s;
  if (!s.refresh_token) { clearSession(); return null; }
  try {
    const r = await call('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST', body: { refresh_token: s.refresh_token },
    });
    if (r.status !== 200 || !r.data || !r.data.access_token) { clearSession(); return null; }
    const next = sessionFrom(r.data);
    saveSession(next);
    return next;
  } catch {
    return null; // network down: stay signed out rather than looping
  }
}

function sessionFrom(d) {
  return {
    access_token: d.access_token,
    refresh_token: d.refresh_token,
    expires_at: Date.now() + (Number(d.expires_in) || 3600) * 1000,
    user: { id: d.user && d.user.id, email: d.user && d.user.email },
  };
}

function mapReview(row) {
  return {
    id: row.id,
    userId: row.user_id,
    courseId: row.course_id,
    instructorId: row.instructor_id,
    term: row.term,
    surveyVersion: row.survey_version,
    answers: row.answers,
    comment: row.comment || '',
    score: row.score,
    status: row.status,
    createdAt: row.created_at,
  };
}

function isUniqueViolation(r) {
  return r.status === 409 || (r.data && (r.data.code === '23505' || /duplicate key/i.test(errMsg(r.data, ''))));
}

// Sends a 6-digit email code via Supabase Auth OTP. Turnstile's captcha token,
// when the UI has one, rides along per Supabase's captcha support.
export async function sendCode(email, { captchaToken } = {}) {
  requireConfigured();
  const e = normalizeEmail(email);
  if (!isColbyEmail(e)) return { ok: false, error: 'Only @colby.edu addresses are accepted.' };
  try {
    const r = await call('/auth/v1/otp', {
      method: 'POST',
      body: { email: e, options: { should_create_user: true, ...(captchaToken ? { captcha_token: captchaToken } : {}) } },
    });
    if (r.status >= 200 && r.status < 300) return { ok: true };
    return { ok: false, error: errMsg(r.data, 'Could not send the code. Try again.') };
  } catch {
    return { ok: false, error: NETWORK_ERROR };
  }
}

export async function verifyCode(email, code) {
  requireConfigured();
  const e = normalizeEmail(email);
  try {
    const r = await call('/auth/v1/verify', {
      method: 'POST',
      body: { type: 'email', email: e, token: String(code).trim() },
    });
    if (r.status === 200 && r.data && r.data.access_token) {
      const s = sessionFrom(r.data);
      saveSession(s);
      return { ok: true, user: s.user };
    }
    return { ok: false, error: errMsg(r.data, 'Wrong code.') };
  } catch {
    return { ok: false, error: NETWORK_ERROR };
  }
}

export async function currentUser() {
  requireConfigured();
  const s = await freshSession();
  return s && s.user && s.user.id ? { id: s.user.id, email: s.user.email } : null;
}

export async function signOut() {
  requireConfigured();
  const s = loadSession();
  if (s && s.access_token) {
    try { await call('/auth/v1/logout', { method: 'POST', headers: authHeaders(s), body: {} }); }
    catch { /* best effort: local sign-out still applies */ }
  }
  clearSession();
}

// Validates exactly like the mock BEFORE any network call, then inserts.
// Status is assigned by the set_review_status trigger (first review pending),
// and score is computed here with the shared scorer so the stored value always
// matches the survey version.
export async function submitReview(user, { courseId, instructorId = null, term, answers, comment } = {}) {
  requireConfigured();
  const text = String(comment ?? '');
  const cleanAnswers = {};
  for (const q of QUESTIONS) {
    if (answers && q.id in Object(answers)) cleanAnswers[q.id] = answers[q.id];
  }
  const { ok, errors } = validateAnswers(cleanAnswers, QUESTIONS);
  if (!ok) return { ok: false, errors };
  if (text.length > 1500) return { ok: false, errors: ['comment: too long (max 1500)'] };
  const s = await freshSession();
  if (!s) return { ok: false, errors: ['Your sign-in expired. Sign in again.'] };
  try {
    const r = await call('/rest/v1/reviews', {
      method: 'POST',
      headers: { ...authHeaders(s), Prefer: 'return=representation' },
      body: {
        user_id: user.id,
        course_id: courseId,
        instructor_id: instructorId,
        term,
        survey_version: SURVEY_VERSION,
        answers: cleanAnswers,
        comment: text,
        score: reviewScore(cleanAnswers, QUESTIONS),
      },
    });
    if ((r.status === 200 || r.status === 201) && Array.isArray(r.data) && r.data[0]) {
      return { ok: true, review: mapReview(r.data[0]) };
    }
    if (isUniqueViolation(r)) {
      return { ok: false, errors: ['You already reviewed this course/instructor/term.'] };
    }
    return { ok: false, errors: [errMsg(r.data, 'Could not save the review. Try again.')] };
  } catch {
    return { ok: false, errors: [NETWORK_ERROR] };
  }
}

// Public stats come only from the SECURITY DEFINER RPC: count-gated, no user
// identifiers ever leave the database. Shape mirrors the mock verbatim.
export async function publicStats(courseId, instructorId = null) {
  requireConfigured();
  try {
    const r = await call('/rest/v1/rpc/public_stats', {
      method: 'POST',
      body: { course_id: courseId, instructor_id: instructorId },
    });
    if (r.status === 200 && r.data && typeof r.data === 'object') return r.data;
    return { ok: false, error: errMsg(r.data, 'Stats unavailable.') };
  } catch {
    return { ok: false, error: NETWORK_ERROR };
  }
}

export async function myReviews(user, courseId, instructorId = null) {
  requireConfigured();
  const s = await freshSession();
  if (!s) return [];
  const q = '/rest/v1/reviews?select=*' +
    '&user_id=eq.' + encodeURIComponent(user.id) +
    '&course_id=eq.' + encodeURIComponent(courseId) +
    (instructorId === null ? '&instructor_id=is.null' : '&instructor_id=eq.' + encodeURIComponent(instructorId)) +
    '&status=neq.deleted&order=created_at.desc';
  try {
    const r = await call(q, { headers: authHeaders(s) });
    if (r.status === 200 && Array.isArray(r.data)) return r.data.map(mapReview);
    return { ok: false, error: errMsg(r.data, 'Could not load your reviews.') };
  } catch {
    return { ok: false, error: NETWORK_ERROR };
  }
}

// Auto-hide at 3 distinct reporters happens in a DB trigger, so unlike the mock
// this call does not learn the hidden state synchronously; it reports hidden:
// false and the review simply disappears from public view on the next load.
export async function reportReview(reporter, reviewId) {
  requireConfigured();
  const s = await freshSession();
  if (!s) return { ok: false, error: 'Your sign-in expired. Sign in again.' };
  try {
    const r = await call('/rest/v1/reports', {
      method: 'POST',
      headers: { ...authHeaders(s), Prefer: 'return=minimal' },
      body: { review_id: reviewId },
    });
    if (r.status === 200 || r.status === 201) return { ok: true, hidden: false };
    if (isUniqueViolation(r)) return { ok: false, error: 'You already reported this review.' };
    return { ok: false, error: errMsg(r.data, 'Could not send the report. Try again.') };
  } catch {
    return { ok: false, error: NETWORK_ERROR };
  }
}

// Moderation needs the service role or the dashboard - never in this client.
export function moderate() {
  return {
    ok: false,
    error: 'Moderation runs in the Supabase dashboard or with the service role; see docs/reviews-supabase-setup.md.',
  };
}
