// Table rows, read for the two rules that lint cell prose (semicolon, fronted-opener).
//
// extractProse blanks every table row, because a cell is prose in fragments and the discourse tier
// misreads it (see markdown-prose.ts). A semicolon or a "What … is …" opener in a cell is still a
// sentence a reader meets, so these two rules read the rows themselves, from `doc.source` when the
// document was blanked and from `doc.text` otherwise.
//
// A row is a line opening with `|` (up to three spaces in), which is the definition markdown-prose.ts
// uses to blank it. Rows inside a fenced block are code, not tables, and are skipped.

import type { DocAnalysis, Span } from "../types.js";
import { markdownContext } from "../markdown.js";

export type TableCell = { span: Span }; // trimmed, pipes excluded
export type TableRow = {
  span: Span;
  cells: TableCell[];
  header: boolean; // the row directly above a `| --- |` separator
  separator: boolean; // the `| --- | :-: |` row itself
};

const ROW_RE = /^ {0,3}\|.*$/gm;
const SEPARATOR_RE = /^ {0,3}\|[\s:|-]+\|?\s*$/;

// The text the rules should read table rows from.
export const rowSource = (doc: DocAnalysis): string => doc.source ?? doc.text;

export function tableRows(doc: DocAnalysis): TableRow[] {
  const src = rowSource(doc);
  const fences = markdownContext(src).codeFences;
  const raw: Array<{ span: Span; line: string }> = [];
  for (const m of src.matchAll(ROW_RE)) {
    const span = { start: m.index!, end: m.index! + m[0].length };
    if (fences.some((f) => span.start >= f.start && span.start < f.end)) continue;
    raw.push({ span, line: m[0] });
  }
  return raw.map((r, i) => {
    const next = raw[i + 1];
    const adjacent = next !== undefined && src.slice(r.span.end, next.span.start).replace(/\r?\n/, "").trim() === "";
    return {
      span: r.span,
      cells: cellsOf(r.line, r.span.start),
      separator: SEPARATOR_RE.test(r.line) && /-/.test(r.line),
      header: adjacent && SEPARATOR_RE.test(next.line) && /-/.test(next.line) && !SEPARATOR_RE.test(r.line),
    };
  });
}

// Split on unescaped pipes. A pipe inside a code span still splits a cell in GitHub's markdown, so
// no span handling is needed here.
function cellsOf(line: string, base: number): TableCell[] {
  const cells: TableCell[] = [];
  let start = 0;
  const flush = (end: number): void => {
    let s = start, e = end;
    while (s < e && /\s/.test(line[s]!)) s++;
    while (e > s && /\s/.test(line[e - 1]!)) e--;
    if (e > s) cells.push({ span: { start: base + s, end: base + e } });
  };
  for (let i = 0; i < line.length; i++) {
    if (line[i] === "\\") { i++; continue; }
    if (line[i] === "|") { flush(i); start = i + 1; }
  }
  flush(line.length);
  return cells;
}

// Is `offset` inside a table row of `text`? Used to keep the prose scan off rows when the document
// was not blanked (the rows are still in `doc.text`), so a cell is read once, by the cell scan.
export function inTableRow(text: string, offset: number): boolean {
  const lineStart = text.lastIndexOf("\n", offset - 1) + 1;
  return /^ {0,3}\|/.test(text.slice(lineStart, lineStart + 4));
}

// Spans that are not prose even inside a sentence: inline code, bare and angle-bracket URLs, link
// targets, and character entities. A `;` or an opener inside one is not the author's punctuation.
const INERT: readonly RegExp[] = [
  /(`+)[^\n]*?\1/g,
  /<https?:\/\/[^>\s]+>|https?:\/\/\S+/g,
  /\]\([^)\s]*(?:\s+"[^"]*")?\)/g,
  /&(?:#\d+|#x[\da-f]+|[a-z][a-z\d]*);/gi,
];

export function inertSpans(text: string): Span[] {
  const out: Span[] = [];
  for (const re of INERT) for (const m of text.matchAll(re)) out.push({ start: m.index!, end: m.index! + m[0].length });
  return out;
}

export const inAny = (spans: readonly Span[], offset: number): boolean =>
  spans.some((s) => offset >= s.start && offset < s.end);
