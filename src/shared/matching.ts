/**
 * Folds a typed answer to a comparable key: case, spacing, punctuation,
 * diacritics (Latin and Arabic) and common Arabic letter variants don't count.
 */
export function normalizeAnswer(input: string): string {
  return input
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u064b-\u065f\u0670\u0640]/g, "")
    .replace(/[\u0622\u0623\u0625\u0671]/g, "\u0627")
    .replace(/\u0629/g, "\u0647")
    .replace(/\u0649/g, "\u064a")
    .replace(/\u0624/g, "\u0648")
    .replace(/\u0626/g, "\u064a")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

interface Matchable {
  text: string;
  alts: string[];
}

/** The index of the first answer the guess matches, or -1. */
export function matchAnswer(guess: string, answers: Matchable[]): number {
  const key = normalizeAnswer(guess);
  if (!key) return -1;
  return answers.findIndex((answer) =>
    [answer.text, ...answer.alts].some((v) => normalizeAnswer(v) === key),
  );
}
