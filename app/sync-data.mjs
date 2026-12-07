// Copies the repo's data/*.json (course sections, RMP ratings, term manifest)
// into app/public/data so the Vite build always ships the committed data.
import { cpSync, mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const appDir = dirname(fileURLToPath(import.meta.url));
const src = join(appDir, '..', 'data');
const dst = join(appDir, 'public', 'data');
mkdirSync(dst, { recursive: true });
for (const f of readdirSync(src)) {
  if (f.endsWith('.json') && /^(courses-|rmp-course-ratings-|terms)/.test(f)) {
    cpSync(join(src, f), join(dst, f));
    console.log('synced', f);
  }
}
