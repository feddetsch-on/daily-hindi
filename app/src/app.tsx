import { useEffect, useState } from 'preact/hooks';
import { CharHome } from './screens/CharHome';
import { CharSession } from './screens/CharSession';
import { Home } from './screens/Home';
import { ReadHome, ReadSession, ReadText } from './screens/Read';
import { KnownList } from './screens/KnownList';
import { Settings } from './screens/Settings';
import { VocabHome } from './screens/VocabHome';
import { VocabSession } from './screens/VocabSession';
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
      return <VocabHome />;
    case '/vokabeln/ueben':
      return <VocabSession key={location.hash} />;
    case '/buchstaben':
      return <CharHome />;
    case '/buchstaben/ueben':
      return <CharSession key={location.hash} />;
    case '/lesen':
      return <ReadHome />;
    case '/lesen/ueben':
      return <ReadSession key={location.hash} />;
    case '/lesen/text':
      return <ReadText key={location.hash} />;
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
