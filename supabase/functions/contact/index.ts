import { createClient } from 'npm:@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6.10.1';
import { chartLink } from '../_shared/chart-token.ts';

const sites = (Deno.env.get('SITE_URL') ?? '').split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);

const htmlEsc: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => htmlEsc[c]);

function b64urlJson(value: unknown) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const flowNames: Record<string, string> = { 'm3/hr': 'm³/hr', lpm: 'LPM', GPM: 'US GPM', IMGPM: 'Imperial GPM' };
const flowName = (u: unknown) => flowNames[String(u)] ?? String(u ?? '');

type Inputs = Record<string, any>;
type Options = { size: number; cells: number; total: number }[];

function calcPlain(inputs: Inputs, result: Record<string, any>, calcUrl: string, chartUrl: string) {
  const options: Options = Array.isArray(result.options) ? result.options : [];
  return `\n\n--- Calculation ---\nWater flow rate: ${inputs.flow} ${flowName(inputs.flow_unit)}\nHot water inlet: ${inputs.inlet} °${inputs.inlet_unit}\nCold water outlet: ${inputs.outlet} °${inputs.outlet_unit}\nWet bulb: ${inputs.wet_bulb} °${inputs.wet_bulb_unit}\n\nRequired capacity: ${result.capacity} RT\nRange: ${result.range_c} °C, approach: ${result.approach_c} °C\nHeat load: ${result.heat_kw} kW\nModels:\n` +
    options.map((o) => `  ${o.size} RT x ${o.cells} cells = ${o.total} RT`).join('\n') +
    `\n\nOpen in Calculator: ${calcUrl}\nDownload Chart: ${chartUrl}\n(The download link expires in 30 days.)`;
}

