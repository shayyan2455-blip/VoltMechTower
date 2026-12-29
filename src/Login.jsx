import { useState } from 'react';
import { supabase } from './supabase.js';
import PasswordInput from './PasswordInput.jsx';

export default function Login() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!supabase) return setError('Login is not connected yet. Add your Supabase keys to .env.');
    setBusy(true); setError('');
    const f = new FormData(e.target);
    const { error } = await supabase.auth.signInWithPassword({ email: f.get('email'), password: f.get('password') });
    if (error) setError('Could not log in. Check your email and password.');
    setBusy(false);
  }

  return (
    <form className="login" onSubmit={submit}>
      <h2>Log in</h2>
      <label>Email<input name="email" type="email" autoComplete="username" required /></label>
      <PasswordInput label="Password" name="password" autoComplete="current-password" required />
      {error && <p className="error" role="alert">{error}</p>}
      <button disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      <small>Accounts are created by your administrator.</small>
    </form>
  );
}
