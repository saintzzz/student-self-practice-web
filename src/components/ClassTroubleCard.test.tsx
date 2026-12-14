import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, waitFor } from '@testing-library/react';
import ClassTroubleCard from './ClassTroubleCard';
import { classPracticeTrouble, type ClassTroubleReport } from '../lib/classTrouble';

vi.mock('../lib/classTrouble', () => ({
  classPracticeTrouble: vi.fn(async () => ({ data: null, error: null })),
}));

const CLASSES = [
  { id: 'c1', name: 'Lớp 3A' },
  { id: 'c2', name: 'Lớp 4B' },
];

const REPORT: ClassTroubleReport = {
  days: 30,
  roster: 12,
  learnersWithEvents: 9,
  events: 400,
  skills: [
    { skill: 'grammar-use-of-english', subject: 'english', attempts: 40, wrong: 18, accuracy: 55, learnersWeak: 3 },
  ],
  questions: [
    { questionId: 'q9', prompt: 'She ___ to school every day.', skill: 'grammar-use-of-english', attempts: 20, wrong: 12, learnersMissed: 4 },
  ],
};

const ok = (data: ClassTroubleReport) => ({ data, error: null });

describe('ClassTroubleCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it('does not fetch until a class is picked', () => {
    render(<ClassTroubleCard classes={CLASSES} />);
    expect(classPracticeTrouble).not.toHaveBeenCalled();
  });

  it('renders skills + most-missed questions for the picked class', async () => {
    vi.mocked(classPracticeTrouble).mockResolvedValue(ok(REPORT));
    const { getByTestId } = render(<ClassTroubleCard classes={CLASSES} />);
    fireEvent.change(getByTestId('trouble-class'), { target: { value: 'c1' } });
    await waitFor(() => expect(classPracticeTrouble).toHaveBeenCalledWith('c1', 30));
    await waitFor(() => expect(getByTestId('trouble-skills')).toBeTruthy());
    expect(getByTestId('trouble-coverage').textContent).toContain('9/12 HS');
    expect(getByTestId('trouble-skills').textContent).toContain('Ngữ pháp');
    expect(getByTestId('trouble-skills').textContent).toContain('55%');
    expect(getByTestId('trouble-questions').textContent).toContain('She ___ to school every day.');
    expect(getByTestId('trouble-questions').textContent).toContain('4 HS');
  });

  it('shows the honest empty state when data is thin', async () => {
    vi.mocked(classPracticeTrouble).mockResolvedValue(ok({ ...REPORT, skills: [], questions: [] }));
    const { getByTestId } = render(<ClassTroubleCard classes={CLASSES} />);
    fireEvent.change(getByTestId('trouble-class'), { target: { value: 'c2' } });
    await waitFor(() => expect(getByTestId('trouble-empty')).toBeTruthy());
  });

  it('shows an error state on RPC failure', async () => {
    vi.mocked(classPracticeTrouble).mockResolvedValue({ data: null, error: 'forbidden' });
    const { getByTestId } = render(<ClassTroubleCard classes={CLASSES} />);
    fireEvent.change(getByTestId('trouble-class'), { target: { value: 'c1' } });
    await waitFor(() => expect(getByTestId('trouble-error')).toBeTruthy());
  });

  it('CR-159 retry button re-runs the failed load', async () => {
    vi.mocked(classPracticeTrouble)
      .mockResolvedValueOnce({ data: null, error: 'forbidden' })
      .mockResolvedValue(ok(REPORT));
    const { getByTestId } = render(<ClassTroubleCard classes={CLASSES} />);
    fireEvent.change(getByTestId('trouble-class'), { target: { value: 'c1' } });
    await waitFor(() => expect(getByTestId('trouble-error')).toBeTruthy());

    fireEvent.click(getByTestId('trouble-retry'));
    await waitFor(() => expect(getByTestId('trouble-skills')).toBeTruthy());
    expect(classPracticeTrouble).toHaveBeenCalledTimes(2);
    expect(classPracticeTrouble).toHaveBeenLastCalledWith('c1', 30);
    // r279: retry success returns focus to the picker, never body.
    expect(document.activeElement).toBe(getByTestId('trouble-class'));
  });

  it('r279 a null/null retry outcome still returns focus to the picker', async () => {
    vi.mocked(classPracticeTrouble)
      .mockResolvedValueOnce({ data: null, error: 'forbidden' })
      .mockResolvedValue({ data: null, error: null });
    const { getByTestId, queryByTestId } = render(<ClassTroubleCard classes={CLASSES} />);
    fireEvent.change(getByTestId('trouble-class'), { target: { value: 'c1' } });
    await waitFor(() => expect(getByTestId('trouble-error')).toBeTruthy());

    fireEvent.click(getByTestId('trouble-retry'));
    await waitFor(() => expect(classPracticeTrouble).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(document.activeElement).toBe(getByTestId('trouble-class')));
    expect(queryByTestId('trouble-error')).toBeNull();
  });

  it('r280 error->error retry focuses the remounted retry button', async () => {
    vi.mocked(classPracticeTrouble).mockResolvedValue({ data: null, error: 'forbidden' });
    const { getByTestId } = render(<ClassTroubleCard classes={CLASSES} />);
    fireEvent.change(getByTestId('trouble-class'), { target: { value: 'c1' } });
    await waitFor(() => expect(getByTestId('trouble-error')).toBeTruthy());

    fireEvent.click(getByTestId('trouble-retry'));
    await waitFor(() => expect(classPracticeTrouble).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(document.activeElement).toBe(getByTestId('trouble-retry')));
  });

  it('CR-160 a single class auto-loads without touching the picker', async () => {
    vi.mocked(classPracticeTrouble).mockResolvedValue(ok(REPORT));
    render(<ClassTroubleCard classes={[CLASSES[0]]} />);
    await waitFor(() => expect(classPracticeTrouble).toHaveBeenCalledWith('c1', 30));
  });

  it('CR-160 restores the last picked class from localStorage', async () => {
    window.localStorage.setItem('ea_trouble_class', 'c2');
    vi.mocked(classPracticeTrouble).mockResolvedValue(ok(REPORT));
    render(<ClassTroubleCard classes={CLASSES} />);
    await waitFor(() => expect(classPracticeTrouble).toHaveBeenCalledWith('c2', 30));
  });

  it('CR-160 a stale stored id falls back to the placeholder', () => {
    window.localStorage.setItem('ea_trouble_class', 'deleted-class');
    render(<ClassTroubleCard classes={CLASSES} />);
    expect(classPracticeTrouble).not.toHaveBeenCalled();
  });

  it('CR-160 switching classes persists the new pick', async () => {
    vi.mocked(classPracticeTrouble).mockResolvedValue(ok(REPORT));
    const { getByTestId } = render(<ClassTroubleCard classes={CLASSES} />);
    fireEvent.change(getByTestId('trouble-class'), { target: { value: 'c2' } });
    await waitFor(() => expect(classPracticeTrouble).toHaveBeenCalledWith('c2', 30));
    expect(window.localStorage.getItem('ea_trouble_class')).toBe('c2');
  });
});
