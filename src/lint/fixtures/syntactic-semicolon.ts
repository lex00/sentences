// Fixtures for rules/semicolon.ts (semicolonRule) — the examples in issue #57.

import type { RuleFixtures } from "./types.js";

export const fixtures: RuleFixtures = {
  ruleId: "syntactic/semicolon",
  positives: [
    { text: "The token is checked first; the port second.", spanText: ";", note: "issue #57's first example" },
    { text: "The service restarts; the queue drains.", spanText: ";", note: "two whole clauses" },
    { text: "It handles three states: running; stopped; paused.", spanText: ";", nth: 1, note: "a list a colon already introduces" },
    {
      text: "| State | Meaning |\n| --- | --- |\n| Dead | Recorded for TERMINATED; the rest share it |",
      spanText: ";",
      note: "a table cell is prose to a reader",
    },
    { text: "## Setup; then run\n\nBody.", spanText: ";", note: "a heading is read too" },
  ],
  negatives: [
    { text: "Run `a; b` to chain the commands.", note: "inside an inline code span" },
    { text: "```\nset -e; run\n```\n\nBody text.", note: "inside a fenced block" },
    { text: "See https://example.com/a?x=1;y=2 for the query.", note: "inside a URL" },
    { text: "TL;DR: ship it.", note: "no space after the semicolon, so it is not punctuation" },
    { text: "Use &amp; and &lt; in the markup.", note: "a character entity" },
    { text: "The token is checked first. The port is checked second.", note: "already two sentences" },
  ],
};
