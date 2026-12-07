import React from 'react';

export default function TopNav() {
  return (
    <nav className="wrap topnav" aria-label="Site">
      <a className="brand" href="#">Colby Courses</a>
      <a href="#catalog">Browse</a>
      <a href="#catalog?group=pattern">By meeting pattern</a>
      <a href="#catalog?rated=1">Rated sections</a>
    </nav>
  );
}