function calcHtml(inputs: Inputs, result: Record<string, any>, calcUrl: string, chartUrl: string) {
  const options: Options = Array.isArray(result.options) ? result.options : [];
  const row = (label: string, value: string) =>
    `<tr><td style="padding:4px 0;color:#17422c;width:44%;font-weight:bold"><strong>${label}</strong></td><td style="padding:4px 0">${value}</td></tr>`;
  const cell = 'padding:6px 0;border-bottom:1px solid #edf3ed';
  const head = 'padding:4px 0;border-bottom:1px solid #dbe7db;color:#17422c;font-size:12px;font-weight:bold;text-transform:uppercase;letter-spacing:.5px';
  const buttons = [
    calcUrl
      ? `<td style="padding-right:10px"><a href="${esc(calcUrl)}" style="display:inline-block;background:#1f6b3c;color:#ffffff;text-decoration:none;font-weight:bold;font-size:14px;padding:12px 20px;border-radius:8px">Open in Calculator</a></td>`
      : '',
    chartUrl
      ? `<td><a href="${esc(chartUrl)}" style="display:inline-block;background:#ffffff;color:#1f6b3c;text-decoration:none;font-weight:bold;font-size:14px;border:2px solid #1f6b3c;padding:10px 18px;border-radius:8px">Download Chart</a></td>`
      : '',
  ].join('');
  return `
  <div style="margin-top:24px;border:1px solid #dbe7db;border-radius:12px;padding:18px 20px">
    <div style="font-size:13px;color:#17422c;font-weight:bold;text-transform:uppercase;letter-spacing:.8px"><strong>Attached calculation</strong></div>
    <div style="font-size:26px;font-weight:bold;color:#17422c;margin:4px 0 12px"><strong>${esc(result.capacity)} RT</strong> <span style="font-size:13px;font-weight:normal;color:#5b6b60">required capacity</span></div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;line-height:1.5;border-collapse:collapse">
      ${row('Water flow rate', `${esc(inputs.flow)} ${esc(flowName(inputs.flow_unit))}`)}
      ${row('Hot water inlet', `${esc(inputs.inlet)} °${esc(inputs.inlet_unit)}`)}
      ${row('Cold water outlet', `${esc(inputs.outlet)} °${esc(inputs.outlet_unit)}`)}
      ${row('Wet bulb', `${esc(inputs.wet_bulb)} °${esc(inputs.wet_bulb_unit)}`)}
      ${row('Range / Approach', `${esc(result.range_c)} °C / ${esc(result.approach_c)} °C`)}
      ${row('Heat load', `${esc(Number(result.heat_kw).toLocaleString('en-US', { maximumFractionDigits: 1 }))} kW`)}
    </table>
    <div style="margin-top:14px;font-size:13px;color:#17422c;font-weight:bold;text-transform:uppercase;letter-spacing:.8px"><strong>Model options</strong></div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;border-collapse:collapse">
      <tr><td style="${head}"><strong>Cell size</strong></td><td style="${head}"><strong>Cells</strong></td><td style="${head};text-align:right"><strong>Total</strong></td></tr>
      ${options.map((o) => `<tr><td style="${cell}">${esc(o.size)} RT</td><td style="${cell}">${esc(o.cells)}</td><td style="${cell};text-align:right">${esc(o.total)} RT</td></tr>`).join('')}
    </table>
    ${buttons ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:18px"><tr>${buttons}</tr></table>` : ''}
    <div style="margin-top:10px;font-size:12px;color:#6b7a70">Open the calculation in the calculator (sign in to VoltMech first) or download the selection chart. The download link expires in 30 days.</div>
  </div>`;
}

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
  const name = text(body?.name, 100), email = text(body?.email, 254), phone = text(body?.phone, 40), message = text(body?.message, 3000);
  if (!name || !message) return reply({ error: 'Enter your name and a message.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply({ error: 'Enter a valid email address.' });

  const hourAgo = new Date(Date.now() - 3600000).toISOString();
  const { count, error: countError } = await db.from('contact_log').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('at', hourAgo);
  if (countError) return reply({ error: 'Could not send. Try again later.' });
  if ((count ?? 0) >= 5) return reply({ error: 'Too many messages. Try again in an hour.' });

  let calc: { inputs: Inputs; result: Record<string, any>; chartUrl: string; calcUrl: string } | null = null;
  if (body?.reading != null && body?.reading !== '') {
    const reading = Number(body.reading);
    if (!Number.isInteger(reading) || reading <= 0) return reply({ error: 'That calculation was not found. Run it again.' });
    const { data: row } = await db.from('readings').select('id, inputs, result').eq('id', reading).eq('user_id', user.id).maybeSingle();
    if (!row) return reply({ error: 'That calculation was not found. Run it again.' });
    const inputs = (row.inputs ?? {}) as Inputs;
    const result = { ...(row.result ?? {}), id: row.id };
    const chartUrl = await chartLink(row.id);
    const calcUrl = sites[0] ? `${sites[0]}/?calc=${b64urlJson({ i: inputs, r: result, c: chartUrl })}#calculator` : '';
    calc = { inputs, result, chartUrl, calcUrl };
  }

  const account = user.email ?? '';
  const html = `
  <div style="background:#eef7ee;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#13261a">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #dbe7db">
      <tr><td style="background:#17422c;padding:20px 26px;color:#ffffff">
        <div style="font-size:13px;font-weight:bold;letter-spacing:1.5px;opacity:.9"><strong>VOLTMECH ENGINEERING</strong></div>
        <div style="font-size:24px;font-weight:bold;margin-top:4px"><strong>New technical enquiry</strong></div>
      </td></tr>
      <tr><td style="padding:24px 26px">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:15px;line-height:1.5;border-collapse:collapse">
          <tr><td style="padding:3px 0;color:#17422c;width:110px;font-weight:bold"><strong>Name</strong></td><td style="padding:3px 0;font-weight:bold">${esc(name)}</td></tr>
          <tr><td style="padding:3px 0;color:#17422c;font-weight:bold"><strong>Email</strong></td><td style="padding:3px 0;font-weight:bold"><a href="mailto:${esc(email)}" style="color:#1f6b3c">${esc(email)}</a></td></tr>
          <tr><td style="padding:3px 0;color:#17422c;font-weight:bold"><strong>Phone</strong></td><td style="padding:3px 0">${phone ? esc(phone) : '—'}</td></tr>
          <tr><td style="padding:3px 0;color:#17422c;font-weight:bold"><strong>Account</strong></td><td style="padding:3px 0">${esc(account)}</td></tr>
        </table>
        <div style="margin-top:18px;font-size:13px;color:#17422c;font-weight:bold;text-transform:uppercase;letter-spacing:.8px"><strong>Message</strong></div>
        <div style="margin-top:6px;padding:14px 16px;background:#eef7ee;border-left:4px solid #24713f;border-radius:6px;font-size:15px;line-height:1.55;white-space:pre-wrap">${esc(message)}</div>
        ${calc ? calcHtml(calc.inputs, calc.result, calc.calcUrl, calc.chartUrl) : ''}
      </td></tr>
      <tr><td style="padding:14px 26px;background:#f6faf6;color:#6b7a70;font-size:12px">Sent from the VoltMech Technical Guide contact form. Reply to this email to answer ${esc(name)} directly.</td></tr>
    </table>
  </div>`;
  const plain = `Name: ${name}\nEmail: ${email}\nAccount: ${account}\nPhone: ${phone || '-'}\n\n${message}` +
    (calc ? calcPlain(calc.inputs, calc.result, calc.calcUrl, calc.chartUrl) : '');

  await db.from('contact_log').insert({ user_id: user.id });
  try {
    const mail = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true,
      auth: { user: Deno.env.get('GMAIL_USER'), pass: Deno.env.get('GMAIL_APP_PASSWORD') } });
    await mail.sendMail({
      from: Deno.env.get('GMAIL_USER'),
      to: Deno.env.get('SUPPORT_EMAIL') || 'mech@voltmech.com.pk',
      replyTo: { name, address: email },
      subject: `VoltMech technical enquiry — ${name.replace(/[\r\n]+/g, ' ')}`,
      text: plain,
      html,
    });
  } catch (e) {
    console.error(e);
    return reply({ error: 'Could not send. Try again later.' });
  }
  return reply({ sent: true });
});
