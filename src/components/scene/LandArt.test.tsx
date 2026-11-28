import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import LandArt from './LandArt';
import { seasonKey } from '../../lib/ui/season';

afterEach(() => {
  vi.useRealTimers();
});

describe('seasonKey (CR-148 P2-5)', () => {
  it('returns tet inside the lunar-new-year window, null outside', () => {
    expect(seasonKey(new Date('2026-02-17'))).toBe('tet');
    expect(seasonKey(new Date('2026-01-15'))).toBe('tet');
    expect(seasonKey(new Date('2026-03-10'))).toBe('tet');
    expect(seasonKey(new Date('2026-01-14'))).toBeNull();
    expect(seasonKey(new Date('2026-03-11'))).toBeNull();
    expect(seasonKey(new Date('2026-11-28'))).toBeNull();
  });
});

describe('LandArt', () => {
  it('renders the generated land art with the LandScene data contract', () => {
    render(<LandArt land="town" variant="strip" tone="day" />);
    const root = screen.getByTestId('land-scene');
    expect(root).toHaveAttribute('data-variant', 'strip');
    expect(root).toHaveAttribute('data-tone', 'day');
    expect(root).toHaveAttribute('data-land', 'town');
    const img = root.querySelector('img');
    /* CR-116: day tone prefers the -day art variant. */
    expect(img?.getAttribute('src')).toBe('/images/lands/land-town-day.webp');
  });

  it('falls back to the base art file when the -day variant is missing', () => {
    render(<LandArt land="town" variant="strip" tone="day" />);
    const img = screen.getByTestId('land-scene').querySelector('img');
    fireEvent.error(img!);
    const next = screen.getByTestId('land-scene').querySelector('img');
    expect(next?.getAttribute('src')).toBe('/images/lands/land-town.webp');
    expect(next).not.toBeNull();
  });

  it('keeps the tone + land on the hero variant and marks the art renderer', () => {
    render(<LandArt land="space" variant="hero" tone="night" />);
    const root = screen.getByTestId('land-scene');
    expect(root).toHaveAttribute('data-variant', 'hero');
    expect(root).toHaveAttribute('data-renderer', 'art');
    const img = root.querySelector('img');
    expect(img?.getAttribute('src')).toBe('/images/lands/land-space.webp');
    expect(img?.className).toContain('scene-layer');
  });

  it('falls back to the vector LandScene when both art files fail', () => {
    render(<LandArt land="jungle" variant="strip" tone="day" />);
    const img = screen.getByTestId('land-scene').querySelector('img');
    fireEvent.error(img!);
    // First error: -day variant missing -> base file takes over (still
    // an <img>, still art renderer).
    const base = screen.getByTestId('land-scene').querySelector('img');
    expect(base?.getAttribute('src')).toBe('/images/lands/land-jungle.webp');
    fireEvent.error(base!);
    // Second error: base missing too -> the SVG vector engine renders
    // instead of a broken img - the root keeps the same data contract.
    const root = screen.getByTestId('land-scene');
    expect(root).toHaveAttribute('data-land', 'jungle');
    expect(root.querySelector('svg')).toBeTruthy();
    expect(root.querySelector('img')).toBeNull();
  });

  it('keeps the in-flow hero band contract when the vector fallback renders (r152)', () => {
    render(<LandArt land="map" variant="hero" tone="day" />);
    const img = screen.getByTestId('land-scene').querySelector('img');
    fireEvent.error(img!);
    const base = screen.getByTestId('land-scene').querySelector('img');
    fireEvent.error(base!);
    /* Both art files failed -> vector LandScene renders. GradeSelect
       pulls -mt-[14vh] against the 58vh in-flow band, so the fallback
       must reserve the same space (not the fixed full-viewport root). */
    const root = screen.getByTestId('land-scene');
    expect(root.className).toContain('h-[58vh]');
    expect(root.className).toContain('relative');
    expect(root.className).not.toContain('fixed');
  });

  it('reserves the compact 36vh band for hero-compact day, art and fallback alike (CR-117)', () => {
    render(<LandArt land="map" variant="hero-compact" tone="day" />);
    let root = screen.getByTestId('land-scene');
    expect(root).toHaveAttribute('data-variant', 'hero-compact');
    expect(root.className).toContain('h-[36vh]');
    /* Same contract through the vector fallback: both webp files fail
       and the band still reserves its compact height for the login
       card's -mt-[22vh] pull. */
    fireEvent.error(root.querySelector('img')!);
    fireEvent.error(screen.getByTestId('land-scene').querySelector('img')!);
    root = screen.getByTestId('land-scene');
    expect(root.querySelector('svg')).toBeTruthy();
    expect(root.className).toContain('h-[36vh]');
    expect(root.className).not.toContain('fixed');
  });

  it('non-day tones keep requesting the base art file directly', () => {
    render(<LandArt land="jungle" variant="strip" tone="night" />);
    const img = screen.getByTestId('land-scene').querySelector('img');
    expect(img?.getAttribute('src')).toBe('/images/lands/land-jungle.webp');
  });

  /* CR-148 P2-5: inside the season window the -tet file leads the chain
     and falls through to -day/base like any other link. */
  it('prefers the seasonal variant inside the Tet window', () => {
    vi.setSystemTime(new Date('2026-02-17'));
    render(<LandArt land="town" variant="strip" tone="day" />);
    const img = screen.getByTestId('land-scene').querySelector('img');
    expect(img?.getAttribute('src')).toBe('/images/lands/land-town-tet.webp');
  });

  it('falls through to the -day variant when the seasonal file is missing', () => {
    vi.setSystemTime(new Date('2026-02-17'));
    render(<LandArt land="town" variant="strip" tone="day" />);
    fireEvent.error(screen.getByTestId('land-scene').querySelector('img')!);
    const next = screen.getByTestId('land-scene').querySelector('img');
    expect(next?.getAttribute('src')).toBe('/images/lands/land-town-day.webp');
  });

  it('skips the ambient loop while seasonal art is active', () => {
    vi.setSystemTime(new Date('2026-02-17'));
    render(<LandArt land="city" variant="hero" tone="day" />);
    const root = screen.getByTestId('land-scene');
    expect(root.querySelector('video')).toBeNull();
    /* Seasonal file missing -> normal art + the loop comes back. */
    fireEvent.error(root.querySelector('img')!);
    expect(screen.getByTestId('land-scene').querySelector('video')).not.toBeNull();
  });
});
