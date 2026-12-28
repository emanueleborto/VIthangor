import { useEffect, useState } from 'react';
import { StoreProvider, useStore } from './state/store';
import { applySettings, loadSettings, saveSettings, type Settings } from './state/theme';
import { formatRoute, useRoute, type Route } from './state/router';
import { SettingsPage } from './components/settings/SettingsPage';
import { Recovery } from './components/settings/Recovery';
import { Sheet } from './components/sheet/Sheet';
import { PrintSheet } from './components/sheet/PrintSheet';
import { Toasts } from './components/ui';
import { Icon, Logo } from './components/art/Icon';
import { SceneContext, useSettingArt, SceneSwitch } from './components/Woodcut';
import { DATA_VERSION } from './data';

const destinations=[
  ['panoramica','Gioco','panoramica'], ['magia','Grimorio','magia'],
  ['inventario','Inventario','equipaggiamento'], ['storia','Diario','storia'],
] as const;
function TopBar({ route }: { route: Route }) {
  const { saved, load } = useStore();
  const cur = (n: Route['name'][]) => (n.includes(route.name) ? 'page' : undefined);
  const blocked = load.status === 'corrupt';
  return (
    <header className={`topbar no-print su-${route.name}`}>
      <a className="brand" href={formatRoute({ name: 'home' })} aria-label="Vithangor, vai alla scheda">
        <Logo size={34} />
        <span className="brand-name">Vithangor</span>
      </a>
      <nav className="topnav" aria-label="Navigazione principale">
        {destinations.map(([section,label,icon])=><a key={section} href={formatRoute({name:'sheet',id:'vithangor',section})}
          aria-current={route.name==='sheet' && (route.section===section || (section==='panoramica' && !destinations.some(([id])=>route.section===id)))?'page':undefined}>
          <Icon name={icon} size={19}/><span>{label}</span></a>)}
        <a href="#/impostazioni" aria-current={cur(['settings'])}><Icon name="regola" size={18} /><span>Impostazioni</span></a>
      </nav>
      <span className="spacer" /><SceneSwitch />
      <span className={`save-dot ${blocked ? 'off' : saved ? '' : 'pending'}`} title="I dati restano solo su questo dispositivo">
        <span>{blocked ? 'Salvataggio sospeso' : saved ? 'Salvato' : 'Salvataggio…'}</span>
      </span>
    </header>
  );
}

function Shell() {
  const { active, load } = useStore();
  const art=useSettingArt();
  const raw = useRoute();
  const [settings, setSettings] = useState<Settings>(() => loadSettings());
  useEffect(() => { applySettings(settings); saveSettings(settings); }, [settings]);

  const route:Route = raw.name==='settings' ? raw : {name:'sheet',id:'vithangor',section:raw.name==='sheet'?raw.section:'panoramica'};
  const c=active;
  useEffect(()=>{window.scrollTo(0,0); document.title=route.name==='settings'?'Vithangor · Impostazioni':'Vithangor · Scheda';},[route.name]);
  return (
    <SceneContext.Provider value={art}><div className={`app vista-${load.status === 'corrupt' ? 'recupero' : route.name}`}>
      <a className="skip-link" href="#contenuto">Vai al contenuto</a>
      <TopBar route={route} />
      <div id="contenuto" className="no-print" style={{ flex: 1 }}>
        {load.status === 'corrupt' ? <Recovery /> : (
          <>
            {route.name === 'settings' && <SettingsPage settings={settings} onChange={setSettings} />}
            {route.name === 'sheet' && c && <Sheet key={c.id} section={route.section} />}
          </>
        )}
      </div>
      {(route.name !== 'sheet') && (
        <footer className="footer no-print">
          <p>Quest'opera include materiale tratto dal System Reference Document 5.2.1 (“SRD 5.2.1”) di Wizards of the Coast LLC, disponibile all'indirizzo <a href="https://www.dndbeyond.com/srd" target="_blank" rel="noreferrer">dndbeyond.com/srd</a>. L'SRD 5.2.1 è concesso in licenza ai sensi della <a href="https://creativecommons.org/licenses/by/4.0/legalcode" target="_blank" rel="noreferrer">Creative Commons Attribuzione 4.0 Internazionale</a>.</p>
          <p>Vithangor. I dati restano su questo dispositivo. Dati regole v{DATA_VERSION}.</p>
        </footer>
      )}
      {c && route.name === 'sheet' && <PrintSheet c={c} />}
      <Toasts />
    </div></SceneContext.Provider>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}
