import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { REVIEWS_ENABLED } from '@reviews/config.js';
import { DATA, RMP, RMP_FAILED, EMPTY_FILTERS, normalize, rated, orderPatterns,
         fillOptions, subjectLabel, patternLabel, computeStats } from './catalog.js';
import { devPreview, testRequested } from './main.jsx';
import TopNav from './components/TopNav.jsx';
import Landing from './components/Landing.jsx';
import Catalog from './components/Catalog.jsx';
import Footer from './components/Footer.jsx';
import { TestBanner, TestGate, stripTestParam, TEST_OPTIN_KEY } from './components/TestMode.jsx';

const TEST_OPTIN = TEST_OPTIN_KEY;

function routeParams() {
  const h = location.hash;
  return /^#catalog(\?|$)/.test(h) ? new URLSearchParams(h.split('?')[1] || '') : null;
}

async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}

export default function App() {
  // Reviews activation, ported from reviews/boot.js.
  const reviewsActive = REVIEWS_ENABLED || devPreview;
  const [testMode, setTestMode] = useState(false);
  const [needsGate, setNeedsGate] = useState(false);
  useEffect(() => {
    if (reviewsActive || !testRequested) return;
    let optedIn = false;
    try { optedIn = localStorage.getItem(TEST_OPTIN) === '1'; } catch { /* not opted in */ }
    if (optedIn) setTestMode(true); else setNeedsGate(true);
  }, []);
  const exitTestMode = useCallback(() => {
    try {
      localStorage.removeItem(TEST_OPTIN);
      localStorage.removeItem('rateamule-reviews-test-v1');
    } catch { /* navigation still applies */ }
    stripTestParam();
  }, []);

  const [courses, setCourses] = useState([]);
  const [ratingsOk, setRatingsOk] = useState(true);
  const [dataError, setDataError] = useState(null);
  const [term, setTerm] = useState('');
  const [options, setOptions] = useState({ subjects: [], tags: [], patterns: [], patternOrder: [] });

  // Route + filter state. Views: no hash = landing; "#catalog" = catalog with its
  // current state; "#catalog?..." = fresh catalog view (filters reset, then
  // q / group=pattern / rated=1 applied).
  const [view, setView] = useState(() => routeParams() ? 'catalog' : 'landing');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [group, setGroup] = useState('');

  const applyRoute = useCallback((p) => {
    if (!p) { setView('landing'); return; }
    setView('catalog');
    if (Array.from(p.keys()).length) {
      setFilters({
        ...EMPTY_FILTERS,
        q: p.get('q') || '',
        rated: p.get('rated') === '1',
      });
      setGroup(p.get('group') === 'pattern' ? 'pattern' : '');
    }
  }, []);

  useEffect(() => {
    const onHash = () => { applyRoute(routeParams()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', onHash);
    applyRoute(routeParams()); // initial load: honor #catalog?q=... params
    return () => window.removeEventListener('hashchange', onHash);
  }, [applyRoute]);

  // Data loading, ported from init(): ratings are optional and never block the
  // course list; course-data failure is reported in both views.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ratings = getJSON(RMP).then(d => {
        if (!Array.isArray(d)) throw new Error('unexpected ratings format');
        return { ok: true, data: d };
      }).catch(e => ({ ok: false, error: e }));
      let data;
      try {
        data = await getJSON(DATA);
        if (!Array.isArray(data)) throw new Error('unexpected data format');
      } catch (e) {
        if (!cancelled) setDataError('Could not load course data (' + DATA + '): ' + e.message + '. Please reload the page.');
        return;
      }
      if (!data.length) {
        if (!cancelled) setDataError('No course sections are available in the course data.');
        return;
      }
      const r = await ratings;
      const rmpById = new Map();
      if (r.ok) r.data.forEach(x => { if (x && typeof x === 'object' && x.workday_id != null) rmpById.set(String(x.workday_id), x); });
      const built = data.filter(c => c && typeof c === 'object').map(c => normalize(c, rmpById));
      built.forEach(c => { c._rated = rated(c).length > 0; });
      if (cancelled) return;
      const patternOrder = orderPatterns(built);
      setCourses(built);
      setRatingsOk(r.ok);
      setTerm(String(built[0]?.['Starting Academic Period'] ?? ''));
      setOptions({
        subjects: fillOptions(built.map(c => c.subject), subjectLabel),
        tags: fillOptions(built.flatMap(c => c._tags)),
        patterns: patternOrder.map(k => ({ label: patternLabel(k), value: k })),
        patternOrder,
      });
    })();
    return () => { cancelled = true; };
  }, []);

  const stats = useMemo(() => computeStats(courses, ratingsOk), [courses, ratingsOk]);
  const loaded = courses.length > 0;

  return (
    <div className={view === 'landing' ? 'is-landing' : ''}>
      {testMode && <TestBanner onExit={exitTestMode} />}
      {needsGate && (
        <TestGate
          onEnter={() => {
            try { localStorage.setItem(TEST_OPTIN, '1'); } catch { /* banner still marks the mode */ }
            setNeedsGate(false);
            setTestMode(true);
          }}
          onLeave={stripTestParam}
        />
      )}
      <TopNav />
      {view === 'landing' ? (
        <Landing term={term} stats={stats} ratingsOk={ratingsOk} dataError={dataError} loaded={loaded} />
      ) : (
        <Catalog
          courses={courses} options={options} filters={filters} setFilters={setFilters}
          group={group} setGroup={setGroup} ratingsOk={ratingsOk} dataError={dataError}
          reviewsOn={reviewsActive || testMode} testMode={testMode}
        />
      )}
      <Footer />
    </div>
  );
}
