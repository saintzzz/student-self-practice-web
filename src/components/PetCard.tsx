import { useState } from 'react';
import {
  choosePet,
  getPet,
  markPetStageSeen,
  petArtUrl,
  PET_SPECIES,
  PET_STAGE_XP,
  PET_XP_PER_CORRECT,
  type PetSpecies,
} from '../lib/engagement/store';
import { CARD_DAY, BTN_REWARD_EARNED, ROW_DAY } from '../lib/ui/tokens';
import { usePressRelease } from '../hooks/usePressRelease';
import PressableOptionButton from './PressableOptionButton';
import { IconParty, IconPaw } from './icons';
import LoopingVideo from './LoopingVideo';
import MotionToggle from './MotionToggle';
import { EmojiVisual } from './EmojiVisual';

/**
 * CR-36: companion pet on the grade home screen. Every correct answer in
 * any mode feeds the pet (recordCorrectAnswers hook); the pet evolves
 * egg -> baby -> kid -> adult on XP thresholds. The one-time evolution
 * congrats shows until marked seen.
 */
/** Pet art with emoji fallback driven by state (outerHTML swaps detach
 *  the node from React). Callers pass key={src} so an evolution swaps in
 *  a fresh PetImg whose failure flag starts clean - otherwise a missing
 *  stage image would pin the emoji forever. */
function PetImg({ src, alt, size, emoji }: { src: string; alt: string; size: number; emoji: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className="text-4xl"><EmojiVisual emoji={emoji} variant="block" /></span>;
  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setFailed(true)}
      className="mx-auto select-none rounded-xl bg-amber-50 object-contain p-0.5 ring-1 ring-amber-200/60"
      style={{ width: size, height: size }}
    />
  );
}

export default function PetCard() {
  const [pet, setPet] = useState(() => getPet());
  /* CR-82 (spec s16.1): the evolution congrats reward button. */
  const evolvedPress = usePressRelease();

  function pick(species: PetSpecies): void {
    choosePet(species);
    setPet(getPet());
  }

  function dismissCongrats(): void {
    markPetStageSeen();
    setPet(getPet());
  }

  const stageStart = PET_STAGE_XP[pet.stage]!;
  const stageEnd = pet.stage + 1 < PET_STAGE_XP.length ? PET_STAGE_XP[pet.stage + 1]! : null;
  const pct = stageEnd === null ? 100 : Math.round(((pet.xp - stageStart) / (stageEnd - stageStart)) * 100);

  return (
    <div data-testid="pet-card" className={`mt-4 ${CARD_DAY} text-left`}>
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-extrabold text-amber-800"><IconPaw size={20} className="mr-1.5 inline-block" /> Bạn đồng hành</h2>
        <span className="flex items-center gap-2">
          {/* r256: ungated motion control for the evolve clip below. */}
          {pet.stage >= 4 && <MotionToggle />}
          <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-extrabold text-amber-800 ring-1 ring-amber-300">
            {pet.xp} XP
          </span>
        </span>
      </div>

      {pet.justEvolved && pet.species && (
        <div
          data-testid="pet-evolved"
          className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-amber-50 p-3 ring-1 ring-amber-300"
        >
          {/* CR-150: evolve clip plays in the congrats banner at the
              hero/legendary stages it depicts (stage >= 4 art shows the
              crowned/star-charm form). Missing clip -> text-only banner. */}
          {pet.stage >= 4 && pet.art && (
            <LoopingVideo
              src={`/videos/pet-${pet.species}-evolve.mp4`}
              poster={pet.art}
              loop={false}
              className="h-16 w-28 shrink-0 rounded-xl object-cover ring-1 ring-amber-200"
            />
          )}
          <p className="text-sm font-extrabold text-amber-800">
            <IconParty size={18} className="mr-1 inline-block text-amber-600" /> {pet.nameVi} vừa lớn lên thành {pet.stageName}! Em chăm bé tốt lắm!
          </p>
          <button
            type="button"
            data-testid="pet-evolved-ok"
            onClick={dismissCongrats}
            className={`shrink-0 ${BTN_REWARD_EARNED} px-3 py-1.5 text-sm`}
            {...evolvedPress}
          >
            Tuyệt!
          </button>
        </div>
      )}

      {pet.species === null ? (
        <div className="mt-3">
          <p className="text-sm font-semibold text-slate-600">
            Chọn một bạn nhỏ đồng hành cùng em - trả lời đúng là bạn ấy lớn lên!
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {(Object.keys(PET_SPECIES) as PetSpecies[]).map((species) => (
              <PressableOptionButton
                key={species}
                type="button"
                data-testid={`pet-pick-${species}`}
                onClick={() => pick(species)}
                className={`rounded-2xl ${ROW_DAY} p-3 text-center transition hover:bg-sky-100 hover:ring-amber-400 active:scale-95`}
              >
                <PetImg key={species} src={petArtUrl(species, 2)} alt={PET_SPECIES[species].nameVi} size={64} emoji={PET_SPECIES[species].emojis[1]} />
                <div className="mt-1 text-sm font-extrabold text-sky-950">{PET_SPECIES[species].nameVi}</div>
              </PressableOptionButton>
            ))}
          </div>
        </div>
      ) : (
        <div className={`mt-3 flex items-center gap-4 rounded-2xl ${ROW_DAY} p-4`}>
          <div data-testid="pet-emoji">
            {pet.art ? (
              <PetImg key={pet.art} src={pet.art} alt={pet.nameVi ?? ''} size={72} emoji={pet.emoji} />
            ) : (
              <span className="text-6xl">{pet.emoji}</span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-extrabold text-sky-950">{pet.nameVi} - {pet.stageName}</span>
              {pet.xpToNext !== null && (
                <span className="text-xs font-bold text-slate-500">còn {pet.xpToNext} XP</span>
              )}
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-sky-200/70">
              <div
                data-testid="pet-xp-bar"
                className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-400 transition-[width] motion-reduce:transition-none"
                style={{ width: `${Math.max(4, pct)}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs font-semibold text-slate-500">
              {stageEnd === null
                ? 'Bạn ấy đã trưởng thành - cùng chinh phục tiếp nhé!'
                : `Mỗi câu đúng = +${PET_XP_PER_CORRECT} XP để bạn ấy lớn lên`}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
