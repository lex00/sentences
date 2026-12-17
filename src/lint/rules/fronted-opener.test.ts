import { describe, it, expect } from "vitest";
import { makeDoc } from "../stub-doc.js";
import { buildDocAnalysis } from "../build-doc.js";
import { lintDocument } from "../run.js";
import { RULES, getRule } from "../registry.js";
import { frontedOpenerRule, FRONTED_OPENER_RULE_ID } from "./fronted-opener.js";

const fire = (text: string) => frontedOpenerRule.detect(makeDoc(text));
const spans = (text: string) => fire(text).map((f) => text.slice(f.span.start, f.span.end));

describe("syntactic/fronted-opener — the issue's examples", () => {
  it.each([
    ["What m80 does not do is fetch the artifact.", "What"],
    ["That is why the subset checks members.", "That is"],
    ["Where the docs and the model disagree, m80 follows the model.", "Where"],
    ["Why the default is 8080: the port is free on most hosts.", "Why"],
    ["Whether the lease renews depends on the clock.", "Whether"],
    ["How the result is cached is covered below.", "How"],
  ])("flags %j", (text, span) => {
    expect(spans(text)).toEqual([span]);
  });

  it("names the pattern in the finding", () => {
    expect(fire("What m80 does not do is fetch the artifact.")[0]!.message).toContain("WH-clause");
    expect(fire("That is why the subset checks members.")[0]!.message).toContain("demonstrative");
  });

  it("offers no automatic fix", async () => {
    const { FIXERS } = await import("../fix/registry.js");
    expect(FIXERS[FRONTED_OPENER_RULE_ID]).toBeUndefined();
  });
});

describe("syntactic/fronted-opener — where a sentence starts", () => {
  it("reads the second sentence of a paragraph", () => {
    expect(spans("The check runs once. What it caches is the result.")).toEqual(["What"]);
  });
  it("reads list items", () => {
    expect(spans("- What the server does is listen.\n- It also logs.")).toEqual(["What"]);
    expect(spans("1. That is why the check runs.")).toEqual(["That is"]);
  });
  it("does not read after a colon or semicolon, which are mid-sentence", () => {
    expect(spans("The rule is simple: what you write is what runs.")).toEqual([]);
    expect(spans("The check runs; what it caches is the result.")).toEqual([]);
  });
  it("reads bold and quoted openers", () => {
    expect(spans("**What** the server does is listen.")).toEqual(["What"]);
  });
  it("works through the real document builder, with the same span", () => {
    const text = "The check runs once. What it caches is the result.";
    expect(frontedOpenerRule.detect(buildDocAnalysis(text)).map((f) => f.span)).toEqual(fire(text).map((f) => f.span));
  });
});

describe("syntactic/fronted-opener — exemptions", () => {
  it("lets a real question through", () => {
    expect(fire("What does the lease cover in practice?")).toEqual([]);
    expect(fire("What is a lease? A timed claim.")).toEqual([]);
  });
  it("lets a heading through", () => {
    expect(fire("## What the server does when it starts\n\nIt listens.")).toEqual([]);
  });
  it("lets a short label through", () => {
    expect(fire("- How it works\n- Why it matters")).toEqual([]);
  });
  it("lets an ordinary demonstrative subject through", () => {
    expect(fire("The first was fine. That said, the second was not.")).toEqual([]);
    expect(fire("This is a new plan for the team.")).toEqual([]);
    expect(fire("That way, the check can be skipped.")).toEqual([]);
  });
  it("lets a wh-word inside the sentence through", () => {
    expect(fire("The server decides where the file goes.")).toEqual([]);
  });
  it("lets fenced code through", () => {
    expect(fire("```\nWhat is this in a code block here\n```\n")).toEqual([]);
  });
});

describe("syntactic/fronted-opener — table cells", () => {
  const table = "| Field | Meaning |\n| --- | --- |\n| port | What the server listens on at start |\n";
  it("reads a body cell", () => {
    expect(spans(table)).toEqual(["What"]);
  });
  it("skips the header row", () => {
    expect(fire("| What the field is | Notes |\n| --- | --- |\n| port | the listener |\n")).toEqual([]);
  });
  it("still reads cells when markdown mode blanks the table out of the text", () => {
    const report = lintDocument(table, { markdown: true, rules: [frontedOpenerRule] });
    expect(report.findings.map((f) => table.slice(f.span.start, f.span.end))).toEqual(["What"]);
  });
});

describe("syntactic/fronted-opener — registration", () => {
  it("is in the registry, so destink_rules lists it", () => {
    expect(getRule(FRONTED_OPENER_RULE_ID, RULES)).toBe(frontedOpenerRule);
  });
});
