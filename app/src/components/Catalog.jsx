import React, { useDeferredValue, useMemo } from 'react';
import { Button, CheckboxInput, EmptyState, Selector, TextInput } from '@astryxdesign/core';
import { RMP_FAILED, EMPTY_FILTERS, filtersActive, filterCourses, groupHits, patternDays, NO_MEETING } from '../catalog.js';
import CourseCard from './CourseCard.jsx';

export default function Catalog({ courses, options, filters, setFilters, group, setGroup,
                                  ratingsOk, dataError, reviewsOn, testMode, termLabel }) {
  const deferred = useDeferredValue(filters);
  const hits = useMemo(() => filterCourses(courses, deferred), [courses, deferred]);
  const groups = useMemo(
    () => group === 'pattern' ? groupHits(hits, options.patternOrder) : null,
    [group, hits, options.patternOrder]
  );
  const set = (patch) => setFilters(f => ({ ...f, ...patch }));
  const clear = () => setFilters(EMPTY_FILTERS);
  const active = filtersActive(filters);

  return (
    <main className="wrap">
      <form className="filters-panel" role="search" aria-label="Filter course sections"
            onSubmit={e => e.preventDefault()}>
        <div className="f-q">
          <TextInput label="Search" placeholder="Code, title, instructor, description, department"
                     value={filters.q} onChange={v => set({ q: v })} />
        </div>
        <Selector label="Subject" value={filters.subject} onChange={v => set({ subject: v })}
                  options={[{ label: 'All subjects', value: '' }, ...options.subjects]} />
        <Selector label="Course tag" value={filters.tag} onChange={v => set({ tag: v })}
                  options={[{ label: 'All tags', value: '' }, ...options.tags]} />
        <Selector label="Meeting pattern" value={filters.pattern} onChange={v => set({ pattern: v })}
                  options={[{ label: 'Any pattern', value: '' }, ...options.patterns]} />
        <div className="checks">
          <CheckboxInput label="Open sections only" value={filters.open} onChange={v => set({ open: v })} />
          <CheckboxInput label="Rated sections only" value={filters.rated} onChange={v => set({ rated: v })} />
        </div>
      </form>
      <div className="results-bar">
        <p className="count" role="status" aria-live="polite">
          {dataError ? dataError : (courses.length ? hits.length + ' of ' + courses.length + ' sections' : 'Loading sections…')}
        </p>
        <div className="results-tools">
          <Selector label="Arrange" value={group} onChange={setGroup}
                    options={[{ label: 'Catalog order', value: '' }, { label: 'Group by meeting pattern', value: 'pattern' }]} />
          {active && <Button label="Clear filters" variant="secondary" onClick={clear} />}
        </div>
      </div>
      {!ratingsOk && !dataError && <p className="notice" role="status">{RMP_FAILED}</p>}
      <h2 className="sr-only">Course sections</h2>
      {!dataError && hits.length === 0 && courses.length > 0 && (
        <EmptyState
          title="No sections match these filters."
          description={'Try a shorter or different search term, pick "All subjects" or "All tags", choose "Any pattern", or turn off "Open sections only" and "Rated sections only".'}
          actions={<Button label="Clear all filters" variant="secondary" onClick={clear} />}
        />
      )}
      {groups ? groups.map((g, i) => (
        <section className="group" key={g.key} aria-labelledby={'gh-' + i}>
          <h3 className="group-head" id={'gh-' + i}>
            <span className="group-key">{g.key === 'none' ? NO_MEETING : g.key}</span>
            {g.key !== 'none' && <span className="group-days">{patternDays(g.key)}</span>}
            <span className="group-n">{g.cards.length} section{g.cards.length === 1 ? '' : 's'}</span>
          </h3>
          <div className="course-list">
            {g.cards.map(c => <CourseCard key={String(c.workday_id)} course={c} reviewsOn={reviewsOn} testMode={testMode} termLabel={termLabel} />)}
          </div>
        </section>
      )) : (
        <div className="course-list">
          {hits.map(c => <CourseCard key={String(c.workday_id)} course={c} reviewsOn={reviewsOn} testMode={testMode} termLabel={termLabel} />)}
        </div>
      )}
    </main>
  );
}
