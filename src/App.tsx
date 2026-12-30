import { useEffect, useState } from 'react';
import { StoreProvider, useStore } from './state/store';
import { applySettings, loadSettings, saveSettings, type Settings } from './state/theme';
import { formatRoute, useRoute, type Route } from './state/router';
import { SettingsPage } from './components/settings/SettingsPage';
import { Recovery } from './components/settings/Recovery';
import { Home } from './components/home/Home';
import { Sheet } from './components/sheet/Sheet';
import { PrintSheet } from './components/sheet/PrintSheet';
import { Toasts } from './components/ui';
import { Icon, Logo } from './components/art/Icon';
import { DATA_VERSION } from './data';

const DESTINATIONS = [
  ['panoramica', 'Gioco', 'combattimento'], ['magia', 'Grimorio', 'magia'],
  ['inventario', 'Inventario', 'equipaggiamento'], ['storia', 'Background', 'storia'],
] as const;

function TopBar({ route }: { route: Route }) {
  const { saved, load } = useStore();
  const blocked = load.status === 'corrupt';
  const section = route.name === 'sheet' ? route.section : null;
  // Le sezioni aperte dai pannelli di Gioco (caratteristiche, risorse…) restano sotto Gioco.
  const current = section && (DESTINATIONS.find(([id]) => id === section)?.[0] ?? 'panoramica');
  return (
    <header className={`topbar no-print su-${route.name}`}>
      <a className="brand" href="#/" aria-label="Vithangor, pagina iniziale" aria-current={route.name === 'home' ? 'page' : undefined}>
        <Logo size={30} /><span>Vithangor</span>
      </a>
      <nav className="topnav" aria-label="Sezioni della scheda">
        {DESTINATIONS.map(([id, label, icon]) => (
          <a key={id} href={formatRoute({ name: 'sheet', id: 'vithangor', section: id })} aria-current={current === id ? 'page' : undefined}>
            <Icon name={icon} size={20} /><span>{label}</span>
          </a>
        ))}
      </nav>
      {route.name !== 'home' && (
        <span className={`save-dot ${blocked ? 'off' : saved ? '' : 'pending'}`} title="I dati restano solo su questo dispositivo">
          {blocked ? 'Salvataggio sospeso' : saved ? 'Salvato' : 'Salvataggio…'}
        </span>
      )}
      <a className="gear" href="#/impostazioni" aria-label="Impostazioni" title="Impostazioni" aria-current={route.name === 'settings' ? 'page' : undefined}><Icon name="regola" size={20} /></a>
    </header>
  );
}

const TITLES: Partial<Record<string, string>> = { magia: 'Grimorio', inventario: 'Inventario', storia: 'Background' };

function Shell() {
  const { active: c, load } = useStore();
  const raw = useRoute();
  const [settings, setSettings] = useState<Settings>(() => loadSettings());
  useEffect(() => { applySettings(settings); saveSettings(settings); }, [settings]);

  // C'è un solo personaggio: i vecchi indirizzi di archivio e creazione portano alla pagina iniziale.
  const route: Route = raw.name === 'sheet' ? { ...raw, id: 'vithangor' } : raw.name === 'settings' ? raw : { name: 'home' };
  const section = route.name === 'sheet' ? route.section : '';
  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = route.name === 'home' ? 'Vithangor Moskar' : `${route.name === 'settings' ? 'Impostazioni' : TITLES[section] ?? 'Gioco'} · Vithangor`;
  }, [route.name, section]);

  const corrupt = load.status === 'corrupt';
  return (
    <div className={`app vista-${corrupt ? 'recupero' : route.name}`}>
      <a className="skip-link" href="#contenuto" onClick={(e) => { e.preventDefault(); document.getElementById('contenuto')?.focus(); }}>Vai al contenuto</a>
      <TopBar route={route} />
      <div id="contenuto" className="no-print" tabIndex={-1}>
        {corrupt ? <Recovery /> : (
          <>
            {route.name === 'home' && c && <Home c={c} />}
            {route.name === 'settings' && <SettingsPage settings={settings} onChange={setSettings} />}
            {route.name === 'sheet' && c && <Sheet section={route.section} />}
          </>
        )}
      </div>
      {route.name !== 'sheet' && (
        <footer className="footer no-print">
          <p>Quest'opera include materiale tratto dal System Reference Document 5.2.1 (“SRD 5.2.1”) di Wizards of the Coast LLC, disponibile all'indirizzo <a href="https://www.dndbeyond.com/srd" target="_blank" rel="noreferrer">dndbeyond.com/srd</a>. L'SRD 5.2.1 è concesso in licenza ai sensi della <a href="https://creativecommons.org/licenses/by/4.0/legalcode" target="_blank" rel="noreferrer">Creative Commons Attribuzione 4.0 Internazionale</a>.</p>
          <p>I dati della scheda restano su questo dispositivo. Dati regole v{DATA_VERSION}.</p>
        </footer>
      )}
      {c && route.name === 'sheet' && <PrintSheet c={c} />}
      <Toasts />
    </div>
  );
}

export default function App() {
  return <StoreProvider><Shell /></StoreProvider>;
}
