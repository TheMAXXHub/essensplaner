import { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import { get, post } from './api';
import { Avatar } from './components/Avatar';
import { Tray } from './components/Tray';
import { StoreProvider, useStore } from './store';
import { resetDemo } from './demo/mockApi';
import { ProfileSelect } from './pages/ProfileSelect';
import { RecipesPage } from './pages/Recipes';
import { RecipeDetailPage } from './pages/RecipeDetail';
import { RecipeEditPage } from './pages/RecipeEdit';
import { PlannerPage } from './pages/Planner';
import { ShoppingPage } from './pages/Shopping';
import { SettingsPage } from './pages/Settings';
import { Icon, type IconName } from './components/Icon';

export function App() {
  const [access, setAccess] = useState<'checking' | 'ok' | 'needed'>('checking');
  useEffect(() => {
    get<{ ok: boolean; required: boolean }>('/access')
      .then((r) => setAccess(!r.required || r.ok ? 'ok' : 'needed'))
      .catch(() => setAccess('ok'));
  }, []);
  if (access === 'checking') return <div className="center muted">Lädt …</div>;
  if (access === 'needed') return <AccessGate onOk={() => setAccess('ok')} />;
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}

function AccessGate({ onOk }: { onOk(): void }) {
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  return (
    <div className="center">
      <form
        className="card narrow"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await post('/access', { code });
            onOk();
          } catch (e: any) {
            setErr(e.message);
          }
        }}
      >
        <h1 className="brand-title"><span className="brand-mark"><Icon name="logo" size={20} /></span>Essensplaner</h1>
        <p>Bitte den Zugangscode des Haushalts eingeben.</p>
        <input className="input" type="password" value={code} onChange={(e) => setCode(e.target.value)} autoFocus />
        {err && <p className="error">{err}</p>}
        <button className="btn primary block">Weiter</button>
      </form>
    </div>
  );
}

const NAV = [
  { to: '/rezepte', label: 'Rezepte', icon: 'book' as IconName },
  { to: '/plan', label: 'Wochenplan', icon: 'calendar' as IconName },
  { to: '/einkauf', label: 'Einkauf', icon: 'cart' as IconName },
  { to: '/einstellungen', label: 'Einstellungen', icon: 'settings' as IconName },
];

function Shell() {
  const { me, loaded, setMe } = useStore();
  const [params] = useSearchParams();
  // Kiosk-Modus für das Home-Assistant-Dashboard: ?kiosk=1 blendet Logo und Profilwechsel aus
  const kiosk = useKiosk(params.get('kiosk'));
  if (!loaded) return <div className="center muted">Lädt …</div>;
  if (!me) return <ProfileSelect />;
  return (
    <div className={`shell${kiosk ? ' kiosk' : ''}${me.role === 'child' ? ' kid' : ''}`}>
      <nav className="nav" aria-label="Hauptnavigation">
        <div className="brand"><span className="brand-mark"><Icon name="logo" size={20} /></span><span>Essensplaner<small>Familienküche</small></span></div>
        <Tray>
          {NAV.filter((n) => me.role === 'parent' || !['/einstellungen', '/einkauf'].includes(n.to)).map((n) => (
            <NavLink key={n.to} to={n.to} className="nav-link">
              <span className="nav-icon" aria-hidden><Icon name={n.icon} size={20} /></span>
              <span className="nav-label">{n.label}</span>
            </NavLink>
          ))}
        </Tray>
        <div className="nav-me">
          <Avatar user={me} size={40} onClick={() => setMe(null)} title={`${me.name} – Profil wechseln`} />
        </div>
      </nav>
      <main className="main">
        {import.meta.env.VITE_DEMO === '1' && <DemoBanner />}
        <Routes>
          <Route path="/" element={<Navigate to="/plan" replace />} />
          <Route path="/rezepte" element={<RecipesPage />} />
          <Route path="/rezepte/neu" element={<RecipeEditPage />} />
          <Route path="/rezepte/:id" element={<RecipeDetailPage />} />
          <Route path="/rezepte/:id/bearbeiten" element={<RecipeEditPage />} />
          <Route path="/plan" element={<PlannerPage />} />
          <Route path="/einkauf" element={<ShoppingPage />} />
          <Route path="/einstellungen" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/plan" replace />} />
        </Routes>
      </main>
    </div>
  );
}

/** Merkt sich den Kiosk-Modus für die Sitzung, damit er beim Navigieren erhalten bleibt */
function useKiosk(param: string | null): boolean {
  try {
    if (param === '1') sessionStorage.setItem('essensplaner.kiosk', '1');
    if (param === '0') sessionStorage.removeItem('essensplaner.kiosk');
    return sessionStorage.getItem('essensplaner.kiosk') === '1';
  } catch {
    return param === '1';
  }
}

function DemoBanner() {
  const [ask, setAsk] = useState(false);
  return (
    <div className="demo-banner" role="note">
      <span>
        <b>Demo</b> · Deine Änderungen bleiben nur in diesem Browser. Import per Link und Abgleich zwischen Geräten gehen hier nicht.
      </span>
      {ask ? (
        <span className="row">
          <button className="btn small danger" onClick={() => { resetDemo(); location.reload(); }}>Ja, zurücksetzen</button>
          <button className="btn small" onClick={() => setAsk(false)}>Abbrechen</button>
        </span>
      ) : (
        <button className="btn small" onClick={() => setAsk(true)}>Beispieldaten zurücksetzen</button>
      )}
    </div>
  );
}
