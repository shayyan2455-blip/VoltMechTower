import { useState } from 'react';
import { supabase } from './supabase.js';

const num = (v) => +v.toFixed(2);

export default function Results({ result: r, unit: chosen, onUnit }) {
  const [chart, setChart] = useState('');
  const [error, setError] = useState('');
  const f = chosen === 'F';
  const unit = f ? '°F' : '°C';
  const temp = (c) => `${f ? num(c * 9 / 5 + 32) : c} ${unit}`;
  const gap = (c) => `${f ? num(c * 9 / 5) : c} ${unit}`;

  async function printChart() {
    setError('');
    if (chart) return print();
    const { data, error } = await supabase.rpc('chart', { reading: r.id });
    if (error) return setError(error.message);
    setChart(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(data)}`);
  }

  return (
    <div className="result">
      <div className="result-head">
        <p className="label">Required capacity</p>
        <select aria-label="Result temperature unit" value={chosen} onChange={(e) => onUnit(e.target.value)}>
          <option value="C">°C</option><option value="F">°F</option>
        </select>
      </div>
      <p className="capacity">{r.capacity} <small>RT</small></p>
      <ul className="ladder">
        <li className="in"><b>{temp(r.inlet_c)}</b> Hot water in</li>
        <li className="gap">Range {gap(r.range_c)}</li>
        <li className="out-water"><b>{temp(r.outlet_c)}</b> Cooled water out</li>
        <li className="gap">Approach {gap(r.approach_c)}</li>
        <li className="bulb"><b>{temp(r.wet_bulb_c)}</b> Wet bulb</li>
      </ul>
      <p>Heat load: {r.heat_kw.toLocaleString('en-US', { maximumFractionDigits: 1 })} kW ({Math.round(r.heat_kw * 3412.1425).toLocaleString('en-US')} BTU/hr)</p>
      <table>
        <thead><tr><th>Cell size</th><th>Cells</th><th>Total</th></tr></thead>
        <tbody>{r.options.map((o) => <tr key={o.cells}><td>{o.size} RT</td><td>{o.cells}</td><td>{o.total} RT</td></tr>)}</tbody>
      </table>
      <button className="link" onClick={printChart}>Print Chart</button>
      {error && <p className="error" role="alert">{error}</p>}
      {chart && <img className="chart" src={chart} alt="Selection chart" onLoad={() => print()} />}
    </div>
  );
}
