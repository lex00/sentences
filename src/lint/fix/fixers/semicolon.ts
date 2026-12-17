// SEMICOLON SPLIT — the fix for rules/semicolon.ts (#57).
//
//   before   The token is valid; the request goes through.
//   after    The token is valid. The request goes through.
//
// Two repairs and nothing else: `;` becomes `.`, and the first letter of the next word is
// capitalised. Both are inside the edit grammar's repair invariant (types.ts), so the author's words
// are untouched and in order.
//
// The fixer answers null unless the split is clean, because a bad split is worse than the semicolon:
//
//   both halves lowered   the parser found a subject and a verb on each side. "the port second" is a
//                         fragment (the verb is gapped), "Recorded for TERMINATED" has no subject.
//                         Both stay as they are, for a person to turn into a colon or a rewrite.
//   three words a side    a two-word half is a label or a list item, which wants a colon.
//   one plain word next   a single space, then a lowercase word. "m80", "kubectl get" and "iOS" keep
//                         their case, so a half opening on an identifier is not split.
//   not in a table cell   a cell has no sentences to split.

import type { DocAnalysis, Finding } from "../../types.js";
import type { Fix } from "../types.js";
import { SEMICOLON_RULE_ID, unitsAround } from "../../rules/semicolon.js";
import { tableRows } from "../../rules/table-cells.js";

const MIN_WORDS = 3;

export function semicolonSplitFixer(finding: Finding, doc: DocAnalysis): Fix | null {
  if (finding.ruleId !== SEMICOLON_RULE_ID) return null;
  const at = finding.span.start;
  if (doc.text[at] !== ";" || finding.span.end !== at + 1) return null;
  if (tableRows(doc).some((r) => at >= r.span.start && at < r.span.end)) return null;

  const around = unitsAround(doc, at);
  if (!around) return null;
  const { before, after } = around;
  const lowered = (u: typeof before): boolean => u.outcome === "lowered" && (u.clauses?.length ?? 0) > 0;
  if (!lowered(before) || !lowered(after)) return null;
  if (before.words.length < MIN_WORDS || after.words.length < MIN_WORDS) return null;

  if (!/^ [a-z]+(?![\w'’-])/.test(doc.text.slice(at + 1, at + 40))) return null;
  if (after.span.start !== at + 2) return null;

  return {
    findingId: { ruleId: finding.ruleId, span: { ...finding.span } },
    edits: [
      { kind: "repair", span: { start: at, end: at + 1 }, replacement: "." },
      { kind: "repair", span: { start: at + 2, end: at + 3 }, replacement: doc.text[at + 2]!.toUpperCase() },
    ],
  };
}
