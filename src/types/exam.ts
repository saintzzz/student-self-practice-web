import type { Question } from './index';

/**
 * CR-24 - IOE-style exam question kinds. These types only exist in the
 * Thi thử (mock exam) flow - they are deliberately kept out of the
 * practice `Question` union so self-practice rounds are untouched.
 * Every kind carries `explanation` for the post-submit answer review.
 */

/**
 * CR-102 - bank-scored marker. The fetch RPCs strip `answer` and
 * `explanation_vi` from every row (server-side scoring is the moat), so
 * a bank-sourced question starts with placeholder answer fields plus a
 * `bankId`. Once `practice.score_bank_attempts` resolves the attempt the
 * question object is hydrated in place: `bankVerdict` holds the verdict,
 * `explanation` and the kind's answer fields hold the disclosed key.
 * `isExamAnswerCorrect` / `examCorrectAnswerText` branch on `bankId`
 * first, so the placeholders can never silently score.
 */
export interface BankScored {
  /** qb_questions.id - present only on bank-sourced, keyless questions. */
  bankId?: string;
  /** Server verdict for the recorded attempt (undefined = unresolved). */
  bankVerdict?: boolean;
  /**
   * Oracle-provided display text for the correct answer. Returned even
   * for skipped questions (the structured key is not), so the review
   * sheet can render it without hydrating real answer fields.
   */
  bankCorrectText?: string;
  /**
   * CR-104 - display-index -> original-bank-index permutation applied to
   * index-MCQ options at map time. The bank's stored choice order skews
   * the correct answer toward index 0 (~30-39%), so options are shuffled
   * deterministically per row id; this map lets `examAnswerToWire` send
   * the ORIGINAL index the oracle grades against.
   */
  bankOptionOrder?: readonly number[];
  /**
   * CR-106 - the student tapped "Dạy tôi" on this row: the skill lesson
   * was disclosed server-side and `practice.taught_marks` holds the
   * (account_id, question_id) mark, so the row is attempted-not-scored
   * in every result and never re-serves to this account. Set client-side
   * by the teach action or by hydrateBankQuestion's server 'taught' flag.
   */
  bankTaught?: boolean;
  /**
   * CR-137 - misconception rationale for the wrong option the student
   * picked, disclosed by the oracle only after the attempt is scored.
   * Never carries the correct answer - it explains the chosen distractor.
   */
  distractorFeedback?: string;
  /**
   * CR-155 - the adaptive fetch flagged this row as a spaced retry: its
   * variant-group was missed 1-30 days ago and never corrected since.
   * The session interleaves it and the sheet labels it "Ôn lại" so the
   * re-ask is honest, not ghostly.
   */
  bankResurface?: boolean;
}

/** Sắp xếp lại câu: tap scrambled tiles in order to rebuild `sentence`. */
export interface WordOrderQuestion extends BankScored {
  id: string;
  topicId: string;
  kind: 'word-order';
  /** The correct sentence, e.g. "I can see a cat." */
  sentence: string;
  /** Display tokens in scrambled order (never the correct order). */
  tiles: readonly string[];
  explanation: string;
  /** CR-58: canonical qb skill taxonomy when the item came from the V6
   *  bank - precise per-subject key for skill stats + coach drills. */
  bankSkill?: string;
}

/**
 * Tìm từ phát âm khác: 4 words, exactly one does not share the others'
 * sound on `dimension` (rhyme family, initial sound, or final sound).
 */
export interface OddPronunciationQuestion {
  id: string;
  topicId: string;
  kind: 'odd-pronunciation';
  dimension: 'rhyme' | 'initial' | 'final';
  options: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

/** Điền chữ còn thiếu: "There are two big __dows." -> type "win". */
export interface MissingLetterQuestion {
  id: string;
  topicId: string;
  kind: 'missing-letter';
  /** The full correct word (feedback + answer). */
  word: string;
  wordId: string;
  /** The word rendered with the missing run shown as "___". */
  maskedWord: string;
  /** The letters the student must type, e.g. "win". */
  missing: string;
  /** Full sentence context shown above the word. */
  sentence: string;
  displaySentence: string;
  explanation: string;
}

/** Đọc hiểu Đúng/Sai: short passage + statement -> True/False. */
export interface TrueFalseQuestion extends BankScored {
  id: string;
  topicId: string;
  kind: 'true-false-reading';
  passage: string;
  statement: string;
  answer: boolean;
  explanation: string;
  bankSkill?: string;
}

/** Grammar MCQ: "Lien ___ lunch at 11:30." -> has. */
export interface GrammarMcqQuestion extends BankScored {
  id: string;
  topicId: string;
  kind: 'grammar-mcq';
  /** Sentence with the blank rendered as "___". */
  prompt: string;
  options: readonly [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  /**
   * CR-33 - optional self-hosted illustration/prompt image (harvested
   * Violympic items). Rendered above the prompt when present.
   */
  imageUrl?: string;
  /**
   * CR-33 - when every option is an image rather than text, these are
   * rendered inside the option buttons instead of `options` text.
   * Must be the same length/order as `options`.
   */
  optionImages?: readonly [string, string, string, string];
  /**
   * CR-48 - V6 listening items: canonical transcript spoken via TTS.
   * When present the prompt is a placeholder and a listen button is
   * rendered instead of leaking the spoken text on screen.
   */
  transcript?: string;
  /**
   * CR-51 - V6 reading-comprehension items: the passage the prompt
   * refers to ("Read the passage. ..."), rendered above the prompt.
   */
  passage?: string;
  /**
   * CR-144 - per-option "tại sao sai" hint for locally generated MCQs
   * (khoa học misconception distractors), keyed by option TEXT so it
   * survives the seeded option shuffle. Resolved at answer time into
   * `verdict.feedback`; bank rows get the equivalent from the oracle's
   * `distractorFeedback` instead.
   */
  optionFeedback?: Record<string, string>;
  bankSkill?: string;
}

/**
 * Free-text answer: math ("Five times nine minus ___ equals
 * thirty-four." -> "11"/"eleven") and science fills. `accept` lists every
 * acceptable spelling (e.g. digits AND the English word form).
 */
export interface TextAnswerQuestion extends BankScored {
  id: string;
  topicId: string;
  kind: 'text-answer';
  /** Full correct sentence (shown in review). */
  sentence: string;
  /** Sentence with the answer rendered as "___". */
  displaySentence: string;
  /** All accepted answers, compared case-insensitive trimmed. */
  accept: readonly string[];
  explanation: string;
  /** CR-33 - optional self-hosted question illustration. */
  imageUrl?: string;
  bankSkill?: string;
}

export type ExamOnlyQuestion =
  | WordOrderQuestion
  | OddPronunciationQuestion
  | MissingLetterQuestion
  | TrueFalseQuestion
  | GrammarMcqQuestion
  | TextAnswerQuestion;

/** An exam may draw from both practice kinds and exam-only kinds. */
export type ExamQuestion = Question | ExamOnlyQuestion;

/** CR-128: 'math-vi' = Toán tiếng Việt (SGK track); 'math' stays
 *  math-in-English for the English exam ecosystem. */
export type ExamProgramId = 'english' | 'math' | 'science' | 'math-vi';
