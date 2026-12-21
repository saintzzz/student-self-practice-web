import { useMemo } from 'react';
import { listeningImageRounds } from '../sources';
import { EmojiChoiceField, GameRoundDots, HintButton, ModelSpeaker } from '../mechanics';
import { specFor } from '../levels';
import { ComboMeter, HeartMeter } from '../lives';
import { useListeningImageGame } from '../useListeningImageGame';
import type { GameProps } from '../types';

const ROUNDS = 5;

/**
 * CR-83 Game 2 - Bong bay (Balloon Pop): TTS speaks a word, four balloon
 * pictures drift; pop the right one. First-try pop = 2 pts, second = 1,
 * else 0 and the round moves on after 2 misses.
 */
export default function BalloonPop({ grade, seed, level, onEnd }: GameProps) {
  const spec = specFor(level, ROUNDS);
  const rounds = useMemo(
    () => listeningImageRounds(grade.id, seed, spec.rounds),
    [grade.id, seed, spec.rounds],
  );
  const { q, round, wrongPicks, hints, hintUsed, lock, lives, combo, pick, useHint } =
    useListeningImageGame({ spec, rounds, seed, onEnd });

  if (!q) return null;

  return (
    <div data-testid="game-balloon-pop" className="flex flex-col items-center gap-5">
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
        variant="balloon"
        wrongPicks={[...wrongPicks, ...hints]}
        disabled={lock}
        onPick={pick}
      />
      <HintButton used={hintUsed} disabled={lock || lives.out} onUse={useHint} />
    </div>
  );
}
