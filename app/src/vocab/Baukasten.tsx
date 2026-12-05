import { useState } from 'preact/hooks';
import { IconBackspace } from '../ui/icons';

const VOWELS = 'अ आ इ ई उ ऊ ऋ ए ऐ ओ औ'.split(' ');
const CONSONANTS = 'क ख ग घ ङ च छ ज झ ञ ट ठ ड ढ ण त थ द ध न प फ ब भ म य र ल व श ष स ह'.split(' ');
const MATRAS = 'ा ि ी ु ू ृ े ै ो ौ'.split(' ');
const MARKS = [
  { ch: 'ं', label: 'Anusvara' },
  { ch: 'ँ', label: 'Chandrabindu' },
  { ch: 'ः', label: 'Visarga' },
  { ch: '्', label: 'Virama' },
  { ch: '़', label: 'Nukta' },
];

type Tab = 'cons' | 'vow';

/**
 * Zeichen-Baukasten (Kap. 5b): Devanagari ohne Systemtastatur eingeben.
 * Enthält Vokale, Konsonanten, Matras und die nötigen Zeichen (Anusvara, Chandrabindu,
 * Virama, Nukta), damit z. B. पानी, हूँ oder फ़ोन eingebbar sind.
 */
export function Baukasten({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [tab, setTab] = useState<Tab>('cons');
  const add = (ch: string) => onChange((value + ch).normalize('NFC'));
  const del = () => onChange([...value.normalize('NFD')].slice(0, -1).join('').normalize('NFC'));
  const Key = ({ ch, label, matra }: { ch: string; label?: string; matra?: boolean }) => (
    <button type="button" class={`key hi${matra ? ' matra' : ''}`} lang="hi" aria-label={label ?? ch} onClick={() => add(ch)}>
      {matra ? `◌${ch}` : ch}
    </button>
  );
  return (
    <div class="baukasten" aria-label="Zeichen-Baukasten">
      <div class="seg kb-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'cons'} class={tab === 'cons' ? 'on' : ''} onClick={() => setTab('cons')}>
          Konsonanten
        </button>
        <button type="button" role="tab" aria-selected={tab === 'vow'} class={tab === 'vow' ? 'on' : ''} onClick={() => setTab('vow')}>
          Vokale &amp; Matras
        </button>
      </div>
      {tab === 'cons' ? (
        <div class="keys">
          {CONSONANTS.map((c) => <Key ch={c} />)}
          {MATRAS.slice(0, 2).map((m) => <Key ch={m} matra label={`Matra ${m}`} />)}
        </div>
      ) : (
        <div class="keys">
          {VOWELS.map((c) => <Key ch={c} />)}
          {MATRAS.map((m) => <Key ch={m} matra label={`Matra ${m}`} />)}
          {MARKS.map((m) => <Key ch={m.ch} matra label={m.label} />)}
        </div>
      )}
      <div class="kb-actions">
        <button type="button" class="key wide" onClick={() => add(' ')}>Leerzeichen</button>
        <button type="button" class="key" aria-label="Löschen" onClick={del}>
          <span class="ic"><IconBackspace /></span>
        </button>
      </div>
    </div>
  );
}
