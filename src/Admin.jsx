import { useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import Mfa from './Mfa.jsx';

export default function Admin() {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');
  const [mfa, setMfa] = useState(false);
  const [logs, setLogs] = useState([]);

  async function run(body) {
    const { data, error } = await supabase.functions.invoke('admin-users', { body });
    setError(error?.message ?? data?.error ?? '');
    if (data?.mfa) setMfa(true);
    if (data?.logs) setLogs(data.logs);
    if (data?.users) setUsers(data.users);
    return !error && !data?.error;
  }
  useEffect(() => { run({ action: 'list' }); }, []);

  async function add(e) {
    e.preventDefault();
    const form = e.target;
    if (await run({ action: 'create', ...Object.fromEntries(new FormData(form)) })) form.reset();
  }

  if (mfa) return (
    <section>
      <h2>Accounts</h2>
      <Mfa onDone={() => { setMfa(false); run({ action: 'list' }); }} />
    </section>
  );

  return (
    <section>
      <h2>Accounts</h2>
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
            {u.role === 'user'
              ? <button onClick={() => confirm(`Remove ${u.email}?`) && run({ action: 'remove', id: u.id })}>Remove</button>
              : <em>Super admin</em>}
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
