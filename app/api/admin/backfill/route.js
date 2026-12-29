// app/api/admin/backfill/route.js

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabaseAdmin';
import { backfillEmpresa } from '../../../../lib/backfill';
import { tokenValido } from '../../../../lib/admin';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request) {
  if (!tokenValido(request)) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  const url = new URL(request.url);
  const desde = url.searchParams.get('desde') || '2026-12-01';
  const hasta = url.searchParams.get('hasta') || new Date().toISOString().slice(0, 10);
  const limit = Math.min(Number(url.searchParams.get('limit') || 10), 20);
  const offset = Math.max(Number(url.searchParams.get('offset') || 0), 0);

  const { data: empresas, error } = await supabaseAdmin
    .from('empresas')
    .select('id, ticker, nombre, sector, mercado')
    .order('ticker', { ascending: true })
    .range(offset, offset + limit - 1);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const resultados = [];
  let totalSenales = 0;
  let totalOperaciones = 0;
  let totalArticulos = 0;

  for (const empresa of empresas || []) {
    try {
      const r = await backfillEmpresa(empresa, desde, hasta);
      resultados.push({ ...r, ok: true });
      totalSenales += r.senalesDetectadas;
      totalOperaciones += r.operacionesCreadas;
      totalArticulos += r.articulosCreados;
    } catch (e) {
      resultados.push({ ticker: empresa.ticker, ok: false, error: e.message });
    }
  }

  return NextResponse.json({
    ok: true,
    desde,
    hasta,
    offset,
    limit,
    totalSenales,
    totalOperaciones,
    totalArticulos,
    resultados
  });
}
