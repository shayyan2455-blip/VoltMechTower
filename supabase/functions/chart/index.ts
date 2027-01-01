import { createClient } from 'npm:@supabase/supabase-js@2';
import { verifyChartToken } from '../_shared/chart-token.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'GET') return new Response('Method not allowed.', { status: 405, headers: cors });

  const url = new URL(req.url);
  const id = url.searchParams.get('id') ?? '';
  const exp = url.searchParams.get('e') ?? '';
  const sig = url.searchParams.get('s') ?? '';
  if (!(await verifyChartToken(id, exp, sig))) {
    return new Response('This download link is invalid or has expired.', { status: 403, headers: cors });
  }

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });
  const { data, error } = await db.rpc('chart_export', { reading: Number(id) });
  if (error || typeof data !== 'string') {
    return new Response('Chart not found.', { status: 404, headers: cors });
  }

  return new Response(data, {
    headers: {
      ...cors,
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Content-Disposition': `attachment; filename="VoltMech-selection-chart-${id}.svg"`,
      'Cache-Control': 'private, max-age=3600',
    },
  });
});
