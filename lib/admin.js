// lib/admin.js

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

export function tokenValido(request) {
  const password = getPasswordEsperada();
  if (!password) return false;
  const esperado = generarToken(password);

  if (!request) return false;

  // Método 1: request.cookies (NextRequest)
  try {
    const token = request.cookies?.get?.(COOKIE_ADMIN)?.value;
    if (token && token === esperado) return true;
  } catch (e) {}

  // Método 2: parsear manualmente el header cookie
  try {
    const header = request.headers?.get?.('cookie') || '';
    const partes = header.split(';');
    for (const p of partes) {
      const idx = p.indexOf('=');
      if (idx === -1) continue;
      const k = p.slice(0, idx).trim();
      const v = p.slice(idx + 1).trim();
      if (k === COOKIE_ADMIN && decodeURIComponent(v) === esperado) {
        return true;
      }
    }
  } catch (e) {}

  return false;
}

export function generarTokenDesdePassword(password) {
  return generarToken(password);
}

export const NOMBRE_COOKIE_ADMIN = COOKIE_ADMIN;
