import { useEffect, useState } from 'react';
import Login from './Login.jsx';
import Dashboard from './Dashboard.jsx';
import { supabase } from './supabase.js';
import Logo from './Logo.jsx';

const steps = [
  ['Enter your readings', 'Water flow rate, inlet temperature, outlet temperature and wet-bulb temperature.'],
  ['Get the capacity', 'The required cooling capacity in refrigeration tons, with the heat load in kW.'],
  ['Choose a model', 'Compare suggested tower sizes and cell counts that cover the load.'],
];
const units = [['Flow', 'm³/hr, LPM, US GPM, Imperial GPM'], ['Temperature', '°C or °F']];

function tilt(e) {
  if (e.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 24}deg`);
  e.currentTarget.style.setProperty('--rx', `${(0.5 - (e.clientY - r.top) / r.height) * 24}deg`);
}
const reset = (e) => e.currentTarget.removeAttribute('style');

export default function App() {
  const [theme, setTheme] = useState(() => { try { return localStorage.theme || 'light'; } catch { return 'light'; } });
  const [user, setUser] = useState(null);
  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setUser(s?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const favicon = document.querySelector('link[rel="icon"]');
    if (favicon) favicon.href = theme === 'dark' ? '/favicon-dark.svg' : '/favicon.svg';
    try { localStorage.theme = theme; } catch {}
  }, [theme]);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const sections = document.querySelectorAll('main > section:not(.hero)');
    const update = () => {
      document.documentElement.style.setProperty('--s', Math.min(scrollY / innerHeight, 1));
      sections.forEach((el) => {
        const p = (innerHeight - el.getBoundingClientRect().top) / (innerHeight * 0.35);
        el.style.setProperty('--p', Math.max(0, Math.min(p, 1)));
      });
    };
    update();
    addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    return () => { removeEventListener('scroll', update); removeEventListener('resize', update); };
  }, [user]);

  return (
    <>
      <header className={user ? 'app' : ''}>
        <a className="brand" href="#top"><Logo /><span>VoltMech <em>Engineering</em></span></a>
        {user && <a className="profile" href="#account" aria-label="Your account"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg></a>}
        {user && <button className="out" onClick={() => supabase.auth.signOut()}>Log out</button>}
        <button className="toggle" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
          aria-label={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            {theme === 'light'
              ? <path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z" />
              : <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19" /></>}
          </svg>
        </button>
      </header>
      <main id="top">
        {user ? <Dashboard key={user.id} user={user} /> : <>
        <section className="hero">
          <div>
            <div className="stage" onPointerMove={tilt} onPointerLeave={reset}>
              <div className="solid" role="img" aria-label="VoltMech logo"><i /><i /><Logo depth={10} /></div>
            </div>
            <h1>Size the right cooling tower</h1>
            <p>Four readings in. Capacity and model options out.</p>
          </div>
          <Login />
        </section>

        <section>
          <h2>How it works</h2>
          <ol className="steps">{steps.map(([t, d]) => <li key={t}><h3>{t}</h3><p>{d}</p></li>)}</ol>
        </section>

        <section className="band">
          <h2>Work in your own units</h2>
          <dl>{units.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
        </section>
        </>}
      </main>
      <footer>© {new Date().getFullYear()} VoltMech Engineering</footer>
    </>
  );
}
