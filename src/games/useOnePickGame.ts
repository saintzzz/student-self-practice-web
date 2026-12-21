import { useEffect, useRef, useState } from 'react';
import { gameVerdictSfx } from './mechanics';
import { useCombo, useGameLives } from './lives';
import type { LevelSpec } from './levels';
import type { GameEnd } from './types';

/**
 * Shared play loop for the one-pick games (MissingLetter, OddOneOut):
 * a single pick ends the round - correct scores the point, wrong
 * costs a heart and moves on (or ends the run at zero hearts).
 * Points equal correctCount, so no points state is needed.
 */
export function useOnePickGame<Q extends { correctIndex: number }>(opts: {
  spec: LevelSpec & { rounds: number };
  rounds: readonly Q[];
  onEnd: (end: GameEnd) => void;
}) {
  const { spec, rounds, onEnd } = opts;
  const [round, setRound] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongPicks, setWrongPicks] = useState<number[]>([]);
  const [lock, setLock] = useState(false);
  const lives = useGameLives(spec.lives);
  const combo = useCombo();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  const q = rounds[Math.min(round, rounds.length - 1)];

  const nextRound = (newCorrect: number) => {
    if (round + 1 >= rounds.length) {
      onEnd({ points: newCorrect, maxPoints: rounds.length, correctCount: newCorrect, attempted: rounds.length });
      return;
    }
    setRound(round + 1);
    setWrongPicks([]);
    setLock(false);
  };

  const pick = (index: number) => {
    if (lock || !q) return;
    const correct = index === q.correctIndex;
    gameVerdictSfx(correct);
    if (correct) combo.hit(); else combo.miss();
    setLock(true);
    const newCorrect = correctCount + (correct ? 1 : 0);
    setCorrectCount(newCorrect);
    if (!correct) {
      setWrongPicks([index]);
      if (lives.lose() <= 0) {
        timerRef.current = setTimeout(
          () => onEnd({ points: newCorrect, maxPoints: rounds.length, correctCount: newCorrect, attempted: round + 1 }),
          750,
        );
        return;
      }
    }
    timerRef.current = setTimeout(() => nextRound(newCorrect), 750);
  };

  return { q, round, wrongPicks, lock, lives, combo, pick };
}
