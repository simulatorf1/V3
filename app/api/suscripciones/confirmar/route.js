// app/api/suscripciones/confirmar/route.js

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabaseAdmin';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const url = new URL(request.url);
  const token = url.searchParams.get('token');
  if (!token) return NextResponse.redirect(new URL('/suscripciones?estado=error', url.origin));

  const { data: sus } = await supabaseAdmin.from('suscriptores').select('*').eq('token_confirmacion', token).maybeSingle();
  if (!sus) return NextResponse.redirect(new URL('/suscripciones?estado=invalido', url.origin));

  await supabaseAdmin.from('suscriptores').update({ confirmado: true, confirmado_at: new Date().toISOString() }).eq('id', sus.id);
  return NextResponse.redirect(new URL('/suscripciones?estado=confirmado', url.origin));
}
