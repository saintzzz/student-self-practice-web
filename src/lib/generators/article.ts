/**
 * Content audit 2026-10: the article must follow the SOUND, not the letter.
 * 'u'/'eu' words with a /ju:/ onset ("unicorn", "euro") and 'one'/'once'
 * take "a"; silent-h words ("hour", "honest") take "an". Bank words that
 * would misfire are additionally routed away via WORD_ID_OVERRIDES in
 * listeningSentenceFillBlank - this table protects any future word that
 * lands in an article-bearing class.
 */
const VOWEL_LETTERS = new Set(['a', 'e', 'i', 'o', 'u']);
const ARTICLE_A_WORDS = new Set(['one', 'once', 'unicorn', 'uniform', 'university', 'user', 'ukelele', 'euro', 'eucalyptus', 'ufo']);
const ARTICLE_AN_WORDS = new Set(['hour', 'honest', 'honor', 'heir', 'hourglass', 'x-ray', 'xray']);

export function article(word: string): 'a' | 'an' {
  const full = word.trim().toLowerCase();
  if (ARTICLE_A_WORDS.has(full)) return 'a';
  if (ARTICLE_AN_WORDS.has(full)) return 'an';
  const token = full.split(/[\s-]/)[0]!;
  if (ARTICLE_A_WORDS.has(token)) return 'a';
  if (ARTICLE_AN_WORDS.has(token)) return 'an';
  const firstLetter = token.charAt(0);
  return VOWEL_LETTERS.has(firstLetter) ? 'an' : 'a';
}
