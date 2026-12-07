// Pure catalog logic, ported line-for-line from the vanilla site's inline
// script (repo-root index.html). No DOM, no React: every function takes data
// and returns data, so the React components stay thin.

export const TERMS_MANIFEST = 'data/terms.json';
export const dataUrl = term => `data/courses-${term}.json`;
export const rmpUrl = term => `data/rmp-course-ratings-${term}.json`;
export const RMP_FAILED = 'RateMyProfessors ratings could not be loaded, so sections are shown without ratings. Course data is unaffected.';
const STATUS = new Set(['Open', 'Waitlist', 'Closed']);
export const NO_MEETING = 'No meeting time listed';
const DAY_ORDER = 'MTWRFSU';
const DAY_NAME = { M: 'Mon', T: 'Tue', W: 'Wed', R: 'Thu', F: 'Fri', S: 'Sat', U: 'Sun' };
// Subject names copied verbatim from official Colby sources; per-code provenance, and the EA/WD conflict
// between the live key page and the 2025-26 PDF, are in subject-names.md (keep the two in sync).
export const SUBJECT_NAMES = {
  AA: "African-American Studies", AM: "American Studies", AN: "Ancient History", AR: "Art",
  AS: "Astronomy", AY: "Anthropology", BC: "Biochemistry", BI: "Biology",
  CH: "Chemistry", CI: "Cinema Studies", CL: "Classics", CN: "Chinese",
  CS: "Computer Science", EA: "East Asian Languages and Cultures", EC: "Economics", ED: "Education",
  EN: "English", ER: "Earth Sciences", ES: "Environmental Studies", FR: "French", GE: "Geology",
  GK: "Greek", GM: "German", GO: "Government", GS: "Global Studies",
  HI: "History", IM: "Independent Major", IS: "Integrated Studies", IT: "Italian",
  JA: "Japanese", JP: "January Courses", JS: "Jewish Studies", LA: "Latin American Studies",
  LT: "Latin", MA: "Mathematics", ML: "Modern Languages (Arabic)", MU: "Music",
  PH: "Physics", PL: "Philosophy", PS: "Psychology", RE: "Religious Studies",
  RU: "Russian", SC: "Statistics", SO: "Sociology", SP: "Spanish",
  SR: "Senior Scholar", ST: "Science, Technology, and Society", TD: "Performance, Theater, and Dance", TL: "Transformative Learning",
  WD: "Writing Department", WG: "Women’s, Gender, and Sexuality Studies"
};

export function list(v) { return v == null ? [] : Array.isArray(v) ? v : [v]; }
export function num(v) { return typeof v === 'number' && Number.isFinite(v) ? v : null; }

// Real recurring meeting pattern: ONE component per meeting string, never merged across meetings
// (lecture MWF + lab R is "MWF + R", not "MWRF"). Components: most days first, then day order.
function dayRank(d) { const i = DAY_ORDER.indexOf(d); return i < 0 ? 99 : i; }
function cmpComp(a, b) {
  if (a === 'TBA' || b === 'TBA') return (a === 'TBA') - (b === 'TBA');
  if (a.length !== b.length) return b.length - a.length;
  for (let i = 0; i < a.length; i++) { const x = dayRank(a[i]) - dayRank(b[i]); if (x) return x; }
  return 0;
}
export function patternKey(c) {
  const comps = list(c['Section Details']).map(s => {
    const seg = String(s).split(' | ').filter(p => /^[MTWRFSU]+$/.test(p))[0];
    return seg ? Array.from(new Set(seg.split(''))).sort((a, b) => dayRank(a) - dayRank(b)).join('') : 'TBA';
  });
  return comps.length ? comps.sort(cmpComp).join(' + ') : 'none';
}
export function patternDays(key) {
  return key.split(' + ').map(k =>
    k === 'TBA' ? 'days not listed' : k.split('').map(d => DAY_NAME[d]).join(' ')
  ).join(' + ');
}
export function patternLabel(key) { return key === 'none' ? NO_MEETING : key + ' · ' + patternDays(key); }
// Bucket order: most sections first (over all sections, fixed at load), ties in day order, "none" last.
export function orderPatterns(all) {
  const n = new Map();
  all.forEach(c => { n.set(c._pattern, (n.get(c._pattern) || 0) + 1); });
  return Array.from(n.keys()).sort((a, b) => {
    if ((a === 'none') !== (b === 'none')) return a === 'none' ? 1 : -1;
    if (n.get(a) !== n.get(b)) return n.get(b) - n.get(a);
    const x = a.split(' + '), y = b.split(' + ');
    for (let i = 0; i < Math.min(x.length, y.length); i++) { const d = cmpComp(x[i], y[i]); if (d) return d; }
    return x.length - y.length;
  });
}

