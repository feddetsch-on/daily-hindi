import type { Lesson } from './lessons';
import type { ModuleId } from './types';

export const MODULE_HOME: Record<ModuleId, string> = { vocab: '#/vokabeln', read: '#/lesen', char: '#/buchstaben', listen: '#/hoeren', speak: '#/sprechen' };
export const MODULE_PRACTICE: Record<ModuleId, string> = {
  vocab: '#/vokabeln/ueben',
  read: '#/lesen/ueben',
  char: '#/buchstaben/ueben',
  listen: '#/hoeren/ueben',
  speak: '#/sprechen/ueben',
};

export const lessonHref = (l: Lesson) => `#/lektion?id=${encodeURIComponent(l.id)}`;
export const lessonStart = (l: Lesson) => `${MODULE_PRACTICE[l.module]}?modus=lektion&lektion=${encodeURIComponent(l.id)}`;
export const lessonTest = (l: Lesson) => `${MODULE_PRACTICE[l.module]}?modus=test&lektion=${encodeURIComponent(l.id)}`;
export const refreshHref = (m: ModuleId) => `${MODULE_PRACTICE[m]}?modus=auffrischen`;
export const freeHref = (m: ModuleId, extra = '') => `${MODULE_PRACTICE[m]}?modus=frei${extra}`;
