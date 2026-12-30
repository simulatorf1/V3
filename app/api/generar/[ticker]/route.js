// app/api/generar/[ticker]/route.js

import { supabaseAdmin } from '../../../../lib/supabaseAdmin';
import { procesarEmpresa } from '../../../../lib/autogenerar';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request, { params }) {
  const ticker = params.ticker.toUpperCase();

  try {
    const { data: empresa } = await supabaseAdmin
      .from('empresas')
      .select('*')
      .eq('ticker', ticker)
      .maybeSingle();

    if (!empresa) {
      return Response.json({ error: 'Empresa no encontrada' }, { status: 404 });
    }

    const resultado = await procesarEmpresa(empresa);

    return Response.json({
      ok: true,
      empresa: {
        ticker: empresa.ticker,
        nombre: empresa.nombre,
        sector: empresa.sector
      },
      senal: resultado.senal,
      operacionCreada: resultado.operacionCreada,
      articuloCreado: resultado.articuloCreado
    });
  } catch (err) {
    console.error('Error generando:', err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}
```
