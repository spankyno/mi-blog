import { defineMiddleware } from 'astro:middleware';
import { defend, isDefenseExempt } from './lib/defense';
import { trailingSlashRedirect } from './lib/urls';

const JWT_COOKIE = 'panel_token';

// CSP para la web pública
const CSP_PUBLIC = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://www.google-analytics.com https://uicdn.toast.com https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://uicdn.toast.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://res.cloudinary.com https://i.imgur.com https://raw.githubusercontent.com https://www.google-analytics.com https://analytics.google.com",
  "connect-src 'self' https://www.google-analytics.com https://analytics.google.com https://region1.google-analytics.com https://challenges.cloudflare.com",
  "frame-src https://challenges.cloudflare.com",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "upgrade-insecure-requests",
].join('; ');

// CSP para el panel general (sin editor) — sin unsafe-eval
const CSP_PANEL = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://uicdn.toast.com https://www.googletagmanager.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://uicdn.toast.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://res.cloudinary.com https://i.imgur.com https://raw.githubusercontent.com",
  "connect-src 'self' https://www.google-analytics.com https://analytics.google.com",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

// CSP para páginas con Toast UI Editor — requiere unsafe-eval solo para el editor
// Solo aplica a /panel/nuevo y /panel/editar/*
const CSP_EDITOR = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://uicdn.toast.com https://www.googletagmanager.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://uicdn.toast.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://res.cloudinary.com https://i.imgur.com https://raw.githubusercontent.com",
  "connect-src 'self' https://www.google-analytics.com https://analytics.google.com",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

function addSecurityHeaders(response: Response, isPanel: boolean, isEditor: boolean): Response {
  const headers = new Headers(response.headers);
  headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), bluetooth=()');
  headers.set('X-Robots-Tag', headers.get('X-Robots-Tag') ?? (isPanel ? 'noindex, nofollow' : 'index, follow'));
  if (isPanel) {
    // Panel y APIs del panel (incluida la exportación con datos personales):
    // nunca en caché.
    headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    headers.set('Pragma', 'no-cache');
  }
  const csp = isEditor ? CSP_EDITOR : (isPanel ? CSP_PANEL : CSP_PUBLIC);
  headers.set('Content-Security-Policy', csp);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function base64UrlDecode(str: string): Uint8Array {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4 !== 0) {
    base64 += '=';
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function verifyJWT(token: string, secret: string): Promise<boolean> {
  try {
    const [headerB64, payloadB64, signatureB64] = token.split('.');
    if (!headerB64 || !payloadB64 || !signatureB64) return false;

    const payloadText = new TextDecoder().decode(base64UrlDecode(payloadB64));
    const payload = JSON.parse(payloadText);
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return false;

    const data = `${headerB64}.${payloadB64}`;
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    );

    const signature = base64UrlDecode(signatureB64);

    return await crypto.subtle.verify('HMAC', key, signature, new TextEncoder().encode(data));
  } catch {
    return false;
  }
}

export const onRequest = defineMiddleware(async (context, next) => {
  const url = new URL(context.request.url);
  const isPanel = url.pathname.startsWith('/panel') || url.pathname.startsWith('/api/panel/');
  // Solo las páginas con el editor necesitan unsafe-eval
  const isEditor = url.pathname === '/panel/nuevo' ||
                   url.pathname.startsWith('/panel/editar/');

  // URL canónica sin barra final: /blog/ → /blog (301), salvo panel y API.
  const canonicalRedirect = trailingSlashRedirect(url, context.request.method);
  if (canonicalRedirect) {
    return addSecurityHeaders(Response.redirect(canonicalRedirect, 301), false, false);
  }

  // Defensa (listas, mantenimiento…). El panel y el webhook de Telegram quedan
  // siempre fuera para poder deshacer cualquier cambio. Sin consultas a D1/KV
  // por petición: usa la caché en memoria (refresco cada ~60 s).
  if (!isDefenseExempt(url.pathname)) {
    const outcome = await defend(context);
    context.locals.defense = outcome.info;
    if (outcome.response) {
      return addSecurityHeaders(outcome.response, false, false);
    }
  }

  // CSRF uniforme en las APIs del panel: toda mutación con Origin debe
  // venir del propio sitio. La cookie ya es SameSite=Strict; esto es
  // defensa en profundidad y cubre también el login. Sin Origin (clientes
  // no navegador) se deja pasar: la autenticación sigue mandando.
  if (url.pathname.startsWith('/api/panel/') && !['GET', 'HEAD', 'OPTIONS'].includes(context.request.method)) {
    const origin = context.request.headers.get('origin');
    if (origin) {
      let sameOrigin = false;
      try { sameOrigin = new URL(origin).host === url.host; } catch { /* Origin inválido */ }
      if (!sameOrigin) {
        return addSecurityHeaders(new Response('Origen no permitido', { status: 403 }), true, false);
      }
    }
  }

  // Excluir rutas XML — no necesitan cabeceras de seguridad web
  if (url.pathname === '/sitemap.xml' || url.pathname === '/rss.xml') {
    return next();
  }

  // Auth del panel
  if (isPanel) {
    if (url.pathname !== '/panel/login' && !url.pathname.startsWith('/api/panel/auth')) {
      const cookie = context.request.headers.get('cookie') ?? '';
      const token = cookie.split(';').find(c => c.trim().startsWith(`${JWT_COOKIE}=`))?.split('=')[1]?.trim();
      const secret = context.locals.runtime?.env?.JWT_SECRET;

      if (!secret) {
        return addSecurityHeaders(new Response('Configuración de servidor incompleta (falta JWT_SECRET).', { status: 500 }), true, false);
      }

      if (!token || !await verifyJWT(token, secret)) {
        return addSecurityHeaders(Response.redirect(new URL('/panel/login', context.request.url)), true, false);
      }
    }
  }

  // Añadir cabeceras de seguridad a la respuesta
  const response = await next();
  return addSecurityHeaders(response, isPanel, isEditor);
});

