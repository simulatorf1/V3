import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabaseAdmin';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const url = new URL(request.url);
  const email = (url.searchParams.get('email') || '').trim().toLowerCase();
  const ticker = (url.searchParams.get('ticker') || '').trim().toUpperCase();
  if (!email || !ticker) return NextResponse.json({ esFavorito: false });
  const { data } = await supabaseAdmin.from('favoritos').select('id').eq('email', email).eq('ticker', ticker).maybeSingle();
  return NextResponse.json({ esFavorito: !!data });
}
