import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabaseAdmin';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  let body;
  try { body = await request.json(); } catch (e) { return NextResponse.json({ error: 'JSON inválido' }, { status: 400 }); }
  const email = (body.email || '').trim().toLowerCase();
  const frecuencia = body.frecuencia === 'semanal' ? 'semanal' : 'diario';
  if (!email || !email.includes('@')) return NextResponse.json({ error: 'Email inválido' }, { status: 400 });

  const { data: existente } = await supabaseAdmin.from('suscriptores').select('*').eq('email', email).maybeSingle();
  if (existente) {
    await supabaseAdmin.from('suscriptores').update({ frecuencia }).eq('email', email);
    return NextResponse.json({ ok: true, yaExistia: true });
  }

  const tokenBaja = crypto.randomBytes(16).toString('hex');
  const tokenConf = crypto.randomBytes(16).toString('hex');
  const { error } = await supabaseAdmin.from('suscriptores').insert({
    email, frecuencia, confirmado: false, token_baja: tokenBaja, token_confirmacion: tokenConf
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, tokenBaja });
}
