import { useEffect, useRef, useState } from 'react';
import { gameVerdictSfx, pickFiftyFifty } from './mechanics';
import { useCombo, useGameLives } from './lives';
import type { LevelSpec } from './levels';
import type { GameEnd } from './types';

/**
 * Shared play loop for the four-option choice games with no review
 * queue (CountingShop, FlagVoyage, RhymePond): first-try correct = 2
 * pts, second = 1, 0 after `missLimit` wrong picks; running out of
 * hearts ends the run early with whatever points are banked.
 * `onCorrect` is where a game keeps its own tally (sold/stamps) - it
 * fires at exactly the point the per-game counters were incremented.
 */
export function useChoiceGame<Q extends { correctIndex: number; options: readonly unknown[] }>(opts: {
  spec: LevelSpec & { rounds: number };
  rounds: readonly Q[];
  seed: string;
  onEnd: (end: GameEnd) => void;
  onCorrect?: () => void;
}) {
  const { spec, rounds, seed, onEnd, onCorrect } = opts;
  const [round, setRound] = useState(0);
  const [wrongPicks, setWrongPicks] = useState<number[]>([]);
  const [points, setPoints] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [lock, setLock] = useState(false);
  const [hints, setHints] = useState<number[]>([]);
  const [hintUsed, setHintUsed] = useState(false);
  const lives = useGameLives(spec.lives);
  const combo = useCombo();
  const endedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  const q = rounds[Math.min(round, rounds.length - 1)];

  const advance = (earned: number, newCorrect: number) => {
    const nextPoints = points + earned;
    setPoints(nextPoints);
    setWrongPicks([]);
    setHints([]);
    if (round + 1 >= rounds.length) {
      if (endedRef.current) return;
      endedRef.current = true;
      onEnd({ points: nextPoints, maxPoints: spec.rounds * 2, correctCount: newCorrect, attempted: spec.rounds });
      return;
    }
    setRound(round + 1);
    setLock(false);
  };

  const pick = (index: number) => {
    if (lock || !q || endedRef.current) return;
    const correct = index === q.correctIndex;
    gameVerdictSfx(correct);
    if (correct) combo.hit(); else combo.miss();
    setLock(true);
    const newCorrect = correctCount + (correct ? 1 : 0);
    setCorrectCount(newCorrect);
    if (correct) {
      onCorrect?.();
      const earned = wrongPicks.length === 0 ? 2 : 1;
      timerRef.current = setTimeout(() => advance(earned, newCorrect), 650);
      return;
    }
    const next = [...wrongPicks, index];
    setWrongPicks(next);
    const left = lives.lose();
    if (left <= 0) {
      timerRef.current = setTimeout(() => {
        if (endedRef.current) return;
        endedRef.current = true;
        onEnd({ points, maxPoints: spec.rounds * 2, correctCount: newCorrect, attempted: Math.min(round + 1, spec.rounds) });
      }, 650);
      return;
    }
    if (next.length >= spec.missLimit) {
      timerRef.current = setTimeout(() => advance(0, newCorrect), 650);
      return;
    }
    setLock(false);
  };

  const useHint = () => {
    if (hintUsed || lock || lives.out || !q) return;
    setHintUsed(true);
    setHints(pickFiftyFifty(q.correctIndex, q.options.length, `${seed}:h${round}`));
  };

  return { q, round, wrongPicks, hints, hintUsed, lock, lives, combo, pick, useHint };
}
