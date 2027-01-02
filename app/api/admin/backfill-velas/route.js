// app/api/admin/backfill-velas/route.js

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabaseAdmin';
import { descargarVelas } from '../../../../lib/yahoo';
import { calcularSMI } from '../../../../lib/indicador';
import { tokenValido } from '../../../../lib/admin';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request) {
  if (!tokenValido(request)) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  const url = new URL(request.url);
  const limit = Math.min(Number(url.searchParams.get('limit') || 10), 20);
  const offset = Math.max(Number(url.searchParams.get('offset') || 0), 0);

  const { data: empresas, error } = await supabaseAdmin
    .from('empresas')
    .select('id, ticker, nombre')
    .order('ticker', { ascending: true })
    .range(offset, offset + limit - 1);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const resultados = [];
  let ok = 0;
  let errores = 0;

  for (const empresa of empresas || []) {
    try {
      const { velas } = await descargarVelas(empresa.ticker, '1y', '1d');
      if (!velas || velas.length < 20) {
        resultados.push({ ticker: empresa.ticker, ok: false, error: 'Menos de 20 velas' });
        errores++;
        continue;
      }

      const velasParaGrafico = velas.slice(-250);
      const smis = calcularSMI(velas);
      const smisParaGrafico = smis.slice(-250);

      const { error: errUpsert } = await supabaseAdmin
        .from('paginas')
        .update({
          velas_grafico: {
            velas: velasParaGrafico,
            smis: smisParaGrafico
          }
        })
        .eq('ticker', empresa.ticker);

      if (errUpsert) {
        resultados.push({ ticker: empresa.ticker, ok: false, error: errUpsert.message });
        errores++;
      } else {
        resultados.push({ ticker: empresa.ticker, ok: true, velas: velasParaGrafico.length });
        ok++;
      }
    } catch (e) {
      resultados.push({ ticker: empresa.ticker, ok: false, error: e.message });
      errores++;
    }
  }

  return NextResponse.json({ ok, errores, resultados });
}
