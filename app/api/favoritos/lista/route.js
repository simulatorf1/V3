import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabaseAdmin';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const url = new URL(request.url);
  const email = (url.searchParams.get('email') || '').trim().toLowerCase();
  if (!email) return NextResponse.json({ favoritos: [] });

  const { data: favs } = await supabaseAdmin.from('favoritos').select('ticker, creado_at').eq('email', email).order('creado_at', { ascending: false });
  const tickers = (favs || []).map((f) => f.ticker);
  if (tickers.length === 0) return NextResponse.json({ favoritos: [] });

  const { data: empresas } = await supabaseAdmin.from('empresas').select('ticker, nombre').in('ticker', tickers);
  const mapa = {};
  for (const e of empresas || []) mapa[e.ticker] = e.nombre;

  const { data: paginas } = await supabaseAdmin.from('paginas').select('ticker, smi_actual, zona').in('ticker', tickers);
  const mapaPag = {};
  for (const p of paginas || []) mapaPag[p.ticker] = p;

  const { data: operaciones } = await supabaseAdmin.from('operaciones').select('ticker').eq('estado', 'abierta').in('ticker', tickers);
  const enCartera = new Set((operaciones || []).map((o) => o.ticker));

  const favoritos = tickers.map((t) => ({
    ticker: t,
    nombre: mapa[t] || t,
    smiActual: mapaPag[t]?.smi_actual ?? null,
    estado: mapaPag[t]?.zona ?? null,
    enCartera: enCartera.has(t)
  }));

  return NextResponse.json({ favoritos });
}
