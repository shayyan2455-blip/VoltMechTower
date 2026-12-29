import { createClient } from 'npm:@supabase/supabase-js@2';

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
  if (!sites.length) return reply({ error: 'Server is not configured.' }, 500);
  if (req.method !== 'POST') return reply({ error: 'Not allowed.' }, 405);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const token = req.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
  const { data: { user } } = await db.auth.getUser(token);
  if (!user) return reply({ error: 'Not allowed.' }, 401);
  const { data: me } = await db.from('profiles').select('role').eq('id', user.id).single();
  if (me?.role !== 'superadmin') return reply({ error: 'Not allowed.' }, 403);

  const { data: setting } = await db.from('settings').select('require_otp').maybeSingle();
  if (setting?.require_otp) {
    const claims = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    const { data: passed } = await db.from('otp').select('id').eq('session_id', claims.session_id).eq('verified', true).limit(1);
    if (!passed?.length) return reply({ error: 'Enter your email code first.' }, 403);
  }

  const body = await req.json().catch(() => null);
  if (!body) return reply({ error: 'Bad request.' }, 400);
  const { action, email, password, id } = body;
  const log = (what: string, target: string) => db.from('audit_log').insert({ actor: user.email, action: what, target });

  if (action === 'create') {
    if (typeof email !== 'string' || typeof password !== 'string' || password.length < 10) {
      return reply({ error: 'Enter an email and a password of at least 10 characters.' });
    }
    const { error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) return reply({ error: error.message });
    await log('created', email);
  }
  if (action === 'remove') {
    const { data: target } = await db.from('profiles').select('role, email').eq('id', id).single();
    if (target?.role !== 'user') return reply({ error: 'This account cannot be removed.' });
    const { error } = await db.auth.admin.deleteUser(id);
    if (error) return reply({ error: error.message });
    await log('removed', target.email);
  }
  const { data: users } = await db.from('profiles').select('id, email, role').neq('role', 'superadmin').order('email');
  const { data: logs } = await db.from('audit_log').select('*').order('id', { ascending: false }).limit(20);
  return reply({ users, logs });
});
