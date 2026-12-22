import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const read = (p: string) => readFileSync(join(root, p), 'utf8');

const middleware = read('src/middleware.ts');
const headers = read('public/_headers');
const base = read('src/layouts/Base.astro');
const login = read('src/pages/panel/login.astro');
const fontsCss = read('public/fonts/fonts.css');

// Extrae el bloque de una constante CSP del middleware.
function cspBlock(name: string): string {
  const start = middleware.indexOf(`const ${name}`);
  assert.notEqual(start, -1, `falta ${name}`);
  return middleware.slice(start, middleware.indexOf('].join', start));
}

describe('CSP acotada por zona', () => {
  test('la pública no permite Toast UI ni Google Fonts, sí GA y Turnstile', () => {
    const csp = cspBlock('CSP_PUBLIC');
    assert.ok(!csp.includes('uicdn.toast.com'));
    assert.ok(!csp.includes('fonts.googleapis.com'));
    assert.ok(!csp.includes('fonts.gstatic.com'));
    assert.ok(csp.includes('https://www.googletagmanager.com'));
    assert.ok(csp.includes('https://challenges.cloudflare.com'));
  });

  test('el panel general no permite GA ni Toast UI', () => {
    const csp = cspBlock('CSP_PANEL');
    assert.ok(!csp.includes('googletagmanager'));
    assert.ok(!csp.includes('google-analytics'));
    assert.ok(!csp.includes('uicdn.toast.com'));
    assert.ok(!csp.includes('unsafe-eval'));
  });

  test('el editor permite Toast UI con unsafe-eval, pero no GA', () => {
    const csp = cspBlock('CSP_EDITOR');
    assert.ok(csp.includes('https://uicdn.toast.com'));
    assert.ok(csp.includes("'unsafe-eval'"));
    assert.ok(!csp.includes('googletagmanager'));
    assert.ok(!csp.includes('google-analytics'));
  });

  test('_headers no reintroduce Google Fonts ni img-src abierto a https:', () => {
    assert.ok(!headers.includes('fonts.googleapis.com'));
    assert.ok(!headers.includes('fonts.gstatic.com'));
    assert.ok(!headers.includes('img-src \'self\' data: https:'));
    assert.ok(headers.includes('/fonts/*'));
  });
});

describe('fuentes autoalojadas', () => {
  test('Base y login cargan /fonts/fonts.css, sin Google Fonts', () => {
    for (const src of [base, login]) {
      assert.ok(src.includes('/fonts/fonts.css'));
      assert.ok(!src.includes('fonts.googleapis.com'));
      assert.ok(!src.includes('fonts.gstatic.com'));
    }
  });

  test('cada archivo referenciado en fonts.css existe en public/fonts', () => {
    const urls = [...fontsCss.matchAll(/url\('(\/fonts\/[^']+)'\)/g)].map(m => m[1]);
    assert.ok(urls.length >= 6);
    for (const url of urls) {
      assert.ok(existsSync(join(root, 'public', url)), `falta ${url}`);
    }
  });

  test('las licencias OFL acompañan a las fuentes', () => {
    assert.ok(existsSync(join(root, 'public/fonts/LICENSE-DM-Sans.txt')));
    assert.ok(existsSync(join(root, 'public/fonts/LICENSE-DM-Serif-Display.txt')));
  });
});
