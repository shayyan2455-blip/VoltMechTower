import { useEffect, useState } from 'react';
import { supabase } from './supabase.js';
import Admin from './Admin.jsx';
import Guide from './Guide.jsx';
import Password from './Password.jsx';
import Otp from './Otp.jsx';
import Results from './Results.jsx';

const fields = [['inlet', 'Hot Water Inlet', 'hot'], ['outlet', 'Cold Water Outlet', 'cold'], ['wet_bulb', 'Wet bulb', '']];

function decodeCalc(value) {
  try {
    const b64 = value.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '='));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

export default function Dashboard({ user }) {
  const [form, setForm] = useState({ flow: '', flow_unit: 'm3/hr', inlet: '', outlet: '', wet_bulb: '', inlet_unit: 'C', outlet_unit: 'C', wet_bulb_unit: 'C' });
  const [shown, setShown] = useState(null);
  const [error, setError] = useState('');
  const [admin, setAdmin] = useState(null);
  const [otp, setOtp] = useState(false);
  const [outUnit, setOutUnit] = useState('C');
  const [hash, setHash] = useState(location.hash);
  const set = (e) => { setForm({ ...form, [e.target.name]: e.target.value }); setShown(null); };

  useEffect(() => {
    const change = () => { setHash(location.hash); scrollTo(0, 0); };
    addEventListener('hashchange', change);
    return () => removeEventListener('hashchange', change);
  }, []);

  useEffect(() => {
    const param = new URLSearchParams(location.search).get('calc');
    if (!param) return;
    const shared = decodeCalc(param);
    if (!shared?.i || !shared?.r) return;
    const inputs = shared.i;
    setForm((f) => ({
      ...f,
      flow: inputs.flow ?? '', flow_unit: inputs.flow_unit ?? f.flow_unit,
      inlet: inputs.inlet ?? '', inlet_unit: inputs.inlet_unit ?? f.inlet_unit,
      outlet: inputs.outlet ?? '', outlet_unit: inputs.outlet_unit ?? f.outlet_unit,
      wet_bulb: inputs.wet_bulb ?? '', wet_bulb_unit: inputs.wet_bulb_unit ?? f.wet_bulb_unit,
    }));
    setOutUnit(inputs.outlet_unit === 'F' ? 'F' : 'C');
    setShown({ inputs, result: shared.r, chartUrl: typeof shared.c === 'string' ? shared.c : '' });
  }, []);

  useEffect(() => {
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
  }

  const r = shown?.result;
  if (admin === null) return <section><p>Loading…</p></section>;

  const tabs = [['calculator', 'Calculator'], ['guide', 'Technical guide'], ['account', 'Change password'], ...(admin ? [['accounts', 'Create Account']] : [])];
  const view = tabs.find(([id]) => hash === `#${id}`)?.[0] ?? 'calculator';

  const page = (
    <>
      <nav className="tabs noprint" aria-label="Dashboard pages">
        {tabs.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={view === id ? 'page' : undefined}>{label}</a>)}
      </nav>
      <section className="calc" hidden={view !== 'calculator'}>
        <p className="eyebrow">VOLTMECH / SELECTION SUITE</p>
        <h1><strong>Cooling Tower</strong> Performance Calculator</h1>
        <p className="tagline">Precision engineering. Intelligent selection.</p>
        <div className="stats">
          {[['Water Flow', form.flow_unit, 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z'],
            ['Temperature', `°${form.inlet_unit}`, 'M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0z'],
            ['Approach', `°${outUnit}`, 'M4 4h16v16H4zM4 15l5-5 4 4 7-7']].map(([label, value, icon]) => (
            <div key={label}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg>
              <span>{label}</span>
              <b>{value}</b>
            </div>
          ))}
        </div>
        <form className="panel" onSubmit={submit}>
          <div className="panel-head"><h2>Operating Parameters</h2><span>01 / INPUT</span></div>
          <label className="wide">Water Flow Rate
            <span className="input-unit">
              <select className="unit" name="flow_unit" aria-label="Water flow rate unit" value={form.flow_unit} onChange={set}>
                {['m3/hr', 'lpm', 'GPM', 'IMGPM'].map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
              <input placeholder="Enter value" name="flow" type="number" step="any" value={form.flow} onChange={set} required />
            </span>
          </label>
          {fields.map(([n, l, accent]) => <label key={n} className={n === 'wet_bulb' ? 'wide' : accent}>{l}
            <span className="input-unit">
              <select className="unit" name={`${n}_unit`} aria-label={`${l} unit`} value={form[`${n}_unit`]} onChange={set}>
                <option value="C">°C</option><option value="F">°F</option>
              </select>
              <input placeholder="Enter value" name={n} type="number" step="any" value={form[n]} onChange={set} required />
            </span>
          </label>)}
          <button className="wide">Run Calculation →</button>
        </form>
        {error && <p className="error" role="alert">{error}</p>}
        {r && <Results key={r.id} result={r} unit={outUnit} onUnit={setOutUnit} chartUrl={shown?.chartUrl} />}
      </section>
      {view === 'guide' && <div className="page noprint"><Guide shown={shown} userEmail={user.email} /></div>}
      {view === 'account' && <div className="page noprint"><Password /></div>}
      {view === 'accounts' && <div className="page noprint"><Admin /></div>}
    </>
  );
  return admin && otp ? <Otp>{page}</Otp> : page;
}
