import { useEffect, useState } from 'react';
import { supabase } from './supabase.js';

export default function Admin() {
  const [allowed, setAllowed] = useState(null);
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');
  const [logs, setLogs] = useState([]);

  async function run(body) {
    const { data, error } = await supabase.functions.invoke('admin-users', { body });
    setError(error?.message ?? data?.error ?? '');
    if (data?.logs) setLogs(data.logs);
    if (data?.users) setUsers(data.users.filter((u) => u.role !== 'superadmin'));
    return !error && !data?.error;
  }
  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return setAllowed(false);
      const { data } = await supabase.from('profiles').select('role').eq('id', user.id).single();
      setAllowed(data?.role === 'superadmin');
    });
  }, []);
  useEffect(() => { if (allowed) run({ action: 'list' }); }, [allowed]);

  async function add(e) {
    e.preventDefault();
    const form = e.target;
    if (await run({ action: 'create', ...Object.fromEntries(new FormData(form)) })) form.reset();
  }

  if (allowed !== true) return null;

  return (
    <section>
      <h2>Create Account</h2>
      <form className="row" onSubmit={add}>
        <input name="email" type="email" placeholder="Email" aria-label="Email" required />
        <input name="password" type="password" placeholder="Password (10+ characters)" aria-label="Password" minLength="10" autoComplete="new-password" required />
        <button>Add account</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      <ul className="list">
        {users.map((u) => (
          <li key={u.id}>
            <span>{u.email}</span>
            <button onClick={() => confirm(`Remove ${u.email}?`) && run({ action: 'remove', id: u.id })}>Remove</button>
          </li>
        ))}
      </ul>
      <h3>Account activity</h3>
      <ul className="list">
        {logs.map((l) => <li key={l.id}><span>{new Date(l.at).toLocaleString()}: {l.actor} {l.action} {l.target}</span></li>)}
      </ul>
    </section>
  );
}
