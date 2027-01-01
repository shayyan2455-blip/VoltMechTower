import { useEffect, useState } from 'react';
import { supabase } from './supabase.js';

const email = 'voltmechcooolingtower@gmail.com';
const flowNames = { 'm3/hr': 'm³/hr', lpm: 'LPM', GPM: 'US GPM', IMGPM: 'Imperial GPM' };
const flowName = (u) => flowNames[u] ?? u ?? '';

export default function Guide({ shown, userEmail }) {
  const [status, setStatus] = useState({});
  const [busy, setBusy] = useState(false);
  const [readings, setReadings] = useState(() => (shown ? [{ id: shown.result.id, inputs: shown.inputs, result: shown.result }] : []));
  const [attach, setAttach] = useState(Boolean(shown));
  const [selected, setSelected] = useState(shown ? String(shown.result.id) : '');

  useEffect(() => {
    let alive = true;
    supabase.from('readings').select('id, created_at, inputs, result').order('id', { ascending: false }).limit(10)
      .then(({ data }) => {
        if (!alive) return;
        const rows = (data ?? []).map((row) => ({
          id: row.id,
          created_at: row.created_at,
          inputs: row.inputs ?? {},
          result: { ...(row.result ?? {}), id: row.id },
        }));
        if (shown && !rows.some((row) => row.id === shown.result.id)) {
          rows.unshift({ id: shown.result.id, inputs: shown.inputs, result: shown.result });
        }
        setReadings(rows);
      });
    return () => { alive = false; };
  }, [shown]);

  const current = readings.find((row) => String(row.id) === selected) ?? null;

  function toggleAttach() {
    if (!attach && !selected && readings.length) setSelected(String(readings[0].id));
    setAttach(!attach);
  }

  function choose(value) {
    setSelected(value);
    if (value) setAttach(true);
  }

  async function send(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const { name, email: replyEmail, phone, message } = Object.fromEntries(new FormData(form));
    const reading = attach && selected ? Number(selected) : null;
    setBusy(true);
    setStatus({});
    const { data, error } = await supabase.functions.invoke('contact', {
      body: { name, email: replyEmail, phone, message, reading },
    });
    setBusy(false);
    if (error || data?.error) return setStatus({ error: data?.error ?? 'Could not send. Try again later.' });
    form.reset();
    setStatus({ ok: 'Your message has been sent.' });
  }

  const r = current?.result;
  const i = current?.inputs;
  const options = Array.isArray(r?.options) ? r.options : [];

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
        <label className="wide">Email
          <input name="email" type="email" maxLength="254" placeholder="you@company.com" autoComplete="email"
            defaultValue={userEmail ?? ''} required />
        </label>
        <label className="wide">Message<textarea name="message" rows="5" maxLength="3000" placeholder="Invoice request or other help" required /></label>

        <div className="attach-card wide">
          <div className="attach-head">
            <div>
              <b>Calculation attachment</b>
              <span>
                {attach && current
                  ? 'Included in your email with the parameters, model options and calculator / chart links.'
                  : readings.length
                    ? 'Off — turn on to pick one of your saved calculations.'
                    : 'Run a calculation in the Calculator tab first to attach it here.'}
              </span>
            </div>
            <button type="button" role="switch" aria-checked={attach} aria-label="Attach calculation to email"
              className="switch" onClick={toggleAttach} disabled={!readings.length} />
          </div>

          {attach && current && (
            <>
              {readings.length > 1 && (
                <select className="attach-select" aria-label="Calculation to attach" value={selected} onChange={(e) => choose(e.target.value)}>
                  {readings.map((row) => (
                    <option key={row.id} value={String(row.id)}>
                      {row.result.capacity} RT · {row.inputs.flow} {flowName(row.inputs.flow_unit)}
                      {row.created_at ? ` · ${new Date(row.created_at).toLocaleString()}` : ''}
                    </option>
                  ))}
                </select>
              )}
              <div className="attach-preview">
                <div className="attach-preview-top">
                  <span className="attach-cap"><b>{r.capacity}</b> RT</span>
                  <span className="attach-models">{options.map((o) => `${o.size} RT × ${o.cells}`).join(' · ')}</span>
                </div>
                <dl className="attach-facts">
                  <div><dt>Water flow</dt><dd>{i.flow} {flowName(i.flow_unit)}</dd></div>
                  <div><dt>Inlet</dt><dd>{i.inlet} °{i.inlet_unit}</dd></div>
                  <div><dt>Outlet</dt><dd>{i.outlet} °{i.outlet_unit}</dd></div>
                  <div><dt>Wet bulb</dt><dd>{i.wet_bulb} °{i.wet_bulb_unit}</dd></div>
                  <div><dt>Heat load</dt><dd>{Number(r.heat_kw).toLocaleString('en-US', { maximumFractionDigits: 1 })} kW</dd></div>
                </dl>
              </div>
            </>
          )}
        </div>

        <button className="wide" disabled={busy}>{busy ? 'Sending…' : 'Send'}</button>
        {status.error && <p className="error wide" role="alert">{status.error}</p>}
        {status.ok && <p className="wide" role="status">{status.ok}</p>}
      </form>
    </section>
  );
}
