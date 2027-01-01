import { createClient } from 'npm:@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6.10.1';

const sites = (Deno.env.get('SITE_URL') ?? '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);

Deno.serve(async (req) => {
  const origin = req.headers.get('Origin') ?? '';
  const cors = {
    'Access-Control-Allow-Origin': sites.includes(origin) ? origin : 'null',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Vary': 'Origin',
  };
  const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const token = req.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
  const { data: { user } } = await db.auth.getUser(token);
  if (!user) return reply({ error: 'Not allowed.' }, 401);

  const body = await req.json().catch(() => null);
  const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const name = text(body?.name, 100), phone = text(body?.phone, 40), message = text(body?.message, 3000);
  if (!name || !message) return reply({ error: 'Enter your name and a message.' });

  const hourAgo = new Date(Date.now() - 3600000).toISOString();
  const { count, error: countError } = await db.from('contact_log').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('at', hourAgo);
  if (countError) return reply({ error: 'Could not send. Try again later.' });
  if ((count ?? 0) >= 5) return reply({ error: 'Too many messages. Try again in an hour.' });

  let details = '';
  if (body.reading) {
    const { data } = await db.from('readings').select('inputs, result').eq('id', body.reading).eq('user_id', user.id).maybeSingle();
    if (!data) return reply({ error: 'That calculation was not found. Run it again.' });
    const i = data.inputs, r = data.result;
    details = `\n\n--- Calculation ---\nWater flow rate: ${i.flow} ${i.flow_unit}\nHot water inlet: ${i.inlet} °${i.inlet_unit}\nCold water outlet: ${i.outlet} °${i.outlet_unit}\nWet bulb: ${i.wet_bulb} °${i.wet_bulb_unit}\n\nRequired capacity: ${r.capacity} RT\nRange: ${r.range_c} °C, approach: ${r.approach_c} °C\nHeat load: ${r.heat_kw} kW\nModels:\n` +
      r.options.map((o: { size: number; cells: number; total: number }) => `  ${o.size} RT x ${o.cells} cells = ${o.total} RT`).join('\n');
  }

  await db.from('contact_log').insert({ user_id: user.id });
  try {
    const mail = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true,
      auth: { user: Deno.env.get('GMAIL_USER'), pass: Deno.env.get('GMAIL_APP_PASSWORD') } });
    await mail.sendMail({
      from: Deno.env.get('GMAIL_USER'),
      to: Deno.env.get('SUPPORT_EMAIL'),
      replyTo: user.email,
      subject: 'VoltMech technical enquiry',
      text: `Name: ${name}\nAccount: ${user.email}\nPhone: ${phone || '-'}\n\n${message}${details}`,
    });
  } catch (e) {
    console.error(e);
    return reply({ error: 'Could not send. Try again later.' });
  }
  return reply({ sent: true });
});
