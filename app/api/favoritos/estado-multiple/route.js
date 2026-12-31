// app/api/favoritos/estado-multiple/route.js
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabaseAdmin';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const url = new URL(request.url);
  const email = (url.searchParams.get('email') || '').trim().toLowerCase();
  if (!email) return NextResponse.json({ favoritos: [] });

  const { data: favs } = await supabaseAdmin
    .from('favoritos')
    .select('ticker')
    .eq('email', email);

  return NextResponse.json({ favoritos: (favs || []).map((f) => f.ticker) });
}
