// FRONTED OPENER (#57) — a sentence, list item or table cell that opens on a WH-clause or a bare
// demonstrative.
//
//   What m80 does not do is fetch the artifact.      pseudo-cleft: the subject is a whole clause
//   Where the docs and the model disagree, m80 …     fronted relative: the point waits for the comma
//   Why the default is 8080: …                       a fronted clause with the answer after the colon
//   That is why the subset checks members.           a demonstrative standing in for the last sentence
//
// In each the subject arrives late, or the sentence leans on the one before it. "m80 does not fetch
// the artifact." and "The subset checks members because …" say the same thing from the front.
//
// --- detection ---
//
// The first word of a sentence-initial unit, after any list marker, quote or emphasis mark:
//
//   what, where, why, whether, how    fires, when the unit has at least four words
//   that                              any sentence opening on it: "That is why …", "That line means …"
//                                     (not the idioms "That said", "That way", "That is, …")
//   this + a copula + a lead          "This is why", "This is how", "This is the reason"; a bare
//                                     "This is a new plan" is an ordinary sentence and stays quiet
//
// The lint path (buildDocAnalysis) carries no constituency tree today, and the rule-based parse is
// too coarse to give an SBAR or WHNP first constituent reliably (it leaves "What m80 does not do is
// fetch the artifact" without one), so the test is the opening token and the tree is not consulted.
// For these words the opening token is the first constituent: nothing can precede them inside the
// sentence.
//
// A unit is sentence-initial when the text before it holds a `.`, `!`, `?` or a line break, and not
// when only a `;` or `:` does: "Note: what follows" and "x; where y" are mid-sentence. Table cells
// are read from the unblanked source (table-cells.ts), each cell as its own sentence.
//
// --- exempt ---
//
//   questions     a unit ending in `?`: "What is a lease?" is a real question, not a fronted clause
//   headings      "## How it works" is a title; so is a table's header row
//   short units   under four words is a label ("How it works", "Why?")
//   code          fenced blocks, and a unit that opens on a code span
//
// No auto-fix: the rewrite puts a different subject first, which is the author's call. The finding
// names the pattern and spans the opening words. Severity is low and does not move with the dial.

import type { DocAnalysis, Finding, Span, TropeRule } from "../types.js";
import { markdownContext, kindAt } from "../markdown.js";
import { tableRows } from "./table-cells.js";

export const FRONTED_OPENER_RULE_ID = "syntactic/fronted-opener";

const WH = new Set(["what", "where", "why", "whether", "how"]);
const THAT_IDIOMS = new Set(["said", "way", "being", "aside", "might", "may", "could", "would"]);
const COPULA = new Set(["is", "was", "are", "were", "isn't", "wasn't", "isn’t", "wasn’t"]);
// What a copula must lead into for "This is …" to be the opener this rule means.
const THE_REASON = new Set(["reason", "point", "idea", "difference", "problem", "catch"]);
const LEADS_INTO = new Set(["why", "how", "what", "where", "when", "because", "who", "whether", "the"]);
const MIN_WORDS = 4;

