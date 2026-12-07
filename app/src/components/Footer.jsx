import React from 'react';

export default function Footer() {
  return (
    <footer className="wrap site-footer">
      <div className="footer-inner">
        <p>Made by Jibran Shaikh and Samir Dhami, Colby College, and Humza Sehbai.</p>
        <p>With humble thanks to <a href="https://repose.herakraft.co">Repose</a>, Colby Hacker, and{' '}
          <a href="https://claude.ai">Claude</a>.
          Open source on <a href="https://github.com/jibranshaikh0/colby-courses">GitHub</a>.</p>
        <p>Ratings from <a href="https://www.ratemyprofessors.com">RateMyProfessors</a>, matched per professor AND course.
          "Easiness proxy" maps RMP difficulty 1-5 to Layup List's -1..+1 vote units; it is a linear proxy,
          not a measured Dartmouth score. Sections without a matching professor-course pair show no rating.
          Every rating shows its sample size (n); single-review figures are shown, not hidden.</p>
      </div>
    </footer>
  );
}