// Descriptions arrive as HTML. Convert once, at load, to plain-text paragraphs: DOMParser builds an
// inert document (no script execution, no resource loads); only text nodes are kept.
const PARSER = new DOMParser();
const BLOCK = new Set(['P', 'DIV', 'LI', 'UL', 'OL', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'TR', 'TABLE', 'SECTION', 'ARTICLE', 'PRE']);
const descCache = new Map();
export function toParagraphs(raw) {
  if (raw == null || raw === '') return [];
  const s = String(raw);
  if (descCache.has(s)) return descCache.get(s);
  const out = [];
  if (!/[<&]/.test(s)) {
    const t = s.replace(/\s+/g, ' ').trim();
    if (t) out.push(t);
  } else {
    const body = PARSER.parseFromString(s, 'text/html').body;
    body.querySelectorAll('script,style,template,noscript,iframe,object,embed,svg,math').forEach(n => { n.remove(); });
    let buf = '';
    const flush = () => { const t = buf.replace(/\s+/g, ' ').trim(); if (t) out.push(t); buf = ''; };
    const walk = node => {
      node.childNodes.forEach(ch => {
        if (ch.nodeType === 3) { buf += ch.nodeValue; return; }
        if (ch.nodeType !== 1) return;
        if (ch.tagName === 'BR') { flush(); return; }
        const block = BLOCK.has(ch.tagName);
        if (block) flush();
        walk(ch);
        if (block) flush();
      });
    };
    walk(body);
    flush();
  }
  descCache.set(s, out);
  return out;
}

// Only professors with direct evidence for THIS course (strict per-professor AND per-course match).
export function rated(c) {
  const ps = c._rmp && Array.isArray(c._rmp.professors) ? c._rmp.professors : [];
  return ps.filter(p =>
    p && typeof p === 'object' && !p.excluded && num(p.course_review_count) > 0 && c._instructors.includes(String(p.name))
  );
}

export function normalize(c, rmpById) {
  const section = String(c.section ?? '');
  const cut = section.indexOf(' - ');
  const desc = toParagraphs(c.Description);
  const instructors = list(c.Instructors).map(String).filter(Boolean);
  const code = String((c.subject ?? '') + (c.number ?? '')).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const rmp = rmpById.get(String(c.workday_id));
  const head = cut >= 0 ? section.slice(0, cut) : section;
  const dash = head.lastIndexOf('-');
  const digits = String(c.number ?? '').match(/\d+/);
  return Object.assign({}, c, {
    _pattern: patternKey(c),
    _code: cut >= 0 ? section.slice(0, cut) : section,
    _title: c.title != null && c.title !== '' ? String(c.title) : (cut >= 0 ? section.slice(cut + 3) : ''),
    _desc: desc,
    _instructors: instructors,
    _tags: list(c['Course Tags']).map(String).filter(Boolean),
    _rmp: rmp && rmp.course_code === code ? rmp : undefined,
    _courseCode: (String(c.subject ?? '') + (digits ? digits[0] : '')).toUpperCase().replace(/[^A-Z0-9]/g, ''),
    _sectionLetter: dash >= 0 ? head.slice(dash + 1).trim().toUpperCase() : '',
    _isLab: / L-/.test(head),
    _text: [section, instructors.join(' '), desc.join(' '), c['Inventory Owner'] ?? ''].join(' ').toLowerCase()
  });
}

