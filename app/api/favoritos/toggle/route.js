// app/api/favoritos/toggle/route.js

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabaseAdmin';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const FROM = process.env.EMAIL_FROM || 'Equaty <avisos@equaty.es>';
const SITE_URL = process.env.SITE_URL || 'https://equaty.es';

function tokenAleatorio() { return crypto.randomBytes(16).toString('hex'); }

async function enviarConfirmacionFavorito(email, nombre, tokenBaja) {
  if (!RESEND_API_KEY) {
    console.error('RESEND_API_KEY no configurada');
    return false;
  }
  const linkBaja = `${SITE_URL}/api/suscripciones/baja?token=${tokenBaja}`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #111; background: #fff;">
      <h2 style="font-size: 20px; margin-bottom: 16px;">Has guardado ${nombre || 'una empresa'} en favoritos</h2>
      <p style="font-size: 14px; line-height: 1.6;">
        Hemos guardado <strong>${nombre || 'la empresa'}</strong> en tus favoritos. Te avisaremos cuando compremos o vendamos esta empresa.
      </p>
      <p style="font-size: 14px; line-height: 1.6;">
        Puedes ver tus favoritos aquí: <a href="${SITE_URL}/favoritos" style="color:#2563eb;">${SITE_URL}/favoritos</a>
      </p>
      <p style="font-size: 12px; line-height: 1.6; color: #888; margin-top: 24px; padding-top: 16px; border-top: 1px solid #eee;">
        Si no has sido tú, ignora este correo. Puedes darte de baja aquí: <a href="${linkBaja}" style="color: #888;">darme de baja</a>.
      </p>
      <p style="font-size: 11px; line-height: 1.6; color: #aaa; margin-top: 16px;">
        Equaty documenta sus propias operaciones. No es una recomendación de inversión.
      </p>
    </div>
  `;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from: FROM,
      to: [email],
      subject: `Equaty: has guardado ${nombre || 'una empresa'} en favoritos`,
      html
    })
  });
  if (!res.ok) {
    const txt = await res.text();
    console.error('Error Resend favorito:', txt);
    return false;
  }
  return true;
}

export async function POST(request) {
  let body;
  try { body = await request.json(); } catch (e) { return NextResponse.json({ error: 'JSON inválido' }, { status: 400 }); }
  const email = (body.email || '').trim().toLowerCase();
  const ticker = (body.ticker || '').trim().toUpperCase();
  if (!email || !email.includes('@') || !ticker) return NextResponse.json({ error: 'Faltan email o ticker' }, { status: 400 });

  // Asegurar suscriptor
  let sus = (await supabaseAdmin.from('suscriptores').select('*').eq('email', email).maybeSingle()).data;
  if (!sus) {
    const tokenBaja = tokenAleatorio();
    const tokenConf = tokenAleatorio();
    const { data: nuevo } = await supabaseAdmin.from('suscriptores').insert({
      email, confirmado: true, token_baja: tokenBaja, token_confirmacion: tokenConf, confirmado_at: new Date().toISOString()
    }).select().single();
    sus = nuevo;
  }

  // Toggle favorito
  const { data: existente } = await supabaseAdmin.from('favoritos').select('id').eq('email', email).eq('ticker', ticker).maybeSingle();
  if (existente) {
    await supabaseAdmin.from('favoritos').delete().eq('id', existente.id);
    return NextResponse.json({ esFavorito: false });
  }

  await supabaseAdmin.from('favoritos').insert({ email, ticker });

  // Enviar email de confirmación
  const { data: empresa } = await supabaseAdmin.from('empresas').select('nombre').eq('ticker', ticker).maybeSingle();
  const ok = await enviarConfirmacionFavorito(email, empresa?.nombre || ticker, sus?.token_baja || '');
  return NextResponse.json({ esFavorito: true, emailEnviado: ok });
}
