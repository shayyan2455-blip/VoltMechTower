import { useState } from 'react';
import { supabase } from './supabase.js';
import PasswordInput from './PasswordInput.jsx';

export default function Password() {
  const [message, setMessage] = useState('');

  async function save(e) {
    e.preventDefault();
    const form = e.target;
    const { password, again } = Object.fromEntries(new FormData(form));
    if (password !== again) return setMessage('The passwords do not match.');
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return setMessage(error.message);
    await supabase.auth.signOut({ scope: 'others' });
    form.reset();
    setMessage('Password changed.');
  }

  return (
    <section>
      <h2>Change password</h2>
      <form className="row passwords" onSubmit={save}>
        {[['password', 'New password'], ['again', 'Repeat new password']].map(([n, l]) => (
          <PasswordInput key={n} name={n} placeholder={l} aria-label={l} minLength="10" autoComplete="new-password" required />
        ))}
        <button>Change</button>
      </form>
      {message && <p role="status">{message}</p>}
    </section>
  );
}
