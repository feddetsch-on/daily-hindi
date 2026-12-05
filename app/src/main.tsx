import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/inter/latin-800.css';
import '@fontsource/inter/latin-ext-400.css';
import '@fontsource/inter/latin-ext-600.css';
import '@fontsource/inter/latin-ext-700.css';
import '@fontsource/noto-sans-devanagari/devanagari-400.css';
import '@fontsource/noto-sans-devanagari/devanagari-500.css';
import '@fontsource/noto-sans-devanagari/devanagari-600.css';
import '@fontsource/noto-sans-devanagari/devanagari-700.css';
import './styles/tokens.css';
import './styles/app.css';
import { App } from './app';
import { getMeta, setMeta } from './db/db';

let applyUpdate: (() => void) | null = null;
let notify: ((v: boolean) => void) | null = null;
let pendingRefresh = false;

const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    pendingRefresh = true;
    notify?.(true);
  },
});
applyUpdate = () => updateSW(true);

function Root() {
  const [needRefresh, setNeedRefresh] = useState(pendingRefresh);
  useEffect(() => {
    notify = setNeedRefresh;
    return () => {
      notify = null;
    };
  }, []);
  return <App update={{ needRefresh, apply: () => applyUpdate?.() }} />;
}

getMeta<number | null>('firstUseAt', null)
  .then((v) => (v ? undefined : setMeta('firstUseAt', Date.now())))
  .catch(() => undefined);

render(<Root />, document.getElementById('app')!);
