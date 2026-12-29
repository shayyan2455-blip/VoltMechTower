import { useState } from 'react';
import { supabase } from './supabase.js';

const heatUnits = { kW: 1, 'BTU/hr': 3412.1425, 'kcal/hr': 859.845, TR: 0.284345 };
const flowUnits = { 'm3/hr': 1, lpm: 1000 / 60, GPM: 1 / 0.227124708, IMGPM: 1 / 0.2727654 };
const num = (v) => +v.toFixed(2);

function Row({ label, value, unit, options, onChange, accent }) {
  return (
    <div className={`cell ${accent ?? ''}`}>
      <span className="tag">{label}</span>
      <b>{value} {unit}</b>
      <select aria-label={`${label} unit`} value={unit.replace('°', '')} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
    </div>
  );
}

export default function Results({ inputs, result: r }) {
  const [temp, setTemp] = useState(inputs.temp_unit);
  const [flow, setFlow] = useState(inputs.flow_unit);
  const [heat, setHeat] = useState('kW');
  const [chart, setChart] = useState('');
  const [error, setError] = useState('');
  const t = (label, c, difference, accent) => (
    <Row label={label} value={temp === 'F' ? num(c * 9 / 5 + (difference ? 0 : 32)) : c} unit={`°${temp}`} options={['C', 'F']} onChange={setTemp} accent={accent} />
  );

  async function printChart() {
    setError('');
    if (chart) return print();
    const { data, error } = await supabase.rpc('chart', { reading: r.id });
    if (error) return setError(error.message);
    setChart(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(data)}`);
  }

  return (
    <div className="result">
      <div className="grid">
        {t('Hot Water Inlet', r.inlet_c, false, 'hot')}
        {t('Cold Water Outlet', r.outlet_c, false, 'cold')}
        {t('Wet bulb', r.wet_bulb_c)}
        <Row label="Water flow rate" value={num(r.flow_m3h * flowUnits[flow])} unit={flow} options={Object.keys(flowUnits)} onChange={setFlow} />
        {t('Range', r.range_c, true)}
        {t('Approach', r.approach_c, true)}
        <Row label="Total Heat Load" value={num(r.heat_kw * heatUnits[heat])} unit={heat} options={Object.keys(heatUnits)} onChange={setHeat} />
      </div>
      <svg className="arrows" viewBox="0 0 520 80" role="img" aria-label="Range runs from hot water inlet to cold water outlet, approach from cold water outlet to wet bulb">
        <path fill="var(--hot)" d="M0 42h264V30l24 24-24 24V66H0z" />
        <path fill="var(--cold)" d="M290 42h186V30l24 24-24 24V66H290z" />
        <g fill="currentColor" fontSize="11">
          <text x="0" y="18" fill="var(--hot)">Hot Water Inlet</text><text x="115" y="18">RANGE</text><text x="220" y="18" fill="var(--cold)">Cold Water Outlet</text><text x="355" y="18">APPROACH</text><text x="460" y="18">Wet bulb</text>
        </g>
      </svg>
      <h3 className="total">Total cooling tower capacity required: {r.capacity} RT</h3>
      <p><strong>Note: </strong><button className="print-btn" onClick={printChart}>Print Chart</button></p>
      {error && <p className="error" role="alert">{error}</p>}
      <p>Model selection capacity RT</p>
      <ol>{r.options.map((o) => <li key={o.cells}>{o.size} RT x {o.cells} CELLS = {o.total} RT</li>)}</ol>
      {chart && <img className="chart" src={chart} alt="Selection chart" onLoad={() => print()} />}
    </div>
  );
}
