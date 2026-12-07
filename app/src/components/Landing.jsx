import React, { useState } from 'react';
import { Button, Card, TextInput } from '@astryxdesign/core';
import { RMP_FAILED } from '../catalog.js';

function go(hash) {
  if (location.hash === hash) {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    location.hash = hash;
  }
}

function Stat({ label, sub, value, unavailable }) {
  return (
    <Card className="stat-card">
      <div className="stat-n" aria-hidden={unavailable || undefined}>
        {unavailable ? '—' : (value == null ? '…' : value.toLocaleString('en-US'))}
      </div>
      {unavailable && <span className="sr-only">unavailable</span>}
      <div className="stat-l">{label}{sub ? <span className="sub"> {sub}</span> : null}</div>
    </Card>
  );
}

export default function Landing({ term, stats, ratingsOk, dataError, loaded }) {
  const [q, setQ] = useState('');
  const submit = (e) => {
    e.preventDefault();
    const v = q.trim();
    go(v ? '#catalog?q=' + encodeURIComponent(v) : '#catalog?view=all');
  };
  return (
    <>
      <header className="landing-hero"><div className="wrap">
        <p className="eyebrow">Colby College · {term}</p>
        <h1>Rate A Mule 🫏</h1>
        <p className="lede">Every course section from Colby's Workday course search, with RateMyProfessors ratings
          shown only where a review matches both the professor and the course.</p>
        </div></header>
      <main className="wrap">
        <section aria-label="Start here">
          <dl className="stats">
            <Stat label="Course sections" value={loaded ? stats.sections : null} unavailable={!!dataError} />
            <Stat label="Sections with a matched RateMyProfessors rating" value={loaded ? stats.rated : null} unavailable={!!dataError || !ratingsOk} />
            <Stat label="Matched RateMyProfessors reviews" sub="(of 1,467 imported)" value={loaded ? stats.reviews : null} unavailable={!!dataError || !ratingsOk} />
          </dl>
          {dataError && <p className="notice" role="alert">{dataError}</p>}
          {!ratingsOk && !dataError && <p className="notice" role="status">{RMP_FAILED}</p>}
          <form className="hero-search" role="search" aria-label="Search the catalog" onSubmit={submit}>
            <div className="hero-row">
              <div className="hero-q">
                <TextInput
                  label="Search the Fall course catalog"
                  placeholder="Course, instructor or topic"
                  value={q}
                  onChange={setQ}
                />
              </div>
              <Button label="Search" variant="primary" type="submit" />
            </div>
          </form>
          <nav className="ctas" aria-label="Start browsing">
            <Button label="Browse all sections" variant="secondary" onClick={() => go('#catalog?view=all')} />
            <Button label="Group by meeting pattern" variant="secondary" onClick={() => go('#catalog?group=pattern')} />
            <Button label="Rated sections" variant="secondary" onClick={() => go('#catalog?rated=1')} />
          </nav>
          <p className="contribute">Ratings are imported from RateMyProfessors, not submitted here: this site has no review form and no accounts.
            To add a review, post it on <a href="https://www.ratemyprofessors.com">ratemyprofessors.com</a>; it appears here after the
            maintainers refresh and rebuild the data.</p>
        </section>
      </main>
    </>
  );
}
