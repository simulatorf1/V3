// app/api/suscripciones/crear/route.js

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabaseAdmin';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const FROM = process.env.EMAIL_FROM || 'Equaty <avisos@equaty.es>';
const SITE_URL = process.env.SITE_URL || 'https://equaty.es';

function tokenAleatorio() {
  return crypto.randomBytes(16).toString('hex');
}

async function enviarConfirmacion(email, tokenConfirmacion) {
  if (!RESEND_API_KEY) {
    console.error('RESEND_API_KEY no configurada');
    return false;
  }
  const link = `${SITE_URL}/api/suscripciones/confirmar?token=${tokenConfirmacion}`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #111; background: #fff;">
      <h2 style="font-size: 20px; margin-bottom: 16px;">Confirma tu suscripción a Equaty</h2>
      <p style="font-size: 14px; line-height: 1.6;">
        Has solicitado recibir avisos de Equaty. Pulsa el botón para confirmar tu correo:
      </p>
      <p style="margin: 24px 0;">
        <a href="${link}" style="background:#2563eb;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none;font-size:14px;font-weight:600;">
          Confirmar suscripción
        </a>
      </p>
      <p style="font-size: 12px; line-height: 1.6; color: #888; margin-top: 24px; padding-top: 16px; border-top: 1px solid #eee;">
        Si no has solicitado esta suscripción, ignora este correo.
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
      subject: 'Confirma tu suscripción a Equaty',
      html
    })
  });

  if (!res.ok) {
    const txt = await res.text();
    console.error('Error Resend confirmación:', txt);
    return false;
  }
  return true;
}

export async function POST(request) {
  let body;
  try { body = await request.json(); } catch (e) { return NextResponse.json({ error: 'JSON inválido' }, { status: 400 }); }
  const email = (body.email || '').trim().toLowerCase();
  const frecuencia = body.frecuencia === 'semanal' ? 'semanal' : 'diario';
  if (!email || !email.includes('@')) return NextResponse.json({ error: 'Email inválido' }, { status: 400 });

  const { data: existente } = await supabaseAdmin.from('suscriptores').select('*').eq('email', email).maybeSingle();
  if (existente) {
    await supabaseAdmin.from('suscriptores').update({ frecuencia }).eq('email', email);
    if (existente.confirmado) {
      return NextResponse.json({ ok: true, yaConfirmado: true });
    }
    // Si no estaba confirmado, reenviamos confirmación
    const ok = await enviarConfirmacion(email, existente.token_confirmacion);
    return NextResponse.json({ ok: true, reenviado: ok });
  }

  const tokenBaja = tokenAleatorio();
  const tokenConf = tokenAleatorio();
  const { error } = await supabaseAdmin.from('suscriptores').insert({
    email, frecuencia, confirmado: false, token_baja: tokenBaja, token_confirmacion: tokenConf
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const ok = await enviarConfirmacion(email, tokenConf);
  return NextResponse.json({ ok: true, enviado: ok });
}
