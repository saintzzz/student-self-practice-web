import { useEffect, useRef, useState } from 'react';
import { playSfx } from '../lib/sfx';
import { gameVerdictSfx, pickFiftyFifty } from './mechanics';
import { useCombo, useGameLives } from './lives';
import type { LevelSpec } from './levels';
import type { GameEnd } from './types';
import type { ExamQuestion } from '../types/exam';

/**
 * Shared play loop for the four-option listening-image games
 * (BalloonPop, FishingCatch, WhackMole): a spoken/read word prompt, tap
 * the matching picture. First-try correct = 2 pts, second = 1, a round
 * ends after `missLimit` wrong picks; running out of hearts ends the run
 * early with whatever points are banked. Rounds answered wrong feed the
 * review queue via GameEnd.wrong - a ref stays current inside the
 * end-of-round setTimeouts (CR-148 P1-4).
 */
export function useListeningImageGame<
  Q extends ExamQuestion & { correctIndex: number; options: readonly unknown[] },
>(opts: {
  spec: LevelSpec & { rounds: number };
  rounds: readonly Q[];
  seed: string;
  onEnd: (end: GameEnd) => void;
}) {
  const { spec, rounds, seed, onEnd } = opts;
  const [round, setRound] = useState(0);
  const [wrongPicks, setWrongPicks] = useState<number[]>([]);
  const [points, setPoints] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [lock, setLock] = useState(false);
  const [hints, setHints] = useState<number[]>([]);
  const [hintUsed, setHintUsed] = useState(false);
  const lives = useGameLives(spec.lives);
  const combo = useCombo();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wrongRef = useRef<ExamQuestion[]>([]);
  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  const q = rounds[round];

  const advance = (addedPoints: number, wasCorrect: boolean) => {
    if (!q) return;
    if (!wasCorrect) wrongRef.current.push(q);
    const nextPoints = points + addedPoints;
    const nextCorrect = correctCount + (wasCorrect ? 1 : 0);
    setPoints(nextPoints);
    setCorrectCount(nextCorrect);
    setWrongPicks([]);
    setHints([]);
    if (round + 1 >= rounds.length) {
      onEnd({ points: nextPoints, maxPoints: spec.rounds * 2, correctCount: nextCorrect , attempted: spec.rounds, wrong: wrongRef.current});
      return;
    }
    setRound(round + 1);
    setLock(false);
  };

  const pick = (index: number) => {
    if (!q || lock) return;
    if (index === q.correctIndex) {
      gameVerdictSfx(true);
      combo.hit();
      playSfx('pop');
      setLock(true);
      const earned = wrongPicks.length === 0 ? 2 : 1;
      timerRef.current = setTimeout(() => advance(earned, true), 500);
      return;
    }
    gameVerdictSfx(false);
    combo.miss();
    const next = [...wrongPicks, index];
    setWrongPicks(next);
    const left = lives.lose();
    if (left <= 0) {
      wrongRef.current.push(q);
      setLock(true);
      timerRef.current = setTimeout(
        () => onEnd({ points, maxPoints: spec.rounds * 2, correctCount, attempted: Math.min(round + 1, spec.rounds), wrong: wrongRef.current }),
        650,
      );
      return;
    }
    if (next.length >= spec.missLimit) {
      setLock(true);
      timerRef.current = setTimeout(() => advance(0, false), 650);
    }
  };

  const useHint = () => {
    if (!q || hintUsed || lock || lives.out) return;
    setHintUsed(true);
    setHints(pickFiftyFifty(q.correctIndex, q.options.length, `${seed}:h${round}`));
  };

  return { q, round, wrongPicks, hints, hintUsed, lock, lives, combo, pick, useHint };
}
