import { useEffect, useMemo, useState } from 'react';
import { hashString } from '../../lib/prng';
import { listeningImageRounds } from '../sources';
import { EmojiChoiceField, GameRoundDots, HintButton, ModelSpeaker } from '../mechanics';
import { specFor } from '../levels';
import { ComboMeter, HeartMeter } from '../lives';
import { useListeningImageGame } from '../useListeningImageGame';
import type { GameProps } from '../types';

const ROUNDS = 5;

/* CR-115 timing mechanic: a 250ms tick drives each mole's up/down
   schedule - CYCLE ticks per loop, UP_LEN ticks visible per loop,
   phases staggered so usually 1-2 moles are up at a time. */
const TICK_MS = 250;
const CYCLE = 16;
const UP_LEN = 5;

/**
 * CR-84 Game 7 - Dap chuot (Whack-a-mole): TTS speaks a word, four moles
 * peek from dirt holes carrying pictures; whack the right one.
 * First-try whack = 2 pts, second = 1, else 0 after 2 misses.
 */
export default function WhackMole({ grade, seed, level, onEnd }: GameProps) {
  const spec = specFor(level, ROUNDS);
  const rounds = useMemo(
    () => listeningImageRounds(grade.id, seed, spec.rounds),
    [grade.id, seed, spec.rounds],
  );
  const { q, round, wrongPicks, hints, hintUsed, lock, lives, combo, pick, useHint } =
    useListeningImageGame({ spec, rounds, seed, onEnd });

  /* Mole up/down schedule: 250ms tick + seeded per-hole phase offsets
     (re-rolled every round via `seed:phase:<round>`). Pure state - the
     field just renders which indexes are up and gates taps to those. */
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), TICK_MS);
    return () => clearInterval(id);
  }, []);

  const phases = useMemo(
    () =>
      q
        ? q.options.map(
            (_, i) =>
              (i * (CYCLE / q.options.length) +
                (hashString(`${seed}:phase:${round}:${i}`) % 4)) %
              CYCLE,
          )
        : [],
    [q, seed, round],
  );
  const moleUp = useMemo(
    () => phases.map((_, i) => i).filter((i) => (tick + phases[i]) % CYCLE < UP_LEN),
    [phases, tick],
  );

  if (!q) return null;

  return (
    <div data-testid="game-whack-a-mole" className="flex flex-col items-center gap-5">
      <div className="flex items-center gap-4">
        <GameRoundDots total={rounds.length} done={round} />
        <HeartMeter lives={lives.lives} max={lives.max} />
        <ComboMeter streak={combo.streak} />
      </div>
      <ModelSpeaker word={q.word} key={q.id} />
      <EmojiChoiceField
        options={q.options}
        optionWordIds={q.optionWordIds}
        correctIndex={q.correctIndex}
        variant="mole"
        moleUp={moleUp}
        wrongPicks={[...wrongPicks, ...hints]}
        disabled={lock}
        onPick={pick}
      />
      <HintButton used={hintUsed} disabled={lock || lives.out} onUse={useHint} />
      <p className="text-sm font-semibold text-slate-300">Nghe từ rồi đập đúng lúc con chuột thò lên nhé!</p>
    </div>
  );
}
