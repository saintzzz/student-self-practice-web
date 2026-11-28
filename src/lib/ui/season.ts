/**
 * CR-148 P2-5: seasonal land art variants. A date-windowed suffix
 * (`tet`) prepends `land-{key}-{season}.webp` to the LandArt fallback
 * chain; outside any window the normal art renders. Windows use MM-DD
 * ranges that can wrap the year end.
 */

export interface SeasonDef {
  /** File suffix - `land-playground-tet.webp`. */
  key: string;
  /** Inclusive window, 'MM-DD'. `from <= to` normal; `from > to` wraps Dec->Jan. */
  from: string;
  to: string;
}

/* Tet drifts Jan 21-Feb 20 across years; the window covers the run-up
 * plus the festive month after - Vietnamese homes keep decorations up
 * for weeks. */
export const SEASONS: readonly SeasonDef[] = [
  { key: 'tet', from: '01-15', to: '03-10' },
];

const mmdd = (d: Date) =>
  `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Active season key for `now` (defaults to system date), or null. */
export function seasonKey(now: Date = new Date()): string | null {
  const d = mmdd(now);
  for (const s of SEASONS) {
    const hit = s.from <= s.to ? d >= s.from && d <= s.to : d >= s.from || d <= s.to;
    if (hit) return s.key;
  }
  return null;
}
