import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': Deno.env.get('SITE_URL') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const token = req.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
  const { data: { user } } = await db.auth.getUser(token);
  if (!user) return reply({ error: 'Not allowed.' }, 401);
  const { data: me } = await db.from('profiles').select('role').eq('id', user.id).single();
  if (me?.role !== 'superadmin') return reply({ error: 'Not allowed.' }, 403);

  const { action, email, password, id } = await req.json();
  if (action === 'create') {
    if (!password || password.length < 10) return reply({ error: 'Use at least 10 characters for the password.' });
    const { error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) return reply({ error: error.message });
  }
  if (action === 'remove') {
    const { data: target } = await db.from('profiles').select('role').eq('id', id).single();
    if (target?.role !== 'user') return reply({ error: 'This account cannot be removed.' });
    const { error } = await db.auth.admin.deleteUser(id);
    if (error) return reply({ error: error.message });
  }
  const { data: users } = await db.from('profiles').select('id, email, role').order('email');
  return reply({ users });
});
