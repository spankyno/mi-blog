// src/lib/urls.ts
// ─────────────────────────────────────────────────────────────────────────────
// Forma canónica de las URL públicas: sin barra final. La forma con barra
// redirige 301 a la canónica, salvo en el panel y la API, que no se tocan.
// ─────────────────────────────────────────────────────────────────────────────

const SITE_URL = 'https://aitorsanchez.pages.dev';

/**
 * Devuelve la URL canónica a la que redirigir, o null si la petición ya
 * está en su forma canónica o no debe tocarse.
 */
export function trailingSlashRedirect(url: URL, method: string): string | null {
  if (method !== 'GET' && method !== 'HEAD') return null;
  if (url.pathname.length <= 1 || !url.pathname.endsWith('/')) return null;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/panel')) return null;
  const canonical = new URL(url);
  canonical.pathname = url.pathname.replace(/\/+$/, '') || '/';
  return canonical.toString();
}

/**
 * Canonical del listado del blog: cada página de paginación es su propia
 * URL; la búsqueda canonicaliza siempre al listado sin parámetros.
 */
export function blogCanonical(page: number, query: string): string {
  if (query || page <= 1) return `${SITE_URL}/blog`;
  return `${SITE_URL}/blog?page=${page}`;
}
