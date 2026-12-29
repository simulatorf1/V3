// app/api/cron/diario/route.js

import { supabaseAdmin } from '../../../../lib/supabaseAdmin';
import { procesarEmpresa } from '../../../../lib/autogenerar';
import { descargarVelas } from '../../../../lib/yahoo';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request) {
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const url = new URL(request.url);
  const limit = Math.min(Number(url.searchParams.get('limit') || 10), 50);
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

  // Actualizar máximo posterior de las operaciones cerradas del mes en curso
  const mesActual = new Date().toISOString().slice(0, 7);
  const { data: cerradasMes } = await supabaseAdmin
    .from('operaciones')
    .select('id, ticker, fecha_venta, precio_venta, maximo_posterior, fecha_maximo_posterior')
    .eq('estado', 'cerrada')
    .gte('fecha_venta', `${mesActual}-01`)
    .order('fecha_venta', { ascending: false });

  let maxPostActualizados = 0;
  for (const op of cerradasMes || []) {
    try {
      const { velas } = await descargarVelas(op.ticker, '1mo', '1d');
      if (!velas || velas.length === 0) continue;

      let maxPost = op.maximo_posterior ? Number(op.maximo_posterior) : 0;
      let fechaMax = op.fecha_maximo_posterior || null;

      for (const v of velas) {
        if (v.date <= op.fecha_venta) continue;
        if ((v.high || 0) > maxPost) {
          maxPost = v.high;
          fechaMax = v.date;
        }
      }

      if (maxPost > 0) {
        await supabaseAdmin
          .from('operaciones')
          .update({
            maximo_posterior: maxPost,
            fecha_maximo_posterior: fechaMax,
            rentabilidad_max_posterior: ((maxPost - op.precio_venta) / op.precio_venta) * 100
          })
          .eq('id', op.id);
        maxPostActualizados++;
      }
    } catch (e) {
      console.error('Error máximo posterior', op.ticker, e.message);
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
    maxPostActualizados,
    hay_mas: count !== null ? offset + limit < count : false,
    siguiente_offset: offset + limit,
    detalles
  });
}
