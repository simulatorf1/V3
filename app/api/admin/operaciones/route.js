// app/api/admin/operaciones/route.js

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabaseAdmin';
import { tokenValido } from '../../../../lib/admin';
import { registrarVenta } from '../../../../lib/operaciones';
import { generarArticuloCierre } from '../../../../lib/articulos';

export const dynamic = 'force-dynamic';

async function autorizado() {
  try {
    return tokenValido();
  } catch (e) {
    return false;
  }
}

export async function GET() {
  if (!(await autorizado())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  const { data: abiertas } = await supabaseAdmin
    .from('operaciones')
    .select('*')
    .eq('estado', 'abierta')
    .order('fecha_entrada', { ascending: false });

  const { data: cerradas } = await supabaseAdmin
    .from('operaciones')
    .select('*')
    .eq('estado', 'cerrada')
    .order('fecha_venta', { ascending: false })
    .limit(200);

  return NextResponse.json({ abiertas: abiertas || [], cerradas: cerradas || [] });
}

export async function POST(request) {
  if (!(await autorizado())) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return NextResponse.json({ error: 'JSON inválido' }, { status: 400 });
  }

  const { id, fechaVenta, precioVenta, comisionVenta } = body || {};
  if (!id || !fechaVenta || !precioVenta) {
    return NextResponse.json({ error: 'Faltan campos: id, fechaVenta, precioVenta' }, { status: 400 });
  }

  const res = await registrarVenta({ id, fechaVenta, precioVenta, comisionVenta });
  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: 400 });
  }

  try {
    const { data: empresa } = await supabaseAdmin
      .from('empresas')
      .select('*')
      .eq('ticker', res.operacion.ticker)
      .maybeSingle();
    if (empresa) {
      await generarArticuloCierre(res.operacion, empresa);
    }
  } catch (e) {
    console.error('Error generando artículo de cierre:', e.message);
  }

  return NextResponse.json({ ok: true, operacion: res.operacion });
}
