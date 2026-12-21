import { useMemo } from 'react';
import { listeningImageRounds } from '../sources';
import { EmojiChoiceField, GameRoundDots, HintButton } from '../mechanics';
import { specFor } from '../levels';
import { ComboMeter, HeartMeter } from '../lives';
import { useListeningImageGame } from '../useListeningImageGame';
import type { GameProps } from '../types';

const ROUNDS = 5;

/**
 * CR-83 Game 4 - Cau ca (Fishing): the target word is READ on the card
 * (text prompt, plus a replay speaker for pre-readers); four fish carry
 * picture options. Tap the right fish to land it in the bucket.
 */
export default function FishingCatch({ grade, seed, level, onEnd }: GameProps) {
  const spec = specFor(level, ROUNDS);
  const rounds = useMemo(
    () => listeningImageRounds(grade.id, seed, spec.rounds),
    [grade.id, seed, spec.rounds],
  );
  const { q, round, wrongPicks, hints, hintUsed, lock, lives, combo, pick, useHint } =
    useListeningImageGame({ spec, rounds, seed, onEnd });

  if (!q) return null;

  return (
    <div data-testid="game-fishing-catch" className="flex flex-col items-center gap-5">
      <div className="flex items-center gap-4">
        <GameRoundDots total={rounds.length} done={round} />
        <HeartMeter lives={lives.lives} max={lives.max} />
        <ComboMeter streak={combo.streak} />
      </div>
      <div className="flex items-center gap-3 rounded-2xl border-2 border-amber-200/70 bg-gradient-to-b from-amber-50 to-orange-100 px-6 py-3 shadow-[0_10px_24px_-10px_rgba(0,0,0,0.55)]">
        <span className="font-display text-3xl font-extrabold tracking-wide text-slate-800">{q.word}</span>
      </div>
      <div className="w-full rounded-3xl border border-sky-300/30 bg-gradient-to-b from-sky-500/25 to-sky-800/40 px-3 py-5">
        <EmojiChoiceField
          options={q.options}
          optionWordIds={q.optionWordIds}
          correctIndex={q.correctIndex}
          variant="fish"
          wrongPicks={[...wrongPicks, ...hints]}
          disabled={lock}
          onPick={pick}
        />
      </div>
      <HintButton used={hintUsed} disabled={lock || lives.out} onUse={useHint} />
      <p className="text-sm font-semibold text-sky-200/80">Chạm con cá đúng nhé!</p>
    </div>
  );
}
