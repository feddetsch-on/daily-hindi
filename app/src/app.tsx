import { useEffect, useState } from 'preact/hooks';
import { Home } from './screens/Home';
import { KnownList } from './screens/KnownList';
import { Settings } from './screens/Settings';
import { VocabHome } from './screens/VocabHome';
import { VocabSession } from './screens/VocabSession';
import { AppProvider, useApp } from './state';

function useHashRoute(): string {
  const get = () => (location.hash.replace(/^#/, '').split('?')[0] || '/');
  const [route, setRoute] = useState(get);
  useEffect(() => {
    const on = () => {
      setRoute(get());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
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
      return <VocabHome />;
    case '/vokabeln/ueben':
      return <VocabSession key={location.hash} />;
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
