import { useEffect, useState } from 'react';
import { supabase } from './supabase.js';

export default function Mfa({ onDone }) {
  const [factor, setFactor] = useState(null);
  const [error, setError] = useState('');

  async function start() {
    const { data, error } = await supabase.auth.mfa.listFactors();
    if (error) return setError(error.message);
    if (data.totp[0]) return setFactor({ id: data.totp[0].id });
    for (const f of data.all) await supabase.auth.mfa.unenroll({ factorId: f.id });
    const res = await supabase.auth.mfa.enroll({ factorType: 'totp' });
    if (res.error) return setError(res.error.message);
    setFactor({ id: res.data.id, qr: res.data.totp.qr_code });
  }
  useEffect(() => { start(); }, []);

  async function verify(e) {
    e.preventDefault();
    const code = new FormData(e.target).get('code');
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
    if (error) return setError(error.message);
    onDone();
  }

  return (
    <>
      <p>Two-factor verification is needed to manage accounts.</p>
      {factor?.qr && <><p>Scan this with an authenticator app, then enter the code.</p><img src={factor.qr} alt="QR code" width="200" /></>}
      {factor && (
        <form className="row" onSubmit={verify}>
          <input name="code" inputMode="numeric" pattern="[0-9]{6}" placeholder="6-digit code" aria-label="6-digit code" required />
          <button>Verify</button>
        </form>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}
