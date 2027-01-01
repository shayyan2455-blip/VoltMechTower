import { useRef, useState } from 'react';
import { supabase } from './supabase.js';

const num = (v) => +v.toFixed(2);
const toDataUrl = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export default function Results({ result: r, unit: chosen, onUnit, chartUrl }) {
  const [chart, setChart] = useState('');
  const [error, setError] = useState('');
  const svgRef = useRef('');
  const printOnLoad = useRef(false);
  const f = chosen === 'F';
  const unit = f ? '°F' : '°C';
  const temp = (c) => `${f ? num(c * 9 / 5 + 32) : c} ${unit}`;
  const gap = (c) => `${f ? num(c * 9 / 5) : c} ${unit}`;

  async function loadChart() {
    if (svgRef.current) return svgRef.current;
    let data;
    if (chartUrl) {
      const res = await fetch(chartUrl);
      if (!res.ok) throw new Error('Could not load the chart.');
      data = await res.text();
    } else {
      const { data: out, error: rpcError } = await supabase.rpc('chart', { reading: r.id });
      if (rpcError) throw rpcError;
      data = out;
    }
    svgRef.current = data;
    setChart(toDataUrl(data));
    return data;
  }

  async function printChart() {
    setError('');
    if (chart) return window.print();
    printOnLoad.current = true;
    try {
      await loadChart();
    } catch (e) {
      printOnLoad.current = false;
      setError(e.message || 'Could not load the chart.');
    }
  }

  async function downloadChart() {
    setError('');
    try {
      const data = await loadChart();
      const url = URL.createObjectURL(new Blob([data], { type: 'image/svg+xml' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `VoltMech-selection-chart-${r.id ?? 'chart'}.svg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(e.message || 'Could not download the chart.');
    }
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
      <div className="result-actions">
        <button className="link" onClick={printChart}>Print Chart</button>
        <button className="link" onClick={downloadChart}>Download Chart</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {chart && <img className="chart" src={chart} alt="Selection chart" onLoad={() => {
        if (printOnLoad.current) {
          printOnLoad.current = false;
          window.print();
        }
      }} />}
    </div>
  );
}
