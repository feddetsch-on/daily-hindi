/**
 * Vite-Plugin: kopiert das Inhaltspaket aus ../daten zur Build-Zeit nach
 * dist/content/ und validiert es vorher mit dem Zod-Schema (src/content/schema.ts).
 * Fehler brechen den Build ab, Warnungen werden nur ausgegeben.
 * Im Dev-Server werden dieselben Dateien unter <base>content/ ausgeliefert.
 */
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { validatePackage, type FileType } from './src/content/schema.ts';

export function readContentDir(dir: string) {
  const manifestPath = resolve(dir, 'manifest.json');
  if (!existsSync(manifestPath)) throw new Error(`Inhaltspaket fehlt: ${manifestPath}`);
  const manifestText = readFileSync(manifestPath, 'utf8');
  const manifest = JSON.parse(manifestText);
  const texts: Record<string, string> = { 'manifest.json': manifestText };
  const files: Partial<Record<FileType, unknown>> = {};
  for (const f of (manifest.files ?? []) as { type: FileType; path: string }[]) {
    if (f.path.includes('..') || f.path.startsWith('/')) throw new Error(`Ungültiger Pfad im Manifest: ${f.path}`);
    const text = readFileSync(resolve(dir, f.path), 'utf8');
    texts[f.path] = text;
    files[f.type] = JSON.parse(text);
  }
  return { manifest, files, texts };
}

export function contentPlugin(dir: string): Plugin {
  let texts: Record<string, string> = {};
  let base = '/';
  const load = (log: (m: string) => void) => {
    const raw = readContentDir(dir);
    const res = validatePackage(raw);
    for (const w of res.warnings) log(`[inhalte] Warnung: ${w}`);
    if (res.errors.length) {
      throw new Error(`[inhalte] ${res.errors.length} Schemafehler:\n  ${res.errors.slice(0, 30).join('\n  ')}`);
    }
    const p = res.pkg!;
    log(
      `[inhalte] OK: schema ${p.manifest.schemaVersion}, content ${p.manifest.contentVersion} – ` +
        `${p.characters.length} Zeichen, ${p.vocab.length} Vokabeln, ${p.sentences.length} Sätze, ` +
        `${p.dialogues.length} Dialoge, ${p.stories.length} Geschichten`,
    );
    // Kompakt (ohne Einrückung) ausliefern
    texts = Object.fromEntries(Object.entries(raw.texts).map(([k, v]) => [k, JSON.stringify(JSON.parse(v))]));
  };
  return {
    name: 'daily-hindi-content',
    configResolved(c) {
      base = c.base;
    },
    buildStart() {
      load((m) => this.info(m));
      this.addWatchFile(resolve(dir, 'manifest.json'));
    },
    generateBundle() {
      for (const [name, source] of Object.entries(texts)) {
        this.emitFile({ type: 'asset', fileName: `content/${name}`, source });
      }
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const prefix = `${base}content/`;
        if (!req.url?.startsWith(prefix)) return next();
        try {
          load(() => undefined);
        } catch (e) {
          res.statusCode = 500;
          res.end(String(e));
          return;
        }
        const name = decodeURIComponent(req.url.slice(prefix.length).split('?')[0]);
        const body = texts[name];
        if (!body) return next();
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(body);
      });
    },
  };
}
