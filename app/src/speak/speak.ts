/**
 * Sprechen (eng geführt, Kap. 5e): deutscher Satz bzw. Situation → Hindi sprechen.
 * Aufgaben aus vorhandenen Daten: jeder Satz und jeder Zug der Lernrolle in Dialogen. Nichts wird erfunden.
 */
import type { ContentPackage, Translit } from '../content/schema';
import type { Word } from '../read/read';

export const SPEAK_MODULE = 'speak';
export const SPEAK_FACET = 'speak_prompt';
export type SpeakKind = 'sentence' | 'turn';
export const SPEAK_KIND_LABEL: Record<SpeakKind, string> = { sentence: 'Satz', turn: 'Dialogzeile' };
export const SPEAK_KIND_PLURAL: Record<SpeakKind, string> = { sentence: 'Sätze', turn: 'Dialogzeilen' };

export interface SpeakItem {
  kind: SpeakKind;
  /** Satz-ID bzw. `<Dialog-ID>~<Zug-ID>` */
  id: string;
  level: string;
  difficulty: number;
  /** deutsche Vorgabe */
  promptDe: string;
  /** Situation (Dialogebene; je Zug, falls in den Daten vorhanden) */
  situationDe?: string;
  dialogueTitleDe?: string;
  /** vorheriger Zug (Gesprächspartner) als Kontext */
  context?: { speaker: string; hi: string; de: string; translit: Translit };
  target: { hi: string; translit: Translit };
  /** weitere akzeptierte Hindi-Formulierungen (expectedVariants) */
  variants: string[];
  /** Wortliste der Quelle (für Wort-Tipp in der Lösung) */
  words: Word[];
}

const turnId = (dlg: string, turn: string) => `${dlg}~${turn}`;

export function speakItems(pkg: ContentPackage): SpeakItem[] {
  const out: SpeakItem[] = [];
  for (const s of pkg.sentences)
    out.push({
      kind: 'sentence',
      id: s.id,
      level: s.level,
      difficulty: s.difficulty,
      promptDe: s.de,
      target: { hi: s.hi, translit: s.translit },
      variants: [],
      words: s.words,
    });
  for (const d of pkg.dialogues)
    d.turns.forEach((t, i) => {
      if (t.speaker !== d.learnerRole) return;
      const prev = i > 0 ? d.turns[i - 1] : undefined;
      out.push({
        kind: 'turn',
        id: turnId(d.id, t.id),
        level: d.level,
        difficulty: d.difficulty,
        promptDe: t.de,
        situationDe: t.situationDe ?? d.situationDe,
        dialogueTitleDe: d.title.de,
        context: prev ? { speaker: prev.speaker, hi: prev.hi, de: prev.de, translit: prev.translit } : undefined,
        target: { hi: t.hi, translit: t.translit },
        variants: t.expectedVariants,
        words: d.words,
      });
    });
  const order: Record<SpeakKind, number> = { sentence: 0, turn: 1 };
  return out.sort((a, b) => a.difficulty - b.difficulty || order[a.kind] - order[b.kind] || a.id.localeCompare(b.id));
}
