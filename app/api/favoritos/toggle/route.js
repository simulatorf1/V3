import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabaseAdmin';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

function tokenAleatorio() {
  return crypto.randomBytes(16).toString('hex');
}

export async function POST(request) {
  let body;
  try { body = await request.json(); } catch (e) { return NextResponse.json({ error: 'JSON inválido' }, { status: 400 }); }
  const email = (body.email || '').trim().toLowerCase();
  const ticker = (body.ticker || '').trim().toUpperCase();
  if (!email || !email.includes('@') || !ticker) {
    return NextResponse.json({ error: 'Faltan email o ticker' }, { status: 400 });
  }

  // Asegurar suscriptor
  const { data: sus } = await supabaseAdmin.from('suscriptores').select('*').eq('email', email).maybeSingle();
  if (!sus) {
    const tokenBaja = tokenAleatorio();
    await supabaseAdmin.from('suscriptores').insert({
      email, confirmado: false, token_baja: tokenBaja, token_confirmacion: tokenAleatorio()
    });
  }

  // Toggle favorito
  const { data: existente } = await supabaseAdmin.from('favoritos').select('id').eq('email', email).eq('ticker', ticker).maybeSingle();
  if (existente) {
    await supabaseAdmin.from('favoritos').delete().eq('id', existente.id);
    return NextResponse.json({ esFavorito: false });
  }
  await supabaseAdmin.from('favoritos').insert({ email, ticker });
  return NextResponse.json({ esFavorito: true });
}
