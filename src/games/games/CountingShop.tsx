import { useMemo, useState } from 'react';
import { countingShopRounds } from '../sources';
import { GameRoundDots, HintButton, WordChoiceField } from '../mechanics';
import { specFor } from '../levels';
import { ComboMeter, HeartMeter } from '../lives';
import { useChoiceGame } from '../useChoiceGame';
import type { GameProps } from '../types';
import { EmojiVisual } from '../../components/EmojiVisual';

const ROUNDS = 5;

/**
 * CR-147 Game 21 - Cua hang cua Heo (Counting Shop): the shop counter
 * shows tray(s) of goods drawn with the bespoke counting art (F-04 -
 * the 100-file manifest finally earns its keep). The child counts the
 * objects and picks the number WORD; level 2+ stacks a second tray and
 * asks for the total. Scoring: first-try 2 / second-try 1 / 0.
 */
export default function CountingShop({ grade, seed, level, onEnd }: GameProps) {
  const spec = specFor(level, ROUNDS);
  const traysPerRound = (level ?? 1) >= 2 ? 2 : 1;
  const rounds = useMemo(
    () => countingShopRounds(grade.id, seed, spec.rounds, traysPerRound),
    [grade.id, seed, spec.rounds, traysPerRound],
  );
  const [sold, setSold] = useState(0);
  const { q, round, wrongPicks, hints, hintUsed, lock, lives, combo, pick, useHint } =
    useChoiceGame({ spec, rounds, seed, onEnd, onCorrect: () => setSold(sold + 1) });

  if (!q) return null;

  return (
    <div data-testid="game-counting-shop" className="flex flex-col items-center gap-4">
      <div className="flex items-center gap-4">
        <GameRoundDots total={rounds.length} done={round} />
        <HeartMeter lives={lives.lives} max={lives.max} />
        <ComboMeter streak={combo.streak} />
      </div>
      <div className="flex items-end gap-3 rounded-3xl border-4 border-amber-700/70 bg-gradient-to-b from-amber-100 to-orange-200 px-6 pb-4 pt-6 shadow-[0_16px_32px_-12px_rgba(0,0,0,0.55)]">
        <EmojiVisual emoji="🐷" variant="block" className="text-5xl" />
        {q.trays.map((t, i) => (
          <div key={i} data-testid={`tray-${i}`} className="rounded-2xl border-2 border-amber-300/80 bg-white/90 p-2 shadow-inner">
            {/* r241: the count is the question, so the accessible name
                carries the full equivalent - a screen-reader child must
                be able to play the same round. */}
            <img src={t.imageUrl} alt={`Khay ${i + 1} có ${t.count} ${t.slug}`} className="h-24 w-24 rounded-xl object-contain" draggable={false} />
          </div>
        ))}
      </div>
      <p className="text-base font-semibold text-slate-300">
        {traysPerRound > 1 ? 'Đếm tổng 2 khay - có bao nhiêu món?' : 'Đếm xem có bao nhiêu món?'}
      </p>
      <WordChoiceField
        key={`${seed}:${round}`}
        options={q.options}
        correctIndex={q.correctIndex}
        wrongPicks={[...wrongPicks, ...hints]}
        disabled={lock}
        onPick={pick}
      />
      <HintButton used={hintUsed} disabled={lock || lives.out} onUse={useHint} />
      <p className="text-sm font-semibold text-slate-300">Đã bán được {sold} đơn hàng!</p>
    </div>
  );
}
