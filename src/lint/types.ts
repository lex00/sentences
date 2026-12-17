// Shared contracts for the de-stink linter (epic #28, step 0). Types only — no runtime code.
// Wave-1 modules build against these interfaces in parallel:
//   #7/#8  document splitter + parser-agnostic document path (produces DocUnit)
//   #9     analyzeDocument with source char offsets (produces DocAnalysis)
//   #10    copular/negation query helpers over the Clause IR (consumes Clause)
//   #11    TropeRule engine + runner (consumes DocAnalysis, produces Finding)

import type { Strictness } from "./strictness.js";
import type { Clause } from "../ir.js";
import type { Tree } from "../ptb.js";

// A half-open [start, end) character range into the ORIGINAL source text. For any span,
// text.slice(span.start, span.end) is the exact surface form — contractions, curly quotes and all.
export type Span = { start: number; end: number };

// One split unit of the document and what happened when we tried to parse + lower it.
// Fragments are data, not failures: verbless units ("Not a bug.") are the strongest trope signal.
export type UnitOutcome = "lowered" | "fragment" | "unparseable";

export type DocUnit = {
  unit: string; // the unit's raw text, exactly as sliced from the source
  span: Span; // where the unit sits in the original text
  outcome: UnitOutcome;
  clauses?: Clause[]; // present iff outcome === "lowered"
  reason?: string; // why lowering failed: the lower error message, or a root label like FRAG / no-VP
};

// A word with its source offsets. `text` is the SOURCE surface form for the span; tokenization may
// have normalized it (e.g. "won't" -> "wo" + "n't" as two entries mapping into one source word).
export type WordSpan = { text: string; span: Span; pos?: string };

// Per-unit analysis: the DocUnit outcome plus whatever the parse produced.
export type UnitAnalysis = DocUnit & {
  tree?: Tree; // constituency parse (fine POS tags at the leaves), when one was obtained
  words: WordSpan[]; // the unit's words in order, each mapped to source offsets
};

// The whole document, analyzed. Rules see all units in document order so cross-sentence patterns
// (anaphora, the reframe) and density thresholds are first-class.
export type DocAnalysis = {
  text: string; // the text the rules read: the original input, or extractProse's blanked copy of it
  // The document as the caller wrote it, set only when `text` is the blanked copy (lintDocument with
  // `markdown`). Same length as `text`, so one span indexes both. A rule that needs what blanking
  // removed reads it here: table cells are prose to a reader and noise to most rules, so they are
  // blanked from `text` and the two rules that do lint cells (semicolon, fronted-opener) read them
  // from `source`. Absent means `text` is already the original.
  source?: string;
  units: UnitAnalysis[];
};

export type TropeTier = "lexical" | "syntactic" | "formatting" | "discourse";

// "candidate" marks structurally-narrowed suspects a rule can't confirm without semantics
// (e.g. false ranges, #19); the scorer weighs them below confirmed findings.
export type Severity = "candidate" | "low" | "medium" | "high";

export type Finding = {
  ruleId: string;
  span: Span; // the primary offending span in the original text
  severity: Severity;
  message: string; // names the pattern, briefly
  explanation: string; // teaches it — why this reads as a tell, in the free.ts hint-writing voice
};

// A trope rule: a predicate over the whole document that returns located findings.
// Same shape as the game's Condition with the polarity flipped.
//
// `strictness` is the dial in strictness.ts: it moves density floors and severities, never what
// counts as the shape. The parameter is optional because most rules have no density component and
// behave identically at every level — those ignore it, and a rule that reads it says so in its own
// header. The engine always passes a value; only a hand-written test ever omits it.
export type TropeRule = {
  id: string;
  name: string;
  tier: TropeTier;
  detect(doc: DocAnalysis, strictness?: Strictness): Finding[];
};
