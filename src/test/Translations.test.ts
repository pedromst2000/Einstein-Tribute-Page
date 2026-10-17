import { describe, expect, it } from "vitest";
import en from "../i18n/locales/en.json";
import es from "../i18n/locales/es.json";
import pt from "../i18n/locales/pt.json";
import fr from "../i18n/locales/fr.json";
import de from "../i18n/locales/de.json";
import it_ from "../i18n/locales/it.json";
import data from "../data/data.json";
import { PAPERS } from "../data/papers";

type Tree = { [key: string]: unknown };

const LOCALES: Record<string, Tree> = { es, pt, fr, de, it: it_ };

/** Every leaf of a translation tree, as "a.b.c" → value */
const leaves = (tree: unknown, prefix = ""): Map<string, unknown> => {
  const result = new Map<string, unknown>();
  if (Array.isArray(tree)) {
    result.set(prefix, tree);
    return result;
  }
  if (tree && typeof tree === "object") {
    for (const [key, value] of Object.entries(tree)) {
      leaves(value, prefix ? `${prefix}.${key}` : key).forEach((v, k) =>
        result.set(k, v),
      );
    }
    return result;
  }
  result.set(prefix, tree);
  return result;
};

const english = leaves(en);

describe("Translations", () => {
  it.each(Object.keys(LOCALES))(
    "%s has exactly the same keys as English",
    (lang) => {
      const keys = [...leaves(LOCALES[lang]).keys()].sort();
      expect(keys).toEqual([...english.keys()].sort());
    },
  );

  it.each(["en", ...Object.keys(LOCALES)])(
    "%s has no empty texts, and lists as long as in English",
    (lang) => {
      const tree = lang === "en" ? en : LOCALES[lang];
      leaves(tree).forEach((value, key) => {
        if (Array.isArray(value)) {
          expect(value.length, key).toBe(
            (english.get(key) as unknown[]).length,
          );
          value.forEach((item) =>
            expect(String(item).trim(), key).not.toBe(""),
          );
        } else {
          expect(String(value).trim(), key).not.toBe("");
        }
      });
    },
  );

  it("translates every timeline milestone and every exhibit", () => {
    for (const tree of [en, ...Object.values(LOCALES)]) {
      const all = leaves(tree);
      for (const { year } of data.events) {
        expect(all.get(`timeline.events.${year}.title`)).toBeTruthy();
        expect(all.get(`timeline.events.${year}.description`)).toBeTruthy();
      }
      for (const { key } of PAPERS) {
        expect(all.get(`papers.items.${key}.title`)).toBeTruthy();
        expect(all.get(`papers.items.${key}.idea`)).toBeTruthy();
        expect(all.get(`papers.items.${key}.note`)).toBeTruthy();
      }
    }
  });

  it("leaves the quotation marks of the Nobel motivation to the page", () => {
    for (const tree of [en, ...Object.values(LOCALES)]) {
      const motivation = String(leaves(tree).get("epilogue.nobel.motivation"));
      expect(motivation).not.toMatch(/["“”«»„]/);
    }
  });

  it("keeps the timeline in chronological order with unique years", () => {
    const years = data.events.map(({ year }) => year);
    expect(years).toEqual([...years].sort((a, b) => a - b));
    expect(new Set(years).size).toBe(years.length);
  });
});
