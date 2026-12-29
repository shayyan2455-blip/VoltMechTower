import { useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import Admin from './Admin.jsx';
import Password from './Password.jsx';
import Otp from './Otp.jsx';
import Results from './Results.jsx';

const fields = [['inlet', 'Hot Water Inlet'], ['outlet', 'Cold Water Outlet'], ['wet_bulb', 'Wet bulb']];

export default function Dashboard({ user }) {
  const [form, setForm] = useState({ flow: '', flow_unit: 'm3/hr', inlet: '', outlet: '', wet_bulb: '', temp_unit: 'C' });
  const [shown, setShown] = useState(null);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');
  const [admin, setAdmin] = useState(null);
  const [otp, setOtp] = useState(false);
  const set = (e) => { setForm({ ...form, [e.target.name]: e.target.value }); setShown(null); };

  async function load() {
    const { data } = await supabase.from('readings').select('*').order('id', { ascending: false }).limit(10);
    setHistory(data ?? []);
  }
  useEffect(() => {
    load();
    supabase.from('profiles').select('role').eq('id', user.id).single()
      .then(async ({ data }) => {
        const setting = await supabase.from('settings').select('require_otp').maybeSingle();
        setOtp(Boolean(setting.data?.require_otp));
        setAdmin(data?.role === 'superadmin');
      });
  }, [user.id]);

  useEffect(() => {
    let last = Date.now();
    const touch = () => { last = Date.now(); };
    const events = ['pointerdown', 'pointermove', 'keydown', 'scroll'];
    events.forEach((n) => addEventListener(n, touch, { passive: true }));
    const timer = setInterval(() => { if (Date.now() - last > 15 * 60 * 1000) supabase.auth.signOut(); }, 30000);
    return () => { clearInterval(timer); events.forEach((n) => removeEventListener(n, touch)); };
  }, []);

  async function submit(e) {
    e.preventDefault();
    setError(''); setShown(null);
    const { data, error } = await supabase.rpc('calculate', form);
    if (error) return setError(error.message);
    setShown({ inputs: form, result: data });
    load();
  }

  const r = shown?.result;
  if (admin === null) return <section><p>Loading…</p></section>;

  const page = (
    <>
      <section>
        <h2>Select a cooling tower</h2>
        <form className="row" onSubmit={submit}>
          <label>Water flow rate
            <span className="input-unit"><span className="unit">m3/hr</span><input name="flow" type="number" step="any" value={form.flow} onChange={set} required /></span>
          </label>
          {fields.map(([n, l]) => <label key={n}>{l}
            <span className="input-unit">
              <select className="unit" name="temp_unit" aria-label={`${l} unit`} value={form.temp_unit} onChange={set}>
                <option value="C">°C</option><option value="F">°F</option>
              </select>
              <input name={n} type="number" step="any" value={form[n]} onChange={set} required />
            </span>
          </label>)}
          <button>Submit</button>
        </form>
        {error && <p className="error" role="alert">{error}</p>}
        {r && <Results key={r.id} inputs={shown.inputs} result={r} />}
      </section>
      <section className="noprint">
        <h2>Recent readings</h2>
        <ul className="list">
          {history.map((h) => (
            <li key={h.id}>
              <span>{new Date(h.created_at).toLocaleString()}: {h.inputs.flow} {h.inputs.flow_unit}, {h.inputs.inlet}/{h.inputs.outlet}/{h.inputs.wet_bulb} °{h.inputs.temp_unit}, {h.result.capacity} RT</span>
              <button onClick={() => { setShown({ ...h, result: { ...h.result, id: h.id } }); setForm(h.inputs); scrollTo(0, 0); }}>View</button>
            </li>
          ))}
        </ul>
      </section>
      <div className="noprint"><Password /></div>
      {admin && <div className="noprint"><Admin /></div>}
    </>
  );
  return admin && otp ? <Otp>{page}</Otp> : page;
}
