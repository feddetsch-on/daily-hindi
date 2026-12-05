import { validatePackage, type ContentPackage, type FileType } from './schema';

let cache: Promise<ContentPackage> | null = null;

/** Lädt das Inhaltspaket (vom Service Worker gecacht) und validiert es zur Laufzeit mit Zod. */
export function loadContent(): Promise<ContentPackage> {
  if (!cache) {
    cache = (async () => {
      const base = `${import.meta.env.BASE_URL}content/`;
      const get = async (p: string) => {
        const r = await fetch(base + p);
        if (!r.ok) throw new Error(`${p}: HTTP ${r.status}`);
        return r.json();
      };
      const manifest = await get('manifest.json');
      const files: Partial<Record<FileType, unknown>> = {};
      for (const f of (manifest?.files ?? []) as { type: FileType; path: string }[]) files[f.type] = await get(f.path);
      const res = validatePackage({ manifest, files });
      if (!res.pkg) throw new Error(`Inhalte ungültig: ${res.errors.slice(0, 3).join('; ')}`);
      return res.pkg;
    })();
    cache.catch(() => (cache = null));
  }
  return cache;
}

/** Vokabeln, die ins SRS dürfen (keine Eigennamen). */
export const isLearnable = (v: { tags: string[] }) => !v.tags.includes('eigenname');
