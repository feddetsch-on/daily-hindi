import type { ComponentChildren } from 'preact';
import { useApp } from '../state';
import { NO_VOICE_HINT, speak, useTts } from '../lib/tts';
import { IconBack, IconHome, IconSettings, IconSpeaker } from './icons';

export function navigate(hash: string): void {
  location.hash = hash;
}

export function AppBar({ title, sub, back = '#/' }: { title: string; sub?: string; back?: string }) {
  return (
    <header class="appbar">
      <a class="iconbtn" href={back} aria-label="Zurück">
        <span class="ic"><IconBack /></span>
      </a>
      <div>
        <h2>{title}</h2>
        {sub && <small>{sub}</small>}
      </div>
    </header>
  );
}

export function BottomNav({ active }: { active: 'home' | 'settings' }) {
  return (
    <nav class="bnav" aria-label="Hauptnavigation">
      <a class={active === 'home' ? 'on' : ''} href="#/" aria-current={active === 'home' ? 'page' : undefined}>
        <span class="ic"><IconHome /></span>
        <b>Heute</b>
      </a>
      <a
        class={active === 'settings' ? 'on' : ''}
        href="#/einstellungen"
        aria-current={active === 'settings' ? 'page' : undefined}
      >
        <span class="ic"><IconSettings /></span>
        <b>Einstellungen</b>
      </a>
    </nav>
  );
}

export function Seg<T extends string>({
  value,
  options,
  onChange,
  label,
  cls = '',
}: {
  value: T;
  options: { value: T; label: ComponentChildren }[];
  onChange: (v: T) => void;
  label: string;
  cls?: string;
}) {
  return (
    <div class={`seg ${cls}`} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          type="button"
          role="radio"
          aria-checked={o.value === value}
          class={o.value === value ? 'on' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Anhören-Knopf: ohne hi-IN-Stimme ausgegraut, mit Hinweis. */
export function ListenButton({ text, label = 'Anhören', showHint = true }: { text: string; label?: string; showHint?: boolean }) {
  const tts = useTts();
  const { settings } = useApp();
  const available = !!tts.voice;
  return (
    <div class="listen">
      <button
        type="button"
        class="mini"
        disabled={!available}
        aria-disabled={!available}
        onClick={() => speak(text, tts.voice, settings.ttsRate)}
        title={available ? 'Auf Hindi vorlesen' : NO_VOICE_HINT}
      >
        <span class="ic sm"><IconSpeaker /></span>
        {label}
      </button>
      {!available && tts.ready && showHint && (
        <small class="muted hint">Keine Hindi-Stimme auf diesem Gerät. Details in den Einstellungen.</small>
      )}
    </div>
  );
}

export function Hi({ children, cls = '' }: { children: ComponentChildren; cls?: string }) {
  return (
    <span class={`hi ${cls}`} lang="hi">
      {children}
    </span>
  );
}
