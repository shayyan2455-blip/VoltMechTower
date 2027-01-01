import { useState } from 'react';
import { supabase } from './supabase.js';

const email = 'voltmechcooolingtower@gmail.com';

export default function Guide({ shown }) {
  const [status, setStatus] = useState({});
  const [busy, setBusy] = useState(false);

  async function send(e) {
    e.preventDefault();
    const form = e.target;
    const { name, phone, message, attach } = Object.fromEntries(new FormData(form));
    setBusy(true);
    setStatus({});
    const { data, error } = await supabase.functions.invoke('contact', {
      body: { name, phone, message, reading: attach ? shown.result.id : null },
    });
    setBusy(false);
    if (error || data?.error) return setStatus({ error: data?.error ?? 'Could not send. Try again later.' });
    form.reset();
    setStatus({ ok: 'Your message has been sent.' });
  }

  return (
    <section className="guide">
      <h2>Technical Guide</h2>
      <ul>
        <li>Water flow rate must be higher than 450 lpm (27 m³/hr).</li>
        <li>Hot water inlet: 30 to 55 °C (86 to 131 °F).</li>
        <li>Wet bulb: 24 to 31 °C (75.2 to 87.8 °F).</li>
        <li>Cold water outlet must be higher than the wet bulb.</li>
        <li>Range (inlet minus outlet): 2 to 22 °C (3.6 to 39.6 °F).</li>
      </ul>
      <p>Official email: <a href={`mailto:${email}`}>{email}</a></p>
      <form className="panel" onSubmit={send}>
        <div className="panel-head"><h2>Contact us</h2></div>
        <label>Name<input name="name" maxLength="100" required /></label>
        <label>Phone (optional)<input name="phone" type="tel" maxLength="40" /></label>
        <label className="wide">Message<textarea name="message" rows="5" maxLength="3000" placeholder="Invoice request or other help" required /></label>
        {shown ? (
          <label className="wide check">
            <input name="attach" type="checkbox" defaultChecked />
            Attach my calculation: {shown.result.capacity} RT
          </label>
        ) : <p className="wide">Run a calculation first if you want to attach it.</p>}
        <button className="wide" disabled={busy}>{busy ? 'Sending…' : 'Send'}</button>
        {status.error && <p className="error wide" role="alert">{status.error}</p>}
        {status.ok && <p className="wide" role="status">{status.ok}</p>}
      </form>
    </section>
  );
}
