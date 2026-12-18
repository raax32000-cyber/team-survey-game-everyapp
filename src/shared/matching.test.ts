import { describe, expect, it } from "vitest";
import { matchAnswer, normalizeAnswer } from "./matching";

const answers = [
  { text: "Have a barbecue", alts: ["bbq"] },
  { text: "Café", alts: [] },
  { text: "قهوة", alts: ["كوفي"] },
];

describe("matchAnswer", () => {
  it("ignores case, spacing and punctuation", () => {
    expect(matchAnswer("  HAVE a   barbecue!! ", answers)).toBe(0);
  });
  it("accepts alternative spellings", () => {
    expect(matchAnswer("B.B.Q", answers)).toBe(0);
    expect(matchAnswer("كوفي", answers)).toBe(2);
  });
  it("ignores diacritics and Arabic letter variants", () => {
    expect(matchAnswer("cafe", answers)).toBe(1);
    expect(matchAnswer("قَهْوَه", answers)).toBe(2);
    expect(normalizeAnswer("أحمد")).toBe(normalizeAnswer("احمد"));
    expect(normalizeAnswer("مستشفى")).toBe(normalizeAnswer("مستشفي"));
  });
  it("misses on anything else", () => {
    expect(matchAnswer("tea", answers)).toBe(-1);
    expect(matchAnswer("   ", answers)).toBe(-1);
  });
});
