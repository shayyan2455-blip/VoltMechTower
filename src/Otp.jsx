import { useEffect, useState } from 'react';
import { supabase } from './supabase.js';

export default function Otp({ children }) {
  const [state, setState] = useState('checking');
  const [message, setMessage] = useState('');

  async function call(body) {
    const { data, error } = await supabase.functions.invoke('otp', { body });
    setMessage(error?.message ?? data?.error ?? (data?.sent ? 'Code sent to your email.' : ''));
    if (data?.verified) setState('verified');
    else setState('waiting');
    return data;
  }
  useEffect(() => { call({ action: 'status' }).then((d) => { if (d && !d.verified) call({ action: 'send' }); }); }, []);

  if (state === 'verified') return children;
  if (state === 'checking') return <section><p>Checking…</p></section>;
  return (
    <section>
      <h2>Enter your login code</h2>
      <form className="row" onSubmit={(e) => { e.preventDefault(); call({ action: 'verify', code: new FormData(e.target).get('code') }); }}>
        <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" placeholder="6-digit code" aria-label="6-digit code" required />
        <button>Verify</button>
        <button type="button" onClick={() => call({ action: 'send' })}>Send a new code</button>
      </form>
      {message && <p role="status">{message}</p>}
    </section>
  );
}
