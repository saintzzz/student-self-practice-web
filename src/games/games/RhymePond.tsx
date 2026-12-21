import { useMemo } from 'react';
import { rhymeRounds } from '../sources';
import { GameRoundDots, HintButton, ModelSpeaker } from '../mechanics';
import { specFor } from '../levels';
import { ComboMeter, HeartMeter } from '../lives';
import { useChoiceGame } from '../useChoiceGame';
import type { GameProps } from '../types';
import { EmojiVisual } from '../../components/EmojiVisual';
import { getWordVisual } from '../../lib/emoji/wordVisual';

const ROUNDS = 5;

/**
 * CR-147 Game 22 - Ao van (Rhyme Pond): Heo the frog listens to the
 * target word, then four lily pads carry word+art - pick the one that
 * rhymes (L1/L3) or starts with the same sound (L2). Correctness comes
 * only from rhymes.ts + initialSounds.ts - blends/finals are never
 * touched (PO G-6: a wrong phonics game is worse than none).
 * Scoring: first-try 2 / second-try 1 / 0.
 */
export default function RhymePond({ grade, seed, level, onEnd }: GameProps) {
  const spec = specFor(level, ROUNDS);
  const rounds = useMemo(
    () => rhymeRounds(grade.id, seed, spec.rounds, level ?? 1),
    [grade.id, seed, spec.rounds, level],
  );
  const { q, round, wrongPicks, hints, hintUsed, lock, lives, combo, pick, useHint } =
    useChoiceGame({ spec, rounds, seed, onEnd });

  if (!q) return null;

  return (
    <div data-testid="game-rhyme-pond" className="flex flex-col items-center gap-4">
      <div className="flex items-center gap-4">
        <GameRoundDots total={rounds.length} done={round} />
        <HeartMeter lives={lives.lives} max={lives.max} />
        <ComboMeter streak={combo.streak} />
      </div>
      <div className="flex items-center gap-3 rounded-2xl border-2 border-emerald-200/60 bg-gradient-to-b from-emerald-50 to-teal-100 px-5 py-3 shadow-[0_10px_24px_-10px_rgba(0,0,0,0.55)]">
        <EmojiVisual emoji="🐸" variant="block" className="text-4xl" />
        <ModelSpeaker word={q.target.word} />
      </div>
      <p className="text-base font-semibold text-slate-300">
        {q.mode === 'initial' ? 'Nghe kỹ - từ nào bắt đầu cùng âm?' : 'Nghe kỹ - từ nào cùng vần?'}
      </p>
      <div className="grid grid-cols-2 gap-3" data-testid="rhyme-choice-field">
        {q.options.map((w, i) => {
          const visual = getWordVisual(w.id);
          const wrong = wrongPicks.includes(i) || hints.includes(i);
          return (
            <button
              key={i}
              type="button"
              data-testid={`option-${i}`}
              data-correct={i === q.correctIndex}
              disabled={lock || wrong}
              onClick={() => pick(i)}
              className={`game-bob flex h-24 flex-col items-center justify-center gap-1 rounded-[2rem] border-2 border-emerald-300/60 bg-gradient-to-b from-emerald-300 to-emerald-500 px-2 shadow-[inset_0_3px_0_rgba(255,255,255,0.35),0_8px_18px_-6px_rgba(0,0,0,0.5)] transition hover:-translate-y-1 focus:outline-none focus:ring-4 focus:ring-emerald-200 active:scale-95 disabled:opacity-35 disabled:hover:translate-y-0 motion-reduce:transition-none ${wrong ? 'game-shake' : ''}`}
              style={{ animationDelay: `${i * 240}ms` }}
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/95">
                <EmojiVisual key={`${visual?.imageUrl ?? w.emoji}@${i}`} emoji={w.emoji} imageUrl={visual?.imageUrl} variant="block" className="text-2xl" />
              </span>
              <span className="text-sm font-bold text-emerald-950">{w.word}</span>
            </button>
          );
        })}
      </div>
      <HintButton used={hintUsed} disabled={lock || lives.out} onUse={useHint} />
    </div>
  );
}
