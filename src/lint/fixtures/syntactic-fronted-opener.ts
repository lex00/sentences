// Fixtures for rules/fronted-opener.ts (frontedOpenerRule) — the examples in issue #57.

import type { RuleFixtures } from "./types.js";

export const fixtures: RuleFixtures = {
  ruleId: "syntactic/fronted-opener",
  positives: [
    { text: "What m80 does not do is fetch the artifact.", spanText: "What", note: "pseudo-cleft" },
    { text: "That is why the subset checks members.", spanText: "That is", note: "demonstrative opener" },
    { text: "Where the docs and the model disagree, m80 follows the model.", spanText: "Where", note: "fronted relative" },
    { text: "Why the default is 8080: the port is free on most hosts.", spanText: "Why" },
    { text: "Whether the lease renews depends on the clock.", spanText: "Whether" },
    { text: "The check runs once. How the result is cached is covered below.", spanText: "How", note: "second sentence" },
    { text: "- That is why the default behaviour is cautious.", spanText: "That is", note: "list item" },
    { text: "That's because the lease expired before the renewal.", spanText: "That's" },
    { text: "That line means the operator passed its startup gate.", spanText: "That", note: "demonstrative plus noun leaning on the line before" },
    { text: "That the check runs once matters little to anyone.", spanText: "That", note: "fronted that-clause" },
    { text: "This is how the subset checks its members.", spanText: "This is" },
    {
      text: "| Field | Meaning |\n| --- | --- |\n| port | What the server listens on at start |",
      spanText: "What",
      note: "table cell",
    },
  ],
  negatives: [
    { text: "What is a lease, and who grants it?", note: "a real question" },
    { text: "This is a new plan for the team.", note: "'This is' with its own predicate" },
    { text: "## How it works\n\nThe check runs once.", note: "a heading" },
    { text: "The check ran first. That way, it can be skipped.", note: "an idiom that opens on 'That'" },
    { text: "The check ran first. That is, the port comes second.", note: "'that is' as 'i.e.'" },
    { text: "Note: what follows is optional reading.", note: "after a colon the sentence has already begun" },
    { text: "The server decides where the file goes.", note: "a wh-word inside the sentence, not opening it" },
    { text: "How it works.", note: "a four-word floor: shorter than that is a label" },
    { text: "```\nWhat is this in a code block\n```\n\nBody text.", note: "fenced code" },
  ],
};
