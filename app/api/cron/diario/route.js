// app/api/cron/diario/route.js

import { supabaseAdmin } from '../../../../lib/supabaseAdmin';
import { procesarEmpresa } from '../../../../lib/autogenerar';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request) {
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const url = new URL(request.url);
  const limit = Math.min(Number(url.searchParams.get('limit') || 50), 200);
  const offset = Math.max(Number(url.searchParams.get('offset') || 0), 0);

  const { data: empresas, error, count } = await supabaseAdmin
    .from('empresas')
    .select('id, ticker, nombre, sector, mercado', { count: 'exact' })
    .order('ticker', { ascending: true })
    .range(offset, offset + limit - 1);

  if (error) {
    return Response.json({ ok: false, error: error.message }, { status: 500 });
  }

  let procesadas = 0;
  let errores = 0;
  let senales = 0;
  let operacionesNuevas = 0;
  let articulosNuevos = 0;
  const detalles = [];

  for (const empresa of empresas || []) {
    try {
      const r = await procesarEmpresa(empresa);
      procesadas++;
      if (r.senal) senales++;
      if (r.operacionCreada) operacionesNuevas++;
      if (r.articuloCreado) articulosNuevos++;
      detalles.push({ ticker: empresa.ticker, ok: true });
    } catch (e) {
      errores++;
      detalles.push({ ticker: empresa.ticker, ok: false, error: e.message });
    }
  }

  return Response.json({
    ok: true,
    total: count ?? null,
    offset,
    limit,
    procesadas,
    errores,
    senales,
    operacionesNuevas,
    articulosNuevos,
    hay_mas: count !== null ? offset + limit < count : false,
    siguiente_offset: offset + limit,
    detalles
  });
}
