// Backend adapter. 'mock' = local preview only (see backend-mock.js header).
// 'supabase' = the account-owned real backend (backend-supabase.js); it ships
// dark - while config.js's SUPABASE_URL/ANON_KEY are empty it fails loudly
// rather than pretending to work. The supabase adapter is async; the mock is
// sync; the UI awaits every call so both work.
import { BACKEND } from './config.js';
import * as mock from './backend-mock.js';
import * as supa from './backend-supabase.js';

export const backend = BACKEND === 'mock' ? {
  kind: 'mock',
  isColbyEmail: mock.isColbyEmail,
  sendCode: mock.mockSendCode,
  verifyCode: mock.mockVerifyCode,
  currentUser: mock.currentUser,
  signOut: mock.signOut,
  submitReview: mock.submitReview,
  publicStats: mock.publicStats,
  myReviews: mock.myReviews,
  reportReview: mock.reportReview,
  moderate: mock.mockModerate,
} : {
  kind: 'supabase',
  isColbyEmail: supa.isColbyEmail,
  sendCode: supa.sendCode,
  verifyCode: supa.verifyCode,
  currentUser: supa.currentUser,
  signOut: supa.signOut,
  submitReview: supa.submitReview,
  publicStats: supa.publicStats,
  myReviews: supa.myReviews,
  reportReview: supa.reportReview,
  moderate: supa.moderate,
};
