// SEMICOLON (#57) — a `;` in prose.
//
// "The token is checked first; the port second." / "Recorded for TERMINATED; the rest share it".
// A semicolon asks the reader to hold one clause open while the next arrives, and technical prose
// almost never needs it: two sentences say the same thing, and a list that follows is a colon's job.
// Counted by hand in one project's docs it came to about 55, which no density floor would have
// caught, so every one is a finding.
//
// --- what counts ---
//
// A `;` that is followed by whitespace or the end of the text. That one test is what keeps the
// punctuation of code out without a list of languages: `a;b`, `TL;DR`, `&amp;`, `for (i;j)`,
// `?a=1;b=2` all have no space after the semicolon. On top of it, spans that are not prose are
// skipped outright: fenced code, inline code, URLs, link targets, and character entities.
//
// Table cells are prose to a reader, and extractProse blanks them, so they are read from the
// unblanked source (see table-cells.ts). Headings are read: a heading with a semicolon is still one.
//
// --- the fix ---
//
// The fixer (fix/fixers/semicolon.ts) splits the sentence, but only when the split is clean: both
// halves are whole clauses the parser lowered, there is a single space after the `;`, and the next
// word is plain lowercase to capitalise. "the port second" is a fragment (the verb is gapped), so
// that one is left to a person, as is a table cell. Severity is low and does not move with the dial:
// the shape is one character, and there is no density to calibrate.

import type { DocAnalysis, Finding, Span, TropeRule, UnitAnalysis } from "../types.js";
import { markdownContext } from "../markdown.js";
import { inAny, inertSpans, inTableRow, tableRows } from "./table-cells.js";

export const SEMICOLON_RULE_ID = "syntactic/semicolon";

// Offsets of every prose `;` in `text` (a slice of a document, `base` being where it starts).
function semicolonsIn(text: string, base: number, skip: (abs: number) => boolean): number[] {
  const inert = inertSpans(text);
  const out: number[] = [];
  for (let i = text.indexOf(";"); i >= 0; i = text.indexOf(";", i + 1)) {
    if (i + 1 < text.length && !/\s/.test(text[i + 1]!)) continue; // code, TL;DR, an entity
    if (inAny(inert, i)) continue;
    if (skip(base + i)) continue;
    out.push(base + i);
  }
  return out;
}

export function findSemicolons(doc: DocAnalysis): { at: number; table: boolean }[] {
  const ctx = markdownContext(doc.text);
  const hits: { at: number; table: boolean }[] = [];

  // Prose, from the text the rules read. Rows still present in an unblanked text are left to the
  // cell scan below so a cell is not counted twice.
  const inFence = (abs: number): boolean => ctx.codeFences.some((f) => abs >= f.start && abs < f.end);
  for (const at of semicolonsIn(doc.text, 0, (abs) => inFence(abs) || inTableRow(doc.text, abs))) {
    hits.push({ at, table: false });
  }

  for (const row of tableRows(doc)) {
    if (row.separator) continue;
    const src = doc.source ?? doc.text;
    for (const cell of row.cells) {
      const slice = src.slice(cell.span.start, cell.span.end);
      for (const at of semicolonsIn(slice, cell.span.start, () => false)) hits.push({ at, table: true });
    }
  }
  return hits.sort((a, b) => a.at - b.at);
}

export const semicolonRule: TropeRule = {
  id: SEMICOLON_RULE_ID,
  name: "Semicolon in prose",
  tier: "syntactic",
  detect(doc: DocAnalysis): Finding[] {
    return findSemicolons(doc).map(({ at, table }) => ({
      ruleId: SEMICOLON_RULE_ID,
      span: { start: at, end: at + 1 },
      severity: "low",
      message: table ? "semicolon in a table cell" : "semicolon joining two clauses",
      explanation:
        "A semicolon makes the reader hold one clause open while the next arrives. Two sentences say the same " +
        "thing with a full stop between them, and when the second half is a list, a colon introduces it. " +
        "Split at the semicolon, or turn it into a colon.",
    }));
  },
};

// --- shared with the fixer ---

// The unit that ends just before `at` and the one that starts just after it, when there is a clean
// seam: nothing but whitespace between each unit and the semicolon.
export function unitsAround(doc: DocAnalysis, at: number): { before: UnitAnalysis; after: UnitAnalysis } | null {
  let before: UnitAnalysis | undefined;
  let after: UnitAnalysis | undefined;
  for (const u of doc.units) {
    // makeDoc folds the terminator into the unit it ends, readDocument leaves it in the gap.
    if (u.span.start < at && u.span.end <= at + 1) before = u;
    else if (!after && u.span.start > at) after = u;
  }
  if (!before || !after) return null;
  const gapBefore = doc.text.slice(before.span.end, at);
  const gapAfter = doc.text.slice(at + 1, after.span.start);
  if (gapBefore.trim() !== "" || gapAfter.trim() !== "") return null;
  return { before, after };
}

export type { Span };
