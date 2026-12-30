import { useEffect, useMemo } from 'react';
import { StoreProvider, useStore } from './state/store';
import { SettingsProvider } from './state/settings';
import { FULL_NAME } from './state/name';
import { SECTIONS, to, useRoute, type Route } from './state/router';
import { derive } from './rules/engine';
import { DATA_VERSION } from './data';
import { Recovery } from './components/settings/Recovery';
import { SettingsPage } from './components/settings/SettingsPage';
import { PrintSheet } from './components/sheet/PrintSheet';
import { ActionsProvider, QuickBar } from './components/Actions';
import { Toasts } from './components/ui';
import { Icon, Logo } from './components/art/Icon';
import { CombatFeedback } from './effetti/CombatFeedback';
import { InkTransition } from './effetti/InkTransition';
import { Home } from './components/pagine/Home';
import { Personaggio } from './components/pagine/Personaggio';
import { Gioco } from './components/pagine/Gioco';
import { Grimorio } from './components/pagine/Grimorio';
import { Inventario } from './components/pagine/Inventario';
import { Diario } from './components/pagine/Diario';


function TopBar({ route }: { route: Route }) {
  const { saved, load } = useStore();
  const blocked = load.status === 'corrupt';
  const section = route.name === 'sheet' ? route.section : null;
  return (
    <>
      <header className={`topbar no-print su-${route.name}`}>
        <a className="brand" href="#/" aria-label="Vithangor, pagina iniziale" aria-current={route.name === 'home' ? 'page' : undefined}><Logo size={28} /><span>Vithangor</span></a>
        <nav className="topnav" aria-label="Sezioni">
          {SECTIONS.map((s, i) => <a key={s.id} href={to(s.id)} aria-current={section === s.id ? 'page' : undefined}><small aria-hidden="true">0{i + 1}</small>{s.label}</a>)}
        </nav>
        <span className={`save-dot ${blocked ? 'off' : saved ? '' : 'pending'}`} title="I dati restano solo su questo dispositivo">{blocked ? 'Salvataggio sospeso' : saved ? 'Salvato' : 'Salvataggio…'}</span>
        <a className="gear" href="#/impostazioni" aria-label="Impostazioni" title="Impostazioni" aria-current={route.name === 'settings' ? 'page' : undefined}><Icon name="regola" size={20} /></a>
      </header>
      <nav className="bottomnav no-print" aria-label="Sezioni, in basso">
        {SECTIONS.map((s) => <a key={s.id} href={to(s.id)} aria-current={section === s.id ? 'page' : undefined}><Icon name={s.icon} size={22} /><span>{s.label}</span></a>)}
      </nav>
    </>
  );
}

const PAGES = { personaggio: Personaggio, gioco: Gioco, grimorio: Grimorio, inventario: Inventario, diario: Diario };

function Shell() {
  const { active: c, load, update, setRollMode } = useStore();
  const route = useRoute();
  const d = useMemo(() => (c ? derive(c) : null), [c]);
  const section = route.name === 'sheet' ? route.section : '';
  const part = route.name === 'sheet' ? route.part : undefined;
  useEffect(() => {
    document.title = route.name === 'home' ? FULL_NAME : `${route.name === 'settings' ? 'Impostazioni' : SECTIONS.find((s) => s.id === section)?.label} · Vithangor`;
    setRollMode('normal');
  }, [route.name, section, setRollMode]);
  useEffect(() => {
    // Una parte interna porta al suo punto della pagina; una sezione comincia dall'alto.
    const el = part && document.getElementById(part);
    if (el) requestAnimationFrame(() => el.scrollIntoView({ block: 'start' }));
    else window.scrollTo(0, 0);
  }, [route.name, section, part]);

  const corrupt = load.status === 'corrupt';
  const Page = route.name === 'sheet' ? PAGES[route.section] : null;
  const bar = !corrupt && ['gioco', 'grimorio', 'inventario'].includes(section);
  const body = (
    <div className={`app vista-${corrupt ? 'recupero' : section || route.name} ${bar ? 'con-barra' : ''}`}>
      <a className="skip-link" href="#contenuto" onClick={(e) => { e.preventDefault(); document.getElementById('contenuto')?.focus(); }}>Vai al contenuto</a>
      <TopBar route={route} />
      {bar && c && d && <QuickBar c={c} d={d} />}
      <div id="contenuto" className="no-print" tabIndex={-1}>
        {corrupt ? <Recovery /> : (
          <>
            {route.name === 'home' && c && d && <Home c={c} d={d} />}
            {route.name === 'settings' && <SettingsPage />}
            {Page && c && d && <Page c={c} d={d} set={update} part={part} />}
          </>
        )}
      </div>
      {!bar && <footer className="footer no-print">
        <p>Quest'opera include materiale tratto dal System Reference Document 5.2.1 (“SRD 5.2.1”) di Wizards of the Coast LLC, disponibile all'indirizzo <a href="https://www.dndbeyond.com/srd" target="_blank" rel="noreferrer">dndbeyond.com/srd</a>. L'SRD 5.2.1 è concesso in licenza ai sensi della <a href="https://creativecommons.org/licenses/by/4.0/legalcode" target="_blank" rel="noreferrer">Creative Commons Attribuzione 4.0 Internazionale</a>.</p>
        <p>I dati della scheda restano su questo dispositivo. Dati regole v{DATA_VERSION}.</p>
      </footer>}
      {c && route.name === 'sheet' && <PrintSheet c={c} />}
      {c && <CombatFeedback c={c} />}
      <InkTransition k={`${route.name}/${section}`} />
      <Toasts />
    </div>
  );
  return c && d && !corrupt ? <ActionsProvider c={c} d={d} set={update}>{body}</ActionsProvider> : body;
}

export default function App() {
  return <SettingsProvider><StoreProvider><Shell /></StoreProvider></SettingsProvider>;
}
