import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { REVIEWS_ENABLED } from '@reviews/config.js';
import { TERMS_MANIFEST, dataUrl, rmpUrl, RMP_FAILED, EMPTY_FILTERS, normalize, rated, orderPatterns,
         fillOptions, subjectLabel, patternLabel, computeStats } from './catalog.js';
import { devPreview, testRequested } from './main.jsx';
import TopNav from './components/TopNav.jsx';
import Landing from './components/Landing.jsx';
import Catalog from './components/Catalog.jsx';
import Footer from './components/Footer.jsx';
import { TestBanner, TestGate, stripTestParam, TEST_OPTIN_KEY } from './components/TestMode.jsx';

const TEST_OPTIN = TEST_OPTIN_KEY;

const DEFAULT_TERM = 'fall2026';
function routeParams() {
  const h = location.hash;
  return /^#catalog(\?|$)/.test(h) ? new URLSearchParams(h.split('?')[1] || '') : null;
}
// The term rides in the hash on both views: #catalog?term=spring2027&q=... and #?term=spring2027.
function hashTerm() {
  const h = location.hash;
  const qi = h.indexOf('?');
  if (qi < 0) return DEFAULT_TERM;
  return new URLSearchParams(h.slice(qi + 1)).get('term') || DEFAULT_TERM;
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
  const [options, setOptions] = useState({ subjects: [], tags: [], patterns: [], patternOrder: [] });

  // Route + filter state. Views: no hash = landing; "#catalog" = catalog with its
  // current state; "#catalog?..." = fresh catalog view (filters reset, then
  // q / group=pattern / rated=1 applied).
  const [view, setView] = useState(() => routeParams() ? 'catalog' : 'landing');
  const [term, setTerm] = useState(() => hashTerm());
  const [terms, setTerms] = useState([{ id: DEFAULT_TERM, label: 'Fall 2026' }]);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [group, setGroup] = useState('');

  // Switching terms: keep the view, reset filters/grouping, retarget the hash.
  const changeTerm = useCallback((t) => {
    if (!t || t === term) return;
    const h = location.hash;
    const base = /^#catalog(\?|$)/.test(h) ? '#catalog' : '#';
    const p = new URLSearchParams(h.includes('?') ? h.slice(h.indexOf('?') + 1) : '');
    if (t === DEFAULT_TERM) p.delete('term'); else p.set('term', t);
    const qs = p.toString();
    location.hash = qs ? base + '?' + qs : base;
    setTerm(t);
    setFilters(EMPTY_FILTERS);
    setGroup('');
  }, [term]);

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
    const onHash = () => {
      applyRoute(routeParams());
      const t = hashTerm();
      setTerm(prev => {
        if (t === prev) return prev;
        setFilters(EMPTY_FILTERS);
        setGroup('');
        return t;
      });
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    applyRoute(routeParams()); // initial load: honor #catalog?q=... params
    return () => window.removeEventListener('hashchange', onHash);
  }, [applyRoute]);

  // Term manifest drives the switcher; a term without data files stays hidden
  // until its data lands.
  useEffect(() => {
    getJSON(TERMS_MANIFEST).then(list => {
      if (Array.isArray(list) && list.length && list.every(t => t && t.id && t.label)) setTerms(list);
    }).catch(() => { /* fall back to the built-in Fall-only list */ });
  }, []);

  // Data loading, ported from init(): ratings are optional and never block the
  // course list; course-data failure is reported in both views. Reloads per term.
  useEffect(() => {
    let cancelled = false;
    const DATA = dataUrl(term), RMP = rmpUrl(term);
    setCourses([]);
    setDataError(null);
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
        if (!cancelled) setDataError('Could not load course data for this term (' + DATA + '): ' + e.message + '. Please reload the page.');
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
      setOptions({
        subjects: fillOptions(built.map(c => c.subject), subjectLabel),
        tags: fillOptions(built.flatMap(c => c._tags)),
        patterns: patternOrder.map(k => ({ label: patternLabel(k), value: k })),
        patternOrder,
      });
    })();
    return () => { cancelled = true; };
  }, [term]);

  const stats = useMemo(() => computeStats(courses, ratingsOk), [courses, ratingsOk]);
  const loaded = courses.length > 0;
  const termLabel = (terms.find(t => t.id === term) || {}).label || term;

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
      <TopNav terms={terms} term={term} onTerm={changeTerm} />
      {view === 'landing' ? (
        <Landing term={termLabel} stats={stats} ratingsOk={ratingsOk} dataError={dataError} loaded={loaded} />
      ) : (
        <Catalog
          courses={courses} options={options} filters={filters} setFilters={setFilters}
          group={group} setGroup={setGroup} ratingsOk={ratingsOk} dataError={dataError}
          reviewsOn={reviewsActive || testMode} testMode={testMode} termLabel={termLabel}
        />
      )}
      <Footer />
    </div>
  );
}
