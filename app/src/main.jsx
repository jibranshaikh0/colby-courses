import React from 'react';
import { createRoot } from 'react-dom/client';
import { Theme } from '@astryxdesign/core/theme';
import { colbyTheme } from './theme.js';
import App from './App.jsx';
import './globals.css';

// TEST MODE isolation must happen before any review backend call: every mock
// read/write lands in the test namespace. Ported from reviews/boot.js.
import { REVIEWS_ENABLED, TEST_STORAGE_KEY } from '@reviews/config.js';
import { useStorageKey } from '@reviews/backend-mock.js';

const params = new URLSearchParams(location.search);
export const devPreview = params.has('reviewsPreview') &&
  ['localhost', '127.0.0.1'].includes(location.hostname);
export const testRequested = params.has('reviewsTest');
if (testRequested && !REVIEWS_ENABLED && !devPreview) {
  useStorageKey(TEST_STORAGE_KEY);
}

createRoot(document.getElementById('root')).render(
  <Theme theme={colbyTheme}>
    <App />
  </Theme>
);
