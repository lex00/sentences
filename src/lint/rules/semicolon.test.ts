import { describe, it, expect } from "vitest";
import { buildDocAnalysis } from "../build-doc.js";
import { makeDoc } from "../stub-doc.js";
import { lintDocument } from "../run.js";
import { fixLoop } from "../fix/loop.js";
import { defaultProvider } from "../fix/registry.js";
import { RULES, getRule } from "../registry.js";
import { semicolonRule, SEMICOLON_RULE_ID } from "./semicolon.js";

const fire = (text: string) => semicolonRule.detect(makeDoc(text));
const offsets = (text: string) => fire(text).map((f) => f.span.start);
const fixed = (text: string) =>
  fixLoop([semicolonRule], text, defaultProvider, { analyze: buildDocAnalysis }).text;

describe("syntactic/semicolon — what it flags", () => {
  it("locates the semicolon itself", () => {
    const text = "The token is checked first; the port second.";
    const [f] = fire(text);
    expect(text.slice(f!.span.start, f!.span.end)).toBe(";");
    expect(f!.ruleId).toBe(SEMICOLON_RULE_ID);
  });

  it("flags every semicolon, not a density of them", () => {
    expect(fire("One; two. Three; four. Five; six.")).toHaveLength(3);
  });

  it("flags one in a table cell", () => {
    const text = "| State | Meaning |\n| --- | --- |\n| Dead | Recorded for TERMINATED; the rest share it |";
    const found = fire(text);
    expect(found).toHaveLength(1);
    expect(found[0]!.message).toContain("table cell");
  });

  it.each([
    ["inline code", "Run `a; b` to chain the commands."],
    ["a fenced block", "```sh\nset -e; run\n```\n"],
    ["a URL", "See https://example.com/a?x=1;y=2 now."],
    ["a table's code cell", "| Command | Effect |\n| --- | --- |\n| `a; b` | Chains two commands |"],
    ["TL;DR", "TL;DR is the first line."],
    ["an entity", "Write &amp; and &lt; in markup."],
  ])("leaves %s alone", (_n, text) => {
    expect(offsets(text)).toEqual([]);
  });
});

describe("syntactic/semicolon — through lintDocument with markdown on", () => {
  const md = "Prose here.\n\n| State | Meaning |\n| --- | --- |\n| Dead | Recorded for TERMINATED; the rest share it |\n\nThe token is checked first; the port second.\n";
  it("still sees table cells, which extractProse blanks", () => {
    const report = lintDocument(md, { markdown: true, rules: [semicolonRule] });
    expect(report.findings.map((f) => md.slice(f.span.start, f.span.end))).toEqual([";", ";"]);
  });

  it("does not see the semicolons in code spans or fences", () => {
    const text = "Use `a; b` here.\n\n```\nx; y\n```\n";
    expect(lintDocument(text, { markdown: true, rules: [semicolonRule] }).findings).toEqual([]);
  });
});

describe("syntactic/semicolon — the fix", () => {
  it("splits two whole clauses into two sentences", () => {
    expect(fixed("The token is valid; the request goes through.")).toBe("The token is valid. The request goes through.");
  });

  it("leaves a gapped second half for a person", () => {
    const text = "The token is checked first; the port second.";
    expect(fixed(text)).toBe(text);
  });

  it("leaves a half with no subject for a person", () => {
    const text = "Recorded for TERMINATED; the rest share it.";
    expect(fixed(text)).toBe(text);
  });

  it("does not capitalise an identifier", () => {
    const text = "The token is valid; m80 checks the port next.";
    expect(fixed(text)).toBe(text);
  });

  it("does not touch a table cell", () => {
    const text = "| A | B |\n| --- | --- |\n| x | The token is valid; the request goes through |\n";
    expect(fixed(text)).toBe(text);
  });
});

describe("syntactic/semicolon — registration", () => {
  it("is in the registry, so destink_rules lists it", () => {
    expect(getRule(SEMICOLON_RULE_ID, RULES)).toBe(semicolonRule);
  });
});
