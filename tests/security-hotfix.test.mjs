import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('ops route is not a public service-role data dump', () => {
  const src = read('src/app/ops/page.tsx');
  assert.match(src, /redirect\(["']\/login/);
  assert.doesNotMatch(src, /from\(["']access_codes/);
  assert.doesNotMatch(src, /from\(["']agency_leads/);
  assert.doesNotMatch(src, /supabaseAdmin/);
});

test('public navigation does not advertise ops route', () => {
  for (const p of ['src/components/site-nav.tsx', 'src/components/site-footer.tsx']) {
    assert.doesNotMatch(read(p), /href=["']\/ops["']/);
  }
});

test('engine routes cap prompt size and JSON route does not consume no-match grants', () => {
  const jsonRoute = read('src/app/api/engine/route.ts');
  const streamRoute = read('src/app/api/engine/stream/route.ts');
  assert.match(jsonRoute, /message\.length\s*>\s*2000/);
  assert.match(streamRoute, /message\.length\s*>\s*2000/);
  assert.match(jsonRoute, /if\s*\(!result\.noMatch\)\s*await commitRun/);
});

test('Netlify emits baseline security headers', () => {
  const src = read('netlify.toml');
  for (const header of ['X-Frame-Options', 'Referrer-Policy', 'Permissions-Policy', 'X-Content-Type-Options']) {
    assert.match(src, new RegExp(header));
  }
});
