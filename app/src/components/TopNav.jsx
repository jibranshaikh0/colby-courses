import React from 'react';
import { Selector } from '@astryxdesign/core';

export default function TopNav({ terms = [], term, onTerm }) {
  return (
    <nav className="wrap topnav" aria-label="Site">
      <a className="brand" href="#">Colby Courses</a>
      <a href="#catalog">Browse</a>
      <a href="#catalog?group=pattern">By meeting pattern</a>
      <a href="#catalog?rated=1">Rated sections</a>
      {terms.length > 0 && (
        <span className="term-switch">
          <Selector
            label="Term"
            value={term}
            onChange={onTerm}
            options={terms.map(t => ({ label: t.label, value: t.id }))}
          />
        </span>
      )}
    </nav>
  );
}
