import { useEffect, useMemo, useState } from 'react';
import { getWordVisual } from '../../lib/emoji/wordVisual';
import { oddOneOutRounds } from '../sources';
import { GameRoundDots } from '../mechanics';
import { specFor } from '../levels';
import { ComboMeter, HeartMeter } from '../lives';
import { useOnePickGame } from '../useOnePickGame';
import type { GameProps } from '../types';
import { EmojiVisual } from '../../components/EmojiVisual';

const ROUNDS = 5;

/**
 * CR-119 Game - Tìm kẻ lạ (odd one out): 4 cards (art + word); three
 * share a topic, one does not. Semantic categorization with real word
 * comprehension - the skill IOE/VioEdu score directly that none of the
 * recognition games exercise.
 */
export default function OddOneOut({ grade, seed, level, onEnd }: GameProps) {
  const spec = specFor(level, ROUNDS);
  const rounds = useMemo(
    () => oddOneOutRounds(grade.id, seed, spec.rounds),
    [grade.id, seed, spec.rounds],
  );
  const { q, round, wrongPicks, lock, lives, combo, pick } =
    useOnePickGame({ spec, rounds, onEnd });
  /* CR-144 (art audit F-03): the whole option set only shows audited art
     when every word resolves to an image - same all-or-nothing law as
     ListeningImageChoiceQuestion. r222: a load failure drops the set too.
     r223: hooks must sit above the early return. */
  const [artFailed, setArtFailed] = useState(false);
  useEffect(() => setArtFailed(false), [q]);
  if (!q) return null;

  const oddAllArt =
    !artFailed && q.words.every((word) => getWordVisual(word.id)?.imageUrl);

  return (
    <div data-testid="game-odd-one-out" className="flex flex-col items-center gap-5">
      <div className="flex items-center gap-4">
        <GameRoundDots total={rounds.length} done={round} />
        <HeartMeter lives={lives.lives} max={lives.max} />
        <ComboMeter streak={combo.streak} />
      </div>
      <p className="rounded-full bg-navy-800/60 px-4 py-1.5 text-sm font-bold text-sky-200">
        Ba từ cùng một nhóm - từ nào khác nhóm?
      </p>
      <div className="grid grid-cols-2 gap-3" data-testid="odd-choice-field">
        {q.words.map((word, i) => {
          /* CR-144 (art audit F-03): all-or-nothing option art - one
             missing asset drops the whole set to emoji, never a
             half-kawaii half-Twemoji question. */
          const visual = oddAllArt ? getWordVisual(word.id) : undefined;
          const wrong = wrongPicks.includes(i);
          return (
            <button
              key={word.id}
              type="button"
              data-testid={`option-${i}`}
              data-correct={i === q.correctIndex}
              disabled={lock || wrong || lives.out}
              onClick={() => pick(i)}
              className={`flex min-h-[96px] flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-amber-200/70 bg-gradient-to-b from-amber-50 to-orange-100 px-3 py-2 shadow-[inset_0_2px_0_rgba(255,255,255,0.6),inset_0_-4px_0_rgba(180,83,9,0.2),0_8px_20px_-8px_rgba(0,0,0,0.55)] transition hover:-translate-y-0.5 active:scale-95 motion-reduce:transition-none focus:outline-none focus:ring-4 focus:ring-amber-300 disabled:opacity-40 disabled:hover:translate-y-0 ${wrong ? 'game-shake' : ''}`}
            >
              <EmojiVisual key={`${visual?.imageUrl ?? word.emoji}-${i}`} emoji={visual?.emoji ?? word.emoji} imageUrl={visual?.imageUrl} variant="block" className="text-4xl" onImageError={() => setArtFailed(true)} />
              <span className="text-lg font-extrabold text-slate-800">{word.word}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
