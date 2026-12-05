import { useState } from 'preact/hooks';
import { useApp } from '../state';
import { Seg } from './common';

export function filterLabel(level: string, maxDifficulty: number): string {
  return maxDifficulty === 1 ? `${level} · Stufe 1` : `${level} · Stufe 1–${maxDifficulty}`;
}

/** Schwierigkeitsfilter: Obergrenze aus Stufe + Schwierigkeit (Kap. 4, weiches Gating). */
export function FilterChip() {
  const { settings, updateSettings } = useApp();
  const [open, setOpen] = useState(false);
  return (
    <>
      <div class="filter">
        <span class="muted">Schwierigkeit</span>
        <button type="button" class="chip sel" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          {filterLabel(settings.maxLevel, settings.maxDifficulty)} ▾
        </button>
      </div>
      {open && (
        <div class="overlay" onClick={() => setOpen(false)}>
          <div class="sheet" role="dialog" aria-label="Schwierigkeit wählen" onClick={(e) => e.stopPropagation()}>
            <div class="grab" />
            <h3>Schwierigkeit</h3>
            <small class="muted">
              Neue Inhalte kommen nur bis zu dieser Obergrenze. Bereits fällige Wiederholungen bleiben fällig.
            </small>
            <span class="set-label">Stufe</span>
            <Seg
              label="Stufe"
              value={settings.maxLevel}
              options={[
                { value: 'A1', label: 'A1' },
                { value: 'A2', label: 'A2' },
                { value: 'B1', label: 'B1' },
              ]}
              onChange={(v) => updateSettings({ maxLevel: v })}
            />
            <span class="set-label">Schwierigkeit bis</span>
            <Seg
              label="Schwierigkeit bis"
              value={String(settings.maxDifficulty) as '1' | '2' | '3' | '4' | '5'}
              options={(['1', '2', '3', '4', '5'] as const).map((v) => ({ value: v, label: v }))}
              onChange={(v) => updateSettings({ maxDifficulty: Number(v) })}
            />
            {settings.maxLevel !== 'A1' && (
              <small class="muted">Hinweis: Das erste Inhaltspaket enthält bisher nur A1.</small>
            )}
            <button type="button" class="btn primary" onClick={() => setOpen(false)}>
              Fertig
            </button>
          </div>
        </div>
      )}
    </>
  );
}
