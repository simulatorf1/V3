// app/api/cron/avisos/route.js

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabaseAdmin';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const FROM = process.env.EMAIL_FROM || 'Equaty <avisos@equaty.es>';
const SITE_URL = process.env.SITE_URL || 'https://equaty.es';

async function enviarEmail({ to, subject, html }) {
  if (!RESEND_API_KEY) return false;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, to: [to], subject, html })
  });
  return res.ok;
}

function plantillaAviso({ titulo, cuerpo, link }) {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #111; background: #fff;">
      <h2 style="font-size: 20px; margin-bottom: 16px;">${titulo}</h2>
      <p style="font-size: 14px; line-height: 1.6;">${cuerpo}</p>
      <p style="margin: 24px 0;">
        <a href="${link}" style="background:#2563eb;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none;font-size:14px;font-weight:600;">Ver más</a>
      </p>
      <p style="font-size: 11px; color: #aaa; margin-top: 16px;">Equaty documenta sus propias operaciones. No es una recomendación de inversión.</p>
    </div>
  `;
}

export async function GET(request) {
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  // 1. Suscriptores confirmados
  const { data: suscriptores } = await supabaseAdmin.from('suscriptores').select('email, token_baja, frecuencia').eq('confirmado', true);
  const emailsConfirmados = new Set((suscriptores || []).map((s) => s.email));

  // 2. Operaciones de las últimas 24 h (compras y ventas)
  const ayer = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const hoy = new Date().toISOString();

  const { data: opsAbiertas } = await supabaseAdmin
    .from('operaciones')
    .select('*')
    .gte('fecha_entrada', ayer.slice(0, 10))
    .lte('fecha_entrada', hoy.slice(0, 10));

  const { data: opsCerradas } = await supabaseAdmin
    .from('operaciones')
    .select('*')
    .gte('fecha_venta', ayer.slice(0, 10))
    .lte('fecha_venta', hoy.slice(0, 10));

  const { data: empresas } = await supabaseAdmin.from('empresas').select('ticker, nombre');
  const mapaEmpresas = {};
  for (const e of empresas || []) mapaEmpresas[e.ticker] = e.nombre;

  let enviados = 0;
  let errores = 0;

  // 3. Avisos por favoritos (compras y ventas de empresas que el usuario tiene en favoritos)
  for (const op of [...(opsAbiertas || []), ...(opsCerradas || [])]) {
    const { data: favs } = await supabaseAdmin.from('favoritos').select('email').eq('ticker', op.ticker);
    for (const f of favs || []) {
      if (!emailsConfirmados.has(f.email)) continue;

      // Evitar duplicados
      const { data: yaEnviado } = await supabaseAdmin
        .from('avisos_enviados')
        .select('id')
        .eq('email', f.email).eq('ticker', op.ticker).eq('tipo', op.estado === 'abierta' ? 'compra' : 'venta').eq('operacion_id', op.id)
        .maybeSingle();
      if (yaEnviado) continue;

      const nombre = mapaEmpresas[op.ticker] || op.ticker;
      const esCompra = op.estado === 'abierta';
      const html = plantillaAviso({
        titulo: esCompra ? `Equaty compró ${nombre}` : `Equaty vendió ${nombre}`,
        cuerpo: esCompra
          ? `Hemos comprado <strong>${nombre}</strong> (${op.ticker}) a ${Number(op.precio_entrada).toFixed(2)} €. Puedes ver la operación en nuestra ficha.`
          : `Hemos vendido <strong>${nombre}</strong> (${op.ticker}) a ${Number(op.precio_venta).toFixed(2)} € con una rentabilidad neta de ${Number(op.rentabilidad_neta).toFixed(2)}%.`,
        link: `${SITE_URL}/analisis/${op.ticker.toLowerCase()}`
      });
      const ok = await enviarEmail({ to: f.email, subject: esCompra ? `Equaty compró ${nombre}` : `Equaty vendió ${nombre}`, html });
      if (ok) {
        enviados++;
        await supabaseAdmin.from('avisos_enviados').insert({
          email: f.email, ticker: op.ticker, tipo: esCompra ? 'compra' : 'venta', operacion_id: op.id
        });
      } else { errores++; }
    }
  }

  // 4. Resumen diario a suscriptores con frecuencia 'diario'
  const diarios = (suscriptores || []).filter((s) => s.frecuencia === 'diario');
  const resumenHtml = plantillaAviso({
    titulo: 'Resumen diario de Equaty',
    cuerpo: `Hoy hemos registrado ${(opsAbiertas || []).length} compras y ${(opsCerradas || []).length} ventas. Puedes ver el detalle en la portada.`,
    link: `${SITE_URL}/`
  });
  for (const s of diarios) {
    const ok = await enviarEmail({ to: s.email, subject: 'Resumen diario de Equaty', html: resumenHtml });
    if (ok) enviados++; else errores++;
  }

  return NextResponse.json({ ok: true, enviados, errores, compras: (opsAbiertas || []).length, ventas: (opsCerradas || []).length });
}
