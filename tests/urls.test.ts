import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { blogCanonical, trailingSlashRedirect } from '../src/lib/urls';

describe('trailingSlashRedirect', () => {
  test('la forma con barra redirige a la canónica sin barra', () => {
    assert.equal(
      trailingSlashRedirect(new URL('https://aitorsanchez.pages.dev/blog/'), 'GET'),
      'https://aitorsanchez.pages.dev/blog',
    );
    assert.equal(
      trailingSlashRedirect(new URL('https://aitorsanchez.pages.dev/blog/un-post/'), 'GET'),
      'https://aitorsanchez.pages.dev/blog/un-post',
    );
  });

  test('conserva la query string', () => {
    assert.equal(
      trailingSlashRedirect(new URL('https://aitorsanchez.pages.dev/blog/?page=2'), 'GET'),
      'https://aitorsanchez.pages.dev/blog?page=2',
    );
  });

  test('no toca raíz, forma canónica, panel, API ni mutaciones', () => {
    assert.equal(trailingSlashRedirect(new URL('https://aitorsanchez.pages.dev/'), 'GET'), null);
    assert.equal(trailingSlashRedirect(new URL('https://aitorsanchez.pages.dev/blog'), 'GET'), null);
    assert.equal(trailingSlashRedirect(new URL('https://aitorsanchez.pages.dev/panel/'), 'GET'), null);
    assert.equal(trailingSlashRedirect(new URL('https://aitorsanchez.pages.dev/api/panel/posts/'), 'GET'), null);
    assert.equal(trailingSlashRedirect(new URL('https://aitorsanchez.pages.dev/contacto/'), 'POST'), null);
  });
});

describe('blogCanonical', () => {
  test('página 1 y búsqueda canonicalizan al listado', () => {
    assert.equal(blogCanonical(1, ''), 'https://aitorsanchez.pages.dev/blog');
    assert.equal(blogCanonical(3, 'euro'), 'https://aitorsanchez.pages.dev/blog');
  });

  test('cada página de paginación tiene su canonical', () => {
    assert.equal(blogCanonical(2, ''), 'https://aitorsanchez.pages.dev/blog?page=2');
    assert.equal(blogCanonical(6, ''), 'https://aitorsanchez.pages.dev/blog?page=6');
  });
});
