// lib/admin.js
import { cookies } from 'next/headers';

const COOKIE_ADMIN = 'v3_admin_token';

export function getPasswordEsperada() {
  return process.env.ADMIN_PASSWORD || null;
}

function generarToken(password) {
  let hash = 0;
  const str = 'v3' + password + 'admin';
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return 'v3_' + Math.abs(hash).toString(36);
}

function parsearCookies(request) {
  const header = request?.headers?.get?.('cookie') || '';
  const mapa = {};
  header.split(';').forEach((par) => {
    const idx = par.indexOf('=');
    if (idx === -1) return;
    const k = par.slice(0, idx).trim();
    const v = par.slice(idx + 1).trim();
    if (k) mapa[k] = decodeURIComponent(v);
  });
  return mapa;
}

export function tokenValido(request) {
  const password = getPasswordEsperada();
  if (!password) return false;
  const esperado = generarToken(password);

  // Primero intentamos leer la cookie del request (funciona siempre en API routes)
  if (request) {
    const cookiesMap = parsearCookies(request);
    const token = cookiesMap[COOKIE_ADMIN];
    if (token && token === esperado) return true;
  }

  // Fallback: cookies() de next/headers (server components)
  try {
    const cookieStore = cookies();
    const token = cookieStore.get(COOKIE_ADMIN)?.value;
    if (token && token === esperado) return true;
  } catch (e) {
    // cookies() puede fallar en algunos contextos; lo ignoramos
  }

  return false;
}

export function generarTokenDesdePassword(password) {
  return generarToken(password);
}

export const NOMBRE_COOKIE_ADMIN = COOKIE_ADMIN;
