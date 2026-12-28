import { useEffect, useState } from 'react';
import { supabase } from './supabase.js';

export default function Admin() {
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');

  async function run(body) {
    const { data, error } = await supabase.functions.invoke('admin-users', { body });
    setError(error?.message ?? data?.error ?? '');
    if (data?.users) setUsers(data.users);
    return !error && !data?.error;
  }
  useEffect(() => { run({ action: 'list' }); }, []);

  async function add(e) {
    e.preventDefault();
    const form = e.target;
    if (await run({ action: 'create', ...Object.fromEntries(new FormData(form)) })) form.reset();
  }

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
    </section>
  );
}
