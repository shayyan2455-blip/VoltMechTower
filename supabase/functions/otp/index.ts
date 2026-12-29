import { createClient } from 'npm:@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6.10.1';

const site = Deno.env.get('SITE_URL');
const cors = {
  'Access-Control-Allow-Origin': site ?? 'null',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });
const sha = async (text: string) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('');

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const token = req.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
  const { data: { user } } = await db.auth.getUser(token);
  if (!user) return reply({ error: 'Not allowed.' }, 401);
  const { data: me } = await db.from('profiles').select('role').eq('id', user.id).single();
  const claims = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
  if (me?.role !== 'superadmin' || !claims.amr?.some((a: { method: string }) => a.method === 'password')) {
    return reply({ error: 'Not allowed.' }, 403);
  }
  const { action, code } = await req.json().catch(() => ({}));
  const session = claims.session_id;
  const { data: row } = await db.from('otp').select('*').eq('session_id', session).order('id', { ascending: false }).limit(1).maybeSingle();
  if (row?.verified) return reply({ verified: true });

  if (action === 'send') {
    const hourAgo = new Date(Date.now() - 3600000).toISOString();
    const { count } = await db.from('otp').select('id', { count: 'exact', head: true }).eq('user_id', user.id).gte('sent', hourAgo);
    if ((count ?? 0) >= 5) return reply({ error: 'Too many codes requested. Try again in an hour.' });
    const fresh = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
    const { error } = await db.from('otp').insert({ user_id: user.id, session_id: session, hash: await sha(session + fresh) });
    if (error) return reply({ error: 'Could not create a code.' });
    try {
      const mail = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true,
        auth: { user: Deno.env.get('GMAIL_USER'), pass: Deno.env.get('GMAIL_APP_PASSWORD') } });
      await mail.sendMail({ from: Deno.env.get('GMAIL_USER'), to: user.email, subject: 'Your VoltMech login code',
        text: `Your login code is ${fresh}. It expires in 5 minutes.` });
    } catch (e) {
      console.error(e);
      return reply({ error: 'Could not send the email.' });
    }
    return reply({ sent: true });
  }

  if (action === 'verify') {
    if (!row || row.tries >= 5 || Date.now() - Date.parse(row.sent) > 300000) return reply({ error: 'Code expired. Request a new one.' });
    const { data: counted } = await db.from('otp').update({ tries: row.tries + 1 }).eq('id', row.id).eq('tries', row.tries).select();
    if (!counted?.length || row.hash !== await sha(session + code)) return reply({ error: 'Wrong code.' });
    await db.from('otp').update({ verified: true }).eq('id', row.id);
    return reply({ verified: true });
  }
  return reply({ verified: false });
});