// Everything that can sit in front of a sentence's first word without being part of it: a list or
// blockquote marker, emphasis, quotes, an opening bracket.
const LEAD = /^(?:[>\s]*(?:(?:[-*+•▪◦]|\d+[.)])\s+)?)?[*_"'“‘(\[]*/;

export type Opener = { span: Span; kind: "wh" | "demonstrative"; text: string };

// The opener at the start of `text` (a unit or a cell), or null. `base` is its offset in the doc.
export function openerOf(text: string, base: number): Opener | null {
  const lead = LEAD.exec(text)![0].length;
  const rest = text.slice(lead);
  const words = [...rest.matchAll(/[\p{L}\p{N}]+(?:['‘’ʼ-][\p{L}\p{N}]+)*/gu)];
  if (words.length < MIN_WORDS || words[0]!.index !== 0) return null;
  if (/\?[\s"'”’)*_]*$/.test(rest)) return null;

  const first = words[0]![0].toLowerCase();
  const second = words[1]?.[0].toLowerCase();
  const at = base + lead;
  if (WH.has(first)) return { kind: "wh", span: { start: at, end: at + first.length }, text: words[0]![0] };
  const third = words[2]?.[0].toLowerCase();
  const end = (i: number): number => at + words[i]!.index! + words[i]![0].length;

  // "That" opening a sentence points back at the sentence before it: "That line means …", "That run
  // passes …", "That is the service's naming". The idioms that merely open on the word are exempt.
  if (first === "that" || first === "that's" || first === "that’s") {
    if (second !== undefined && THAT_IDIOMS.has(second)) return null;
    if (second === "is" && /^\s*is\s*,/i.test(rest.slice(words[0]![0].length))) return null; // "That is, …"
    const to = second !== undefined && COPULA.has(second) ? end(1) : end(0);
    return { kind: "demonstrative", span: { start: at, end: to }, text: rest.slice(0, to - at) };
  }
  // "This" opens far too many ordinary sentences to flag alone ("This is a new plan"). It is the
  // opener this rule means only when it hands the reader a pointer and then the reason.
  if (first === "this" && second && COPULA.has(second) && third && LEADS_INTO.has(third)) {
    if (third === "the" && !THE_REASON.has(words[3]?.[0].toLowerCase() ?? "")) return null;
    return { kind: "demonstrative", span: { start: at, end: end(1) }, text: rest.slice(0, end(1) - at) };
  }
  return null;
}

// Does a sentence begin at unit `i`? See the header: a `.`/`!`/`?` or a line break before it, and
// not only a `;` or `:`.
function startsSentence(doc: DocAnalysis, i: number): boolean {
  if (i === 0) return true;
  const prev = doc.units[i - 1]!;
  const seg = doc.text.slice(Math.max(0, prev.span.end - 1), doc.units[i]!.span.start);
  return /[.!?\n]/.test(seg);
}

export const frontedOpenerRule: TropeRule = {
  id: FRONTED_OPENER_RULE_ID,
  name: "Fronted WH-clause or demonstrative opener",
  tier: "syntactic",
  detect(doc: DocAnalysis): Finding[] {
    const ctx = markdownContext(doc.text);
    const hits: Opener[] = [];

    doc.units.forEach((u, i) => {
      const kind = kindAt(ctx, u.span.start);
      if (kind === "heading" || kind === "codeFence") return;
      if (/^ {0,3}\|/.test(doc.text.slice(doc.text.lastIndexOf("\n", u.span.start - 1) + 1, u.span.start + 1))) return;
      if (!startsSentence(doc, i)) return;
      const o = openerOf(doc.text.slice(u.span.start, u.span.end + (doc.text[u.span.end] === "?" ? 1 : 0)), u.span.start);
      if (o) hits.push(o);
    });

    const src = doc.source ?? doc.text;
    for (const row of tableRows(doc)) {
      if (row.separator || row.header) continue;
      for (const cell of row.cells) {
        const o = openerOf(src.slice(cell.span.start, cell.span.end), cell.span.start);
        if (o) hits.push(o);
      }
    }

    return hits
      .sort((a, b) => a.span.start - b.span.start)
      .map((o) => ({
        ruleId: FRONTED_OPENER_RULE_ID,
        span: o.span,
        severity: "low" as const,
        message:
          o.kind === "wh"
            ? `“${o.text} …” — a fronted WH-clause: the subject arrives late`
            : `“${o.text} …” — a demonstrative opener that leans on the sentence before`,
        explanation:
          o.kind === "wh"
            ? "A sentence that opens on what, where, why, whether or how makes the reader hold a whole clause before " +
              "the point arrives (“What m80 does not do is fetch the artifact”). Put the subject first and say it " +
              "directly (“m80 does not fetch the artifact”)."
            : "“That is …” and “This is …” point back at the previous sentence instead of saying what they mean, so " +
              "the sentence cannot be read alone. Name the thing, or fold the sentence into the one before it.",
      }));
  },
};
