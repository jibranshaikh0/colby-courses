import React, { useState } from 'react';
import { Badge, Card } from '@astryxdesign/core';
import { list, rated, chipText, rowParts, statusVariant, patternLabel, NO_MEETING, RMP_NOTE } from '../catalog.js';
import ReviewsSection from './ReviewsSection.jsx';

const PILL_VARIANT = { Open: 'success', Waitlist: 'warning', Closed: 'error', Other: 'neutral' };

function CourseCard({ course: c, reviewsOn, testMode, termLabel }) {
  const [open, setOpen] = useState(false);
  const status = String(c['Section Status'] ?? '');
  const meta = [c._instructors.join(', ') || 'Staff', c.Credits, c['Enrolled/Capacity']]
    .filter(v => v != null && v !== '').join(' · ');
  const rows = rated(c);
  const meetings = list(c['Section Details']);
  const pat = c._pattern;

  return (
    <Card className="course-card" data-open={open}>
      <button type="button" className="course-summary" aria-expanded={open}
              onClick={() => setOpen(o => !o)}>
        <span className="sum-main">
          <span className="sum-title">
            <span className="code">{c._code}</span>
            <span className="title">{c._title}</span>
          </span>
          <span className="sum-meta">
            <Badge variant={PILL_VARIANT[statusVariant(c)]} label={status || 'Unknown'} />
            <span>{pat === 'none' ? NO_MEETING : pat} · {meta}</span>
          </span>
          {rows.length > 0 && (
            <span className="chips">
              {rows.map((p, i) => <Badge key={i} variant="info" label={chipText(p)} />)}
            </span>
          )}
        </span>
        <span className="marker" aria-hidden="true"></span>
      </button>
      {open && (
        <div className="card-body">
          <p className="when">
            {meetings.length ? meetings.map((m, i) => <React.Fragment key={i}>{m}{i < meetings.length - 1 ? <br /> : null}</React.Fragment>) : NO_MEETING}
          </p>
          {pat !== 'none' && (
            <p className="meta">Meeting pattern: {patternLabel(pat)}
              {pat.indexOf(' + ') >= 0 ? ' (separate meetings, not merged)' : ''}</p>
          )}
          {c['Cross-Listed Title'] && <p className="meta">Cross-listed: {c['Cross-Listed Title']}</p>}
          {c['Inventory Owner'] && <p className="meta">Department: {c['Inventory Owner']}</p>}
          {rows.length > 0 && (
            <div className="rmpblock">
              <p className="rmphead">RateMyProfessors: this professor, this course</p>
              <ul className="rmprows">
                {rows.map((p, i) => {
                  const r = rowParts(p);
                  return <li key={i} className="rmprow"><strong>{r.name}</strong>{r.profile}: {r.text}</li>;
                })}
              </ul>
              <p className="rmpnote">{RMP_NOTE}</p>
            </div>
          )}
          <div className="desc">
            {c._desc.length ? c._desc.map((p, i) => <p key={i}>{p}</p>) : <p>No description.</p>}
          </div>
          {c._tags.length > 0 && (
            <div className="tags">
              {c._tags.map((t, i) => <Badge key={i} variant="neutral" label={t} />)}
            </div>
          )}
          {reviewsOn && (
            <ReviewsSection
              courseId={c._code.replace(/-[^-]*$/, '')}
              sectionId={String(c.workday_id)}
              instructorId={null}
              term={termLabel || 'Fall 2026'}
              testMode={testMode}
            />
          )}
        </div>
      )}
    </Card>
  );
}

export default React.memo(CourseCard);
