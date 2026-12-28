import { useEffect, useMemo, useState } from 'react';
import { StoreProvider, useStore } from './state/store';
import { applySettings, loadSettings, saveSettings, type Settings } from './state/theme';
import { formatRoute, guardRoute, navigate, useRoute, type Route } from './state/router';
import { isPlayable } from './rules/validation';
import { Home } from './components/home/Home';
import { Archive } from './components/archive/Archive';
import { SettingsPage } from './components/settings/SettingsPage';
import { Recovery } from './components/settings/Recovery';
import { Builder } from './components/builder/Builder';
import { Sheet } from './components/sheet/Sheet';
import { PrintSheet } from './components/sheet/PrintSheet';
import { Toasts } from './components/ui';
import { Icon, Logo } from './components/art/Icon';
import { DATA_VERSION } from './data';

const playable = (c: Parameters<typeof isPlayable>[0]) => isPlayable(c).ok;

function TopBar({ route }: { route: Route }) {
  const { saved, load } = useStore();
  const cur = (n: Route['name'][]) => (n.includes(route.name) ? 'page' : undefined);
  const blocked = load.status === 'corrupt';
  return (
    <header className={`topbar no-print su-${route.name}`}>
      <a className="brand" href={formatRoute({ name: 'home' })} aria-label="Archivio delle Maschere, vai alla home">
        <Logo size={34} />
        <span className="brand-name">Archivio delle Maschere</span>
      </a>
      <nav className="topnav" aria-label="Navigazione principale">
        <a href="#/" aria-current={cur(['home'])}><Icon name="panoramica" size={18} /><span>Home</span></a>
        <a href="#/archivio" aria-current={cur(['archive', 'builder', 'sheet'])}><Icon name="archivio" size={18} /><span>Personaggi</span></a>
        <a href="#/impostazioni" aria-current={cur(['settings'])}><Icon name="regola" size={18} /><span>Impostazioni</span></a>
      </nav>
      <span className="spacer" />
      <span className={`save-dot ${blocked ? 'off' : saved ? '' : 'pending'}`} title="I dati restano solo su questo dispositivo">
        <span>{blocked ? 'Salvataggio sospeso' : saved ? 'Salvato' : 'Salvataggio…'}</span>
      </span>
    </header>
  );
}

function Shell() {
  const { lib, active, setActive, load } = useStore();
  const raw = useRoute();
  const [settings, setSettings] = useState<Settings>(() => loadSettings());
  useEffect(() => { applySettings(settings); saveSettings(settings); }, [settings]);

  // Protezione dei percorsi: personaggio inesistente → archivio; scheda incompleta → Builder.
  const route = useMemo(() => guardRoute(raw, lib.characters, playable), [raw, lib.characters]);
  useEffect(() => { if (formatRoute(route) !== formatRoute(raw)) navigate(route, { replace: true }); }, [route, raw]);
  const routeId = route.name === 'builder' || route.name === 'sheet' ? route.id : null;
  useEffect(() => { if (routeId && routeId !== lib.activeId) setActive(routeId); }, [routeId, lib.activeId, setActive]);
  useEffect(() => { window.scrollTo(0, 0); }, [route.name, routeId]);
  useEffect(() => {
    const names: Record<Route['name'], string> = { home: 'Home', archive: 'Personaggi', settings: 'Impostazioni', builder: 'Creazione', sheet: 'Scheda' };
    document.title = `${active && routeId ? `${active.name}, ` : ''}${names[route.name]} | Archivio delle Maschere`;
  }, [route.name, routeId, active]);

  // il personaggio dell'indirizzo, solo quando è anche quello attivo (evita di mostrare per un istante il precedente)
  const c = routeId && lib.activeId === routeId ? lib.characters.find((x) => x.id === routeId) ?? null : null;
  return (
    <div className={`app vista-${load.status === 'corrupt' ? 'recupero' : route.name}`}>
      <a className="skip-link" href="#contenuto">Vai al contenuto</a>
      <TopBar route={route} />
      <div id="contenuto" className="no-print" style={{ flex: 1 }}>
        {load.status === 'corrupt' ? <Recovery /> : (
          <>
            {route.name === 'home' && <Home />}
            {route.name === 'archive' && <Archive />}
            {route.name === 'settings' && <SettingsPage settings={settings} onChange={setSettings} />}
            {route.name === 'builder' && c && <Builder key={c.id} step={route.step} />}
            {route.name === 'sheet' && c && <Sheet key={c.id} section={route.section} />}
          </>
        )}
      </div>
      {(route.name !== 'sheet') && (
        <footer className="footer no-print">
          <p>Quest'opera include materiale tratto dal System Reference Document 5.2.1 (“SRD 5.2.1”) di Wizards of the Coast LLC, disponibile all'indirizzo <a href="https://www.dndbeyond.com/srd" target="_blank" rel="noreferrer">dndbeyond.com/srd</a>. L'SRD 5.2.1 è concesso in licenza ai sensi della <a href="https://creativecommons.org/licenses/by/4.0/legalcode" target="_blank" rel="noreferrer">Creative Commons Attribuzione 4.0 Internazionale</a>.</p>
          <p>Archivio delle Maschere. I dati restano su questo dispositivo. Dati regole v{DATA_VERSION}.</p>
        </footer>
      )}
      {c && route.name === 'sheet' && <PrintSheet c={c} />}
      <Toasts />
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}
