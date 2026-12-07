import React, { useEffect, useRef, useState } from 'react';
import { Button, CheckboxInput } from '@astryxdesign/core';

export const TEST_OPTIN_KEY = 'rateamule-reviews-test-optin';

export function stripTestParam() {
  const url = new URL(location.href);
  url.searchParams.delete('reviewsTest');
  location.href = url.toString();
}

// Persistent banner pinned to the top of every view while public test mode is
// active. Unmistakable by design: navy bar, gold rule, plain-language wording.
export function TestBanner({ onExit }) {
  return (
    <div className="sr-testbanner" role="status">
      <span className="sr-testbanner-text">
        TEST MODE - student reviews preview. No review or sign-in details are sent; test entries stay in this browser. Identity is SIMULATED - no real accounts, no email.
      </span>
      <button type="button" className="sr-testbanner-exit" onClick={onExit}>Exit test mode</button>
    </div>
  );
}

// Explicit opt-in shown before any review UI appears in public test mode.
// role=dialog without aria-modal: the page behind stays visible and keyboard
// reachable, so claiming modality would lie to assistive technology.
export function TestGate({ onEnter, onLeave }) {
  const [agreed, setAgreed] = useState(false);
  const cardRef = useRef(null);
  useEffect(() => {
    cardRef.current?.focus();
    let interacted = false;
    const mark = () => { interacted = true; };
    window.addEventListener('pointerdown', mark, { once: true, capture: true });
    window.addEventListener('keydown', mark, { once: true, capture: true });
    const settle = () => window.requestAnimationFrame(() => {
      window.removeEventListener('pointerdown', mark, true);
      window.removeEventListener('keydown', mark, true);
      if (!interacted) cardRef.current?.focus();
    });
    if (document.readyState === 'complete') settle();
    else window.addEventListener('load', settle, { once: true });
  }, []);
  return (
    <div className="sr-testgate" role="dialog" aria-labelledby="sr-testgate-title">
      <div className="sr-testgate-card" ref={cardRef} tabIndex={-1}>
        <h2 className="sr-testgate-title" id="sr-testgate-title">Student reviews - public test</h2>
        <p className="sr-testgate-lede">This link opens the student-reviews preview in TEST MODE. Before anything appears:</p>
        <ul className="sr-testgate-facts">
          <li>No review or sign-in details you enter are sent anywhere. Test entries stay in this browser only, in storage reserved for this test.</li>
          <li>Sign-in and identity are SIMULATED. There are no real accounts, no email is sent and nothing is verified.</li>
          <li>Reviews and scores here are simulated and kept separate from the site's imported RateMyProfessors data.</li>
        </ul>
        <div className="sr-testgate-agree">
          <CheckboxInput value={agreed} onChange={setAgreed}
            label="I understand this is a simulation: my entries are not sent and stay in this browser." />
        </div>
        <div className="sr-testgate-actions">
          <Button label="Enter test mode" variant="primary" isDisabled={!agreed} onClick={onEnter} />
          <Button label="Leave" variant="secondary" onClick={onLeave} />
        </div>
      </div>
    </div>
  );
}
