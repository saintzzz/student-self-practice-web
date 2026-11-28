import { forwardRef, useState, type CSSProperties } from 'react';
import { LANDS, type SceneTone } from '../../lib/ui/theme';
import { seasonKey } from '../../lib/ui/season';
import { scene } from '../../lib/ui/tokens';
import LandScene, { type LandSceneProps } from './LandScene';
import LoopingVideo from '../LoopingVideo';

/** CR-150: lands with generated ambient loops (Veo via Flow). Strip
 *  stays static - motion belongs on the hero, not on every strip.
 *  Exported for LandShell's ungated motion toggle (r256). */
export const LAND_LOOPS = new Set(['playground', 'town', 'jungle', 'city', 'space']);

/* CR-148 P2-5 (r263): only the five generated lands get seasonal art -
   gate the lookup so sky/brand/map never burn a 404 in the window. */
const SEASONAL_LANDS = LAND_LOOPS;

/**
 * Bespoke generated scene art (ChatGPT soft-3D storybook render per
 * land) replacing the flat vector strip in the most visible slots.
 * Same prop + data-attr contract as LandScene so callers and tests see
 * one scene root; when the art file is missing the LandScene vector
 * engine renders instead - zero-regression fallback.
 *
 * The generated scenes are painted at golden dusk so `day` needs no
 * treatment; dusk/night deepen through a filter. On `hero` the image
 * joins the `--journey` parallax bus via `scene-layer-mid` (14% overscan
 * covers the max pan without exposing an edge).
 */
const TONE_FILTER: Record<SceneTone, string> = {
  day: 'none',
  dusk: 'brightness(0.8) saturate(0.9)',
  night: 'brightness(0.58) saturate(0.85)',
};

const LandArt = forwardRef<HTMLDivElement, LandSceneProps>(function LandArt(
  { land, variant = 'strip', tone, night = false, journey },
  ref,
) {
  const resolvedTone: SceneTone = tone ?? (night ? 'night' : 'day');
  const resolvedLand = LANDS[land] ? land : 'sky';
  const [failedFiles, setFailedFiles] = useState<string[]>([]);
  const baseSrc = `/images/lands/land-${resolvedLand}.webp`;
  /* CR-116: day tone prefers the `-day` art variant (bright midday
     scenes). Chain: day file -> base file -> vector LandScene, so a
     land without a generated day variant still renders its dusk art
     instead of collapsing to the flat vector. CR-148 P2-5: inside a
     season window the `-{season}` variant jumps the chain; a missing
     seasonal file fails through silently like any other link. */
  const season = SEASONAL_LANDS.has(resolvedLand) ? seasonKey() : null;
  const chain = [
    ...(season ? [baseSrc.replace(/\.webp$/, `-${season}.webp`)] : []),
    ...(resolvedTone === 'day' ? [baseSrc.replace(/\.webp$/, '-day.webp')] : []),
    baseSrc,
  ];
  const src = chain.find((s) => !failedFiles.includes(s));
  /* The ambient loop was generated from the NON-seasonal scene - over
     seasonal art the motion would fade in a different painting. */
  const seasonalActive = season !== null && src === chain[0];

  if (!src) {
    return <LandScene ref={ref} land={resolvedLand} variant={variant} tone={resolvedTone} journey={journey} />;
  }

  const journeyStyle: CSSProperties | undefined =
    journey !== undefined ? ({ '--journey': journey } as CSSProperties) : undefined;

  if (variant === 'hero' || variant === 'hero-compact') {
    /* CR-116 rev2: the day hero renders inside a bounded top band that
       scrolls with the page instead of a fixed full-viewport backdrop -
       detailed art is the hero decoration, never the surface under
       content (external review r150). CR-117: 'hero-compact' reserves
       the shorter 36vh band for form-dominant kid surfaces (login). */
    const dayHero = resolvedTone === 'day';
    const bandCls = variant === 'hero-compact' ? scene.heroBandCompact : scene.heroBand;
    return (
      <div
        ref={ref}
        data-testid="land-scene"
        data-variant={variant}
        data-tone={resolvedTone}
        data-land={resolvedLand}
        data-renderer="art"
        aria-hidden="true"
        className={dayHero ? bandCls : scene.root}
        style={journeyStyle}
      >
        <img
          src={src}
          alt=""
          decoding="async"
          onError={() => setFailedFiles((f) => [...f, src])}
          className="scene-layer scene-layer-mid absolute bottom-0 left-[-7%] h-full w-[114%] max-w-none object-cover object-[center_bottom]"
          style={{
            filter: TONE_FILTER[resolvedTone],
            /* CR-116 rev2: the band's bottom edge dissolves into the
               pageGradient so the seam never reads as a hard crop. */
            ...(dayHero
              ? {
                  maskImage: 'linear-gradient(to bottom, black 0%, black 68%, transparent 96%)',
                  WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 68%, transparent 96%)',
                }
              : {}),
          }}
        />
        {/* CR-150: ambient loop overlays the same slot as the still
            art - identical crop/filter/mask so the motion reads as the
            same scene, just alive. Missing clip hides itself. */}
        {LAND_LOOPS.has(resolvedLand) && !seasonalActive && (
          <LoopingVideo
            src={`/videos/land-${resolvedLand}-loop.mp4`}
            poster={src}
            className="scene-layer scene-layer-mid absolute bottom-0 left-[-7%] h-full w-[114%] max-w-none object-cover object-[center_bottom]"
            style={{
              filter: TONE_FILTER[resolvedTone],
              ...(dayHero
                ? {
                    maskImage: 'linear-gradient(to bottom, black 0%, black 68%, transparent 96%)',
                    WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 68%, transparent 96%)',
                  }
                : {}),
            }}
          />
        )}
        {/* L4 scrim equivalent - keeps page content readable over the
            generated scene; day tone uses the white-mist twin so the
            bright art stays bright (CR-116). */}
        <div className={`absolute inset-0 ${resolvedTone === 'day' ? scene.scrimDay : scene.scrim}`} />
      </div>
    );
  }

  return (
    <div
      ref={ref}
      data-testid="land-scene"
      data-variant="strip"
      data-tone={resolvedTone}
      data-land={resolvedLand}
      data-renderer="art"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 select-none overflow-hidden"
    >
      <img
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() => setFailedFiles((f) => [...f, src])}
        className="h-full w-full object-cover object-[center_bottom]"
        style={{ filter: TONE_FILTER[resolvedTone] }}
      />
    </div>
  );
});

export default LandArt;
