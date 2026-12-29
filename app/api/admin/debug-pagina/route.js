// app/api/admin/debug-pagina/route.js

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabaseAdmin';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const url = new URL(request.url);
  const ticker = (url.searchParams.get('ticker') || '').toUpperCase();
  if (!ticker) {
    return NextResponse.json({ error: 'Falta ticker' }, { status: 400 });
  }

  const { data: pagina, error } = await supabaseAdmin
    .from('paginas')
    .select('ticker, actualizado_at, datos')
    .eq('ticker', ticker)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!pagina) {
    return NextResponse.json({ existe: false, ticker });
  }

  const datos = pagina.datos || {};
  const velas = datos.velasUltimas60 || [];
  const ultima = velas[velas.length - 1] || null;

  return NextResponse.json({
    existe: true,
    ticker: pagina.ticker,
    actualizado_at: pagina.actualizado_at,
    fecha_ultima_vela: ultima?.date || null,
    cierre_ultima_vela: ultima?.close || null,
    total_velas: velas.length,
    smi_actual: datos.smiActual ?? null,
    smi_ultimos_3: datos.smiUltimos3 ?? null,
    senalEL3: datos.senalEL3 ?? null,
    estadoEL3: datos.estadoEL3 ?? null
  });
}
