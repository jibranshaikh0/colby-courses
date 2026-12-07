// React port of reviews/ui.js. User-generated content renders as React text
// only - never innerHTML - so review text cannot inject markup.
import React, { useState } from 'react';
import { Button } from '@astryxdesign/core';
import { QUESTIONS, FOOTNOTE } from '@reviews/survey.js';
import { MIN_REVIEWS_FOR_DISPLAY } from '@reviews/config.js';
import { formatScore } from '@reviews/score.js';
import { backend } from '@reviews/api.js';

const TERMS = ['Fall 2026', 'Spring 2026', 'Fall 2025', 'Spring 2025', 'Earlier'];

export default function ReviewsSection({ courseId, instructorId, term, testMode }) {
  // version bumps after sign-in/out/submit so stats and forms re-read the backend.
  const [version, setVersion] = useState(0);
  const refresh = () => setVersion(v => v + 1);
  const user = backend.currentUser();
  const stats = backend.publicStats(courseId, instructorId);

  return (
    <div className="student-reviews" data-version={version}>
      <p className="sr-head">
        {testMode ? 'Student reviews (Rate A Mule)' : 'Student reviews (Rate A Mule, Colby email verified)'}
        {backend.kind === 'mock' && (
          <span className="sr-mock">{testMode
            ? 'TEST SIMULATION - no real accounts, no email, test entries stay in this browser'
            : 'LOCAL MOCK PREVIEW - no email is sent, entries stay in this browser'}</span>
        )}
      </p>
      <div className="sr-stats">
        {stats.n === 0 ? (
          <p className="sr-none">No student reviews yet.</p>
        ) : stats.gated ? (
          <p className="sr-gate">{stats.n} student review{stats.n === 1 ? '' : 's'} - scores and comments appear once {MIN_REVIEWS_FOR_DISPLAY} are published.</p>
        ) : (
          <>
            <p className="sr-score">
              <span className="sr-value">Student score: {formatScore(stats.score)}</span>
              {' (easier ↑ / harder ↓)  n = ' + stats.n + ' reviews '}
              {stats.limited && <span className="sr-limited">Limited data</span>}
            </p>
            <ul className="sr-comments">
              {stats.comments.map(c => (
                <li key={c.id} className="sr-comment">
                  <span className="sr-term">{c.term}: </span>
                  <span className="sr-text">{c.comment}</span>
                  {user && <ReportButton user={user} commentId={c.id} />}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <p className="sr-foot">{testMode
        ? 'TEST SIMULATION: every student score and review shown here is simulated and stays in this browser. In the real feature: ' + FOOTNOTE
        : FOOTNOTE}</p>
      {user ? (
        <SignedIn user={user} courseId={courseId} instructorId={instructorId} term={term}
                  testMode={testMode} refresh={refresh} />
      ) : (
        <SignIn testMode={testMode} refresh={refresh} />
      )}
    </div>
  );
}

function ReportButton({ user, commentId }) {
  const [label, setLabel] = useState('Report');
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="sr-report" disabled={done} onClick={() => {
      const r = backend.reportReview(user, commentId);
      if (r.ok && r.hidden) setLabel('Hidden pending moderation');
      else if (r.ok) setLabel('Reported');
      else setLabel(r.error);
      setDone(true);
    }}>{label}</button>
  );
}

function SignedIn({ user, courseId, instructorId, term, testMode, refresh }) {
  const mine = backend.myReviews(user, courseId, instructorId);
  const how = testMode ? 'Signed in (simulated) as '
    : backend.kind === 'mock' ? 'Signed in (mock) as '
    : 'Signed in as ';
  return (
    <>
      <p className="sr-user">{how + user.email}</p>
      <div><Button label="Sign out" variant="secondary" size="sm" onClick={() => { backend.signOut(); refresh(); }} /></div>
      <ReviewForm user={user} courseId={courseId} instructorId={instructorId} term={term} refresh={refresh} />
      {mine.length > 0 && (
        <ul className="sr-mine">
          {mine.map((r, i) => (
            <li key={i} className="sr-minerow">
              Your review: score {formatScore(r.score)} - {r.status === 'pending' ? 'pending moderation (only you can see it)' : r.status}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function SignIn({ testMode, refresh }) {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [codeSent, setCodeSent] = useState(null); // { mockCode } | { emailed: email }
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async () => {
    setBusy(true);
    let r;
    try { r = await backend.sendCode(email); }
    catch { setMsg('Sign-in is unavailable right now.'); setBusy(false); return; }
    setBusy(false);
    if (!r.ok) { setMsg(r.error); return; }
    setMsg('');
    // SIMULATED (mock only): the code is shown on screen because no email exists
    // in the mock. The real backend emails the code; never display one here.
    if (r.mockCode !== undefined) setCodeSent({ mockCode: r.mockCode });
    else setCodeSent({ emailed: email.trim() });
  };
  const verify = async () => {
    let v;
    try { v = await backend.verifyCode(email, code); }
    catch { setMsg('Sign-in is unavailable right now.'); return; }
    if (!v.ok) { setMsg(v.error); return; }
    refresh();
  };

  return (
    <div className="sr-signin">
      <p className="sr-label">{testMode
        ? 'Simulated sign-in: enter any @colby.edu-shaped address to try the review flow. No email exists in this test and nothing is verified.'
        : 'Sign in with your @colby.edu email to leave a review.'}</p>
      <div className="sr-input-row">
        <input type="email" className="sr-email" placeholder="you@colby.edu"
               value={email} onChange={e => setEmail(e.target.value)} />
        <Button label={testMode ? 'Get test code' : 'Send code'} variant="secondary" size="sm"
                isDisabled={busy} onClick={send} />
      </div>
      {codeSent?.mockCode !== undefined && (
        <p className="sr-mockcode">{(testMode
          ? 'SIMULATED: no email was sent. Your test code is '
          : 'MOCK: no email was sent. Your code is ') + codeSent.mockCode}</p>
      )}
      {codeSent?.emailed && <p className="sr-mockcode">A 6-digit code was sent to {codeSent.emailed}. Check your email.</p>}
      {codeSent && (
        <div className="sr-input-row">
          <input className="sr-email" inputMode="numeric" placeholder="6-digit code"
                 value={code} onChange={e => setCode(e.target.value)} />
          <Button label="Verify" variant="primary" size="sm" onClick={verify} />
        </div>
      )}
      {msg && <p className="sr-msg">{msg}</p>}
    </div>
  );
}

function ReviewForm({ user, courseId, instructorId, term, refresh }) {
  const [answers, setAnswers] = useState({});
  const [comment, setComment] = useState('');
  const [termPick, setTermPick] = useState(term);
  const [attested, setAttested] = useState(false);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  // React keys scope each radio group to this form instance, so several open
  // cards never fuse their radios into one group.
  const submit = async () => {
    setMsg('');
    if (!attested) { setMsg('Please confirm you took this course.'); return; }
    setBusy(true);
    let r;
    try {
      r = await backend.submitReview(user, {
        courseId, instructorId, term: termPick, answers, comment,
      });
    } catch {
      setMsg('Reviews are unavailable right now.');
      setBusy(false);
      return;
    }
    setBusy(false);
    if (!r.ok) { setMsg(r.errors.join(' ')); return; }
    refresh();
  };
  return (
    <div className="sr-form">
      <p className="sr-label">Your review (1 = hardest, 5 = easiest for every question)</p>
      {QUESTIONS.map(q => (
        <fieldset key={q.id} className="sr-q">
          <legend className="sr-qtext">{q.text + (q.required ? '' : ' (optional)')}</legend>
          {[1, 2, 3, 4, 5].map(v => (
            <label key={v} className="sr-opt">
              <input type="radio" name={'sr-' + courseId + '-' + q.id} value={v}
                     checked={answers[q.id] === v}
                     onChange={() => setAnswers(a => ({ ...a, [q.id]: v }))} />
              <span className="sr-num">{v}</span>
              <span className="sr-anchor">{q.anchors[v - 1]}</span>
            </label>
          ))}
        </fieldset>
      ))}
      <textarea className="sr-textarea" maxLength={1500}
                placeholder="Optional short comment (max 1500 chars)"
                value={comment} onChange={e => setComment(e.target.value)} />
      <label className="sr-term-pick">
        <span className="sr-label">Term you took the course: </span>
        <select value={termPick} onChange={e => setTermPick(e.target.value)}>
          {TERMS.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
      </label>
      <label className="sr-attest">
        <input type="checkbox" checked={attested} onChange={e => setAttested(e.target.checked)} />
        <span> I took this course in the term selected above.</span>
      </label>
      <div>
        <Button label="Submit review" variant="primary" size="sm" isDisabled={busy} onClick={submit} />
      </div>
      {msg && <p className="sr-msg">{msg}</p>}
    </div>
  );
}