function lastToken(name) { const t = String(name ?? '').trim().split(/\s+/); return t[t.length - 1] || ''; }
function metric(label, value, n) {
  const v = num(value);
  return v == null ? label + ' not rated (n=' + (num(n) ?? 0) + ')' : label + ' ' + v + '/5 (n=' + (num(n) ?? 0) + ')';
}
function yearSpan(reviews) {
  const ys = list(reviews).map(r => parseInt(String(r && r.date || '').slice(0, 4), 10))
    .filter(y => y > 1990 && y < 2100);
  if (!ys.length) return '';
  const lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys);
  return lo === hi ? ', ' + lo : ', ' + lo + '–' + hi;
}
// Chip and row content as data (the old site built HTML strings; React renders these).
export function chipText(p) {
  const d = num(p.avg_difficulty_1to5);
  return lastToken(p.name) + ' · RMP difficulty ' +
    (d == null ? 'not rated' : d.toFixed(1) + '/5') + ' (n=' + (num(p.difficulty_n) ?? 0) + ')';
}
export function rowParts(p) {
  const parts = [metric('difficulty', p.avg_difficulty_1to5, p.difficulty_n), metric('quality', p.avg_quality_1to5, p.quality_n)];
  const pct = num(p.would_take_again_pct);
  if (pct != null) parts.push(pct + '% would take again (n=' + (num(p.wta_n) ?? 0) + ')');
  const r = num(p.course_review_count);
  parts.push(r + ' review' + (r === 1 ? '' : 's') + yearSpan(p.reviews));
  const e = num(p.easiness_proxy);
  if (e != null) {
    const s = Math.abs(e) < 0.005 ? '0.00' : (e > 0 ? '+' : '') + e.toFixed(2);
    parts.push('easiness proxy ' + s + ' (linear, -1..+1 scale)');
  }
  const profile = p.rmp_name && String(p.rmp_name) !== String(p.name) ? ' (RMP profile: ' + p.rmp_name + ')' : '';
  return { name: p.name, profile, text: parts.join(' · ') };
}
export const RMP_NOTE = 'Easiness proxy = (3 - difficulty) / 2: a linear mapping of RMP difficulty (1-5) onto ' +
  "Layup List's -1..+1 scale. It is not a Dartmouth score and not a measured Layup List value. " +
  'n = number of reviews behind each figure.';

export function statusVariant(c) {
  const s = String(c['Section Status'] ?? '');
  return STATUS.has(s) ? s : 'Other';
}

// A query shaped like a course code (e.g. cs231, CS 231-A, cs231l, CS 231 L-A) matches by course code, not free text.
export function filterCourses(courses, f) {
  const q = f.q.trim().toLowerCase();
  const m = q.match(/^([a-z]{1,4})\s*(\d{3})(?:[\s-]*(l[\s-]*[a-z]|[a-z]))?$/);
  const codeQ = m ? (m[1] + m[2]).toUpperCase() : '', tok = m && m[3] ? m[3].replace(/[\s-]/g, '').toUpperCase() : '';
  // tok: 'A' = lecture letter; 'L' = any lab or a real section L; 'LA' = lab section A.
  function letterOk(c) {
    if (!tok) return true;
    if (tok === 'L') return c._isLab || c._sectionLetter === 'L';
    if (tok.length === 2) return c._isLab && c._sectionLetter === tok[1];
    return !c._isLab && c._sectionLetter === tok;
  }
  return courses.filter(c => {
    const textOk = m ? c._courseCode === codeQ && letterOk(c) : c._text.includes(q);
    return (!f.subject || c.subject === f.subject) && (!f.tag || c._tags.includes(f.tag)) &&
      (!f.pattern || c._pattern === f.pattern) && (!f.open || c['Section Status'] === 'Open') &&
      (!f.rated || c._rated) && (!q || textOk);
  });
}

export function groupHits(hits, patternOrder) {
  const by = new Map();
  hits.forEach(c => { if (!by.has(c._pattern)) by.set(c._pattern, []); by.get(c._pattern).push(c); });
  return patternOrder.filter(k => by.has(k)).map(k => ({ key: k, cards: by.get(k) }));
}

export const EMPTY_FILTERS = { q: '', subject: '', tag: '', pattern: '', open: false, rated: false };
export function filtersActive(f) {
  return f.q.trim() !== '' || f.subject !== '' || f.tag !== '' || f.pattern !== '' || f.open || f.rated;
}

// ratingsOk = false: the ratings file failed to load, so the two RMP figures are unknown, not zero.
export function computeStats(all, ratingsOk) {
  const stats = { sections: all.length, rated: null, reviews: null };
  if (!ratingsOk) return stats;
  const reviewIds = new Set();
  let ratedSections = 0;
  all.forEach(c => {
    const rows = rated(c);
    if (rows.length) ratedSections++;
    rows.forEach(p => { list(p.reviews).forEach(r => { if (r && r.id != null) reviewIds.add(String(r.id)); }); });
  });
  stats.rated = ratedSections;
  stats.reviews = reviewIds.size;
  return stats;
}

export function fillOptions(values, label) {
  return Array.from(new Set(values.filter(v => v != null && v !== '').map(String)))
    .sort((a, b) => a.localeCompare(b))
    .map(v => ({ label: label ? label(v) : v, value: v }));
}
export function subjectLabel(code) {
  return Object.prototype.hasOwnProperty.call(SUBJECT_NAMES, code) ? code + ': ' + SUBJECT_NAMES[code] : code;
}
