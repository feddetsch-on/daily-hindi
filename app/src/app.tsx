import { useEffect, useState } from 'preact/hooks';
import { Home } from './screens/Home';
import { KnownList } from './screens/KnownList';
import { LessonScreen } from './screens/LessonScreen';
import { ModuleHome } from './screens/ModuleHome';
import { Session } from './screens/Session';
import { Settings } from './screens/Settings';
import { AppProvider, useApp } from './state';

function useHashRoute(): string {
  // ganzer Hash als Zustand, damit auch reine Query-Wechsel (…?id=…) neu rendern
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => {
      setHash(location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    // Wechsel zwischen erstem Render und Registrierung nicht verlieren
    setHash(location.hash);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return hash.replace(/^#/, '').split('?')[0] || '/';
}

export interface UpdateApi {
  needRefresh: boolean;
  apply: () => void;
}

function Routes() {
  const route = useHashRoute();
  const { ready } = useApp();
  if (!ready) return <div class="screen splash"><span class="hi namaste" lang="hi">नमस्ते</span></div>;
  switch (route) {
    case '/vokabeln':
      return <ModuleHome module="vocab" />;
    case '/vokabeln/ueben':
      return <Session key={location.hash} module="vocab" />;
    case '/buchstaben':
      return <ModuleHome module="char" />;
    case '/buchstaben/ueben':
      return <Session key={location.hash} module="char" />;
    case '/lesen':
      return <ModuleHome module="read" />;
    case '/lesen/ueben':
    case '/lesen/text':
      return <Session key={location.hash} module="read" />;
    case '/hoeren':
      return <ModuleHome module="listen" />;
    case '/hoeren/ueben':
      return <Session key={location.hash} module="listen" />;
    case '/sprechen':
      return <ModuleHome module="speak" />;
    case '/sprechen/ueben':
      return <Session key={location.hash} module="speak" />;
    case '/lektion':
      return <LessonScreen key={location.hash} />;
    case '/kann-ich-schon':
      return <KnownList />;
    case '/einstellungen':
      return <Settings />;
    default:
      return <Home />;
  }
}

export function App({ update }: { update: UpdateApi }) {
  return (
    <AppProvider>
      {update.needRefresh && (
        <div class="update" role="status">
          <span>Neue Version verfügbar.</span>
          <button type="button" class="mini" onClick={update.apply}>Neu laden</button>
        </div>
      )}
      <Routes />
    </AppProvider>
  );
}
