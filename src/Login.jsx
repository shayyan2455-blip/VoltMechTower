import { useEffect, useRef, useState } from 'react';
import { supabase } from './supabase.js';

const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;

export default function Login() {
  const box = useRef(null);
  const widget = useRef(null);
  const [captcha, setCaptcha] = useState('');
  useEffect(() => {
    if (!siteKey) return;
    const draw = () => {
      if (widget.current === null && box.current) widget.current = window.turnstile.render(box.current, { sitekey: siteKey, callback: setCaptcha, 'expired-callback': () => setCaptcha('') });
    };
    if (window.turnstile) draw();
    else {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.onload = draw;
      document.head.appendChild(script);
    }
    return () => { if (widget.current !== null) window.turnstile.remove(widget.current); widget.current = null; };
  }, []);

  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!supabase) return setError('Login is not connected yet. Add your Supabase keys to .env.');
    setBusy(true); setError('');
    const f = new FormData(e.target);
    const { error } = await supabase.auth.signInWithPassword({ email: f.get('email'), password: f.get('password'), options: { captchaToken: captcha || undefined } });
    if (siteKey) { window.turnstile?.reset(widget.current); setCaptcha(''); }
    if (error) setError('Could not log in. Check your email and password.');
    setBusy(false);
  }

  return (
    <form className="login" onSubmit={submit}>
      <h2>Log in</h2>
      <label>Email<input name="email" type="email" autoComplete="username" required /></label>
      <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
      {siteKey && <div ref={box} />}
      {error && <p className="error" role="alert">{error}</p>}
      <button disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      <small>Accounts are created by your administrator.</small>
    </form>
  );
}
