import { useCallback, useEffect, useRef, useState } from 'react';
import { classPracticeTrouble, type ClassTroubleReport } from '../lib/classTrouble';
import { skillLabel } from '../lib/engagement/skills';
import { BODY, BTN_SECONDARY_PAPER } from '../lib/ui/tokens';

interface PracticeClass {
  id: string;
  name: string;
}

const INPUT =
  'w-full rounded-2xl border-2 border-sky-200 bg-sky-50 px-4 py-3 text-base font-bold text-sky-900 shadow-inner transition placeholder:font-normal placeholder:text-sky-400 focus:border-sky-400 focus:bg-white focus:outline-none focus:ring-4 focus:ring-sky-300/70';

const WINDOW_DAYS = 30;

function pctBadge(pct: number): string {
  return `inline-block min-w-12 rounded-full px-2 py-0.5 text-center font-bold ${
    pct >= 80 ? 'bg-emerald-100 text-emerald-700' : pct >= 50 ? 'bg-amber-100 text-amber-700' : 'bg-rose-100 text-rose-700'
  }`;
}

/**
 * CR-152 (edu-research W49 G2): "Điểm yếu của lớp" - which skills and
 * which bank questions the class misses most in free practice over the
 * trailing 30 days (IXL Trouble Spots / Azota cau-sai-nhieu parity).
 * Data scope is qb_attempt_events = bank-path answers only; the
 * coverage line says so instead of implying all practice.
 */
const LAST_CLASS_KEY = 'ea_trouble_class';

export default function ClassTroubleCard({ classes }: { classes: PracticeClass[] }) {
  const [classId, setClassId] = useState('');
  const [report, setReport] = useState<ClassTroubleReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const gen = useRef(0);
  const selectRef = useRef<HTMLSelectElement>(null);
  const retryRef = useRef<HTMLButtonElement>(null);

  const load = useCallback(async (cid: string) => {
    const g = ++gen.current;
    setError(null);
    if (!cid) { setReport(null); setLoading(false); return; }
    setLoading(true);
    const { data, error: err } = await classPracticeTrouble(cid, WINDOW_DAYS);
    if (g !== gen.current) return;
    setReport(data);
    setError(err);
    setLoading(false);
  }, []);

  useEffect(() => { void load(classId); }, [classId, load]);

  /* r278/r280: the retry button lives inside the error block - any
     retry outcome unmounts it mid-flight, dropping focus to body.
     After a retry-initiated load settles: error again -> focus the
     remounted retry button; anything else -> focus the picker. */
  const retried = useRef(false);
  useEffect(() => {
    if (!retried.current || loading) return;
    retried.current = false;
    (error ? retryRef : selectRef).current?.focus();
  }, [error, loading]);

  const retry = () => {
    retried.current = true;
    void load(classId);
  };

  /* CR-160 (edu-research W51 G3): daily-check pattern - a single-class
     teacher never touches the picker, a multi-class teacher reopens to
     the last class; a stored id that left the roster falls back to the
     placeholder. Runs once when the class list first arrives so a manual
     reset to the placeholder is not overridden. */
  const initialized = useRef(false);
  useEffect(() => {
    if (initialized.current || classes.length === 0) return;
    initialized.current = true;
    /* r276: Safari private/blocked storage throws on access - fail
       open to manual picking, same fail-open as engagement/store.ts. */
    let stored: string | null = null;
    try { stored = window.localStorage.getItem(LAST_CLASS_KEY); } catch { /* storage blocked */ }
    const remembered = stored && classes.some((c) => c.id === stored) ? stored : null;
    const initial = classes.length === 1 ? classes[0].id : remembered;
    if (initial) setClassId(initial);
  }, [classes]);

  const pick = (id: string) => {
    /* r281: a class change consumes the pending retry flag - the new
       pick-initiated load must not inherit the retry focus model. */
    retried.current = false;
    setClassId(id);
    try {
      if (id) window.localStorage.setItem(LAST_CLASS_KEY, id);
      else window.localStorage.removeItem(LAST_CLASS_KEY);
    } catch { /* storage blocked - remembering is best-effort */ }
  };

  return (
    <div className="mb-4 rounded-2xl bg-sky-50 p-4 ring-1 ring-sky-100" data-testid="class-trouble-card">
      <h3 className="mb-2 text-base font-bold text-sky-900">Điểm yếu của lớp ({WINDOW_DAYS} ngày)</h3>
      <select
        ref={selectRef}
        data-testid="trouble-class"
        aria-label="Chọn lớp"
        className={`${INPUT} mb-3`}
        value={classId}
        onChange={(e) => pick(e.target.value)}
      >
        <option value="">- chọn lớp -</option>
        {classes.map((c) => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </select>

      <div role="status" aria-live="polite" aria-atomic="true">
        {loading && <p className={BODY} data-testid="trouble-loading">Đang tải...</p>}
        {!loading && !error && report && (
          <p className={`${BODY} mb-3`} data-testid="trouble-coverage">
            {report.learnersWithEvents}/{report.roster} HS có dữ liệu - {report.events} câu trả lời -
            chỉ tính câu hỏi ngân hàng.
          </p>
        )}
      </div>
      {!loading && error && (
        <div role="alert" data-testid="trouble-error">
          <p className={`${BODY} text-rose-600`}>Không tải được báo cáo - thử lại nhé.</p>
          <button
            ref={retryRef}
            type="button"
            data-testid="trouble-retry"
            onClick={retry}
            className={`mt-2 ${BTN_SECONDARY_PAPER}`}
          >
            Thử lại
          </button>
        </div>
      )}

      {!loading && !error && report && (
        <>
          {report.skills.length === 0 && report.questions.length === 0 && (
            <p className={BODY} data-testid="trouble-empty">
              Chưa đủ dữ liệu - kỹ năng cần ít nhất 5 câu trả lời, câu hỏi cần 2 HS cùng sai.
            </p>
          )}

          {report.skills.length > 0 && (
            <div className="mb-4 overflow-x-auto" data-testid="trouble-skills">
              <h4 className="mb-1 text-sm font-bold text-sky-800">Kỹ năng cần luyện lại</h4>
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b-2 border-sky-100 text-sky-700">
                    <th className="py-2 pr-3">Kỹ năng</th>
                    <th className="py-2 pr-3">Tỉ lệ đúng</th>
                    <th className="py-2 pr-3">Sai</th>
                    <th className="py-2">HS cần hỗ trợ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-100">
                  {report.skills.map((s) => (
                    <tr key={`${s.subject}-${s.skill}`}>
                      <td className="py-2 pr-3 font-bold text-sky-900">{skillLabel(s.skill)}</td>
                      <td className="py-2 pr-3"><span className={pctBadge(s.accuracy)}>{s.accuracy}%</span></td>
                      <td className="py-2 pr-3">{s.wrong}/{s.attempts}</td>
                      <td className="py-2">
                        {s.learnersWeak > 0 ? `${s.learnersWeak} HS` : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {report.questions.length > 0 && (
            <div data-testid="trouble-questions">
              <h4 className="mb-1 text-sm font-bold text-sky-800">Câu sai nhiều nhất</h4>
              <ul className="flex flex-col gap-1.5">
                {report.questions.map((q) => (
                  <li key={q.questionId} className="rounded-xl bg-white/70 px-3 py-2 text-sm ring-1 ring-sky-100">
                    <span className="font-bold text-sky-900">{q.prompt}</span>
                    <span className="ml-2 text-sky-700">
                      {skillLabel(q.skill)} - sai {q.wrong}/{q.attempts} - {q.learnersMissed} HS
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
