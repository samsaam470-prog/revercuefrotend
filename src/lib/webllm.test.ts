import { describe, expect, it } from "vitest";
import {
  describeContext,
  helperAvailable,
  localMessage,
  localMissingAdvice,
  localRewrite,
  localSummary,
  rewrite,
  suggestMessage,
  summarize,
  type HelperContext,
} from "./webllm";

const context: HelperContext = {
  sectionTitle: "Investment",
  clientName: "Northwind Trading",
  businessName: "Studio Nine",
  industry: "Retail",
  service: "a marketing website",
  tone: "formal",
  kind: "proposal",
};

/**
 * These tests exercise the deterministic layer. The browser engine needs
 * WebGPU, which a test runner does not have, so `rewrite` must fall back rather
 * than fail. That fallback is the behaviour the editor depends on.
 */
describe("helper context", () => {
  it("describes the document without inventing anything", () => {
    expect(describeContext(undefined)).toBe("");
    expect(describeContext(context)).toContain("Northwind Trading");
    expect(describeContext(context)).toContain("Investment");
    expect(describeContext({ kind: "contract" })).toContain("contract");
  });

  it("reports when this environment cannot run the model", () => {
    // No navigator.gpu in the test runner: the helper is unavailable, and the
    // editor is expected to say so instead of spinning.
    expect(helperAvailable()).toBe(false);
  });
});

describe("deterministic rewriting", () => {
  it("formalises contractions", () => {
    const result = localRewrite("We can't start yet. It's blocked.", "make it formal");
    expect(result).toContain("cannot");
    expect(result).toContain("It is");
    expect(result).not.toContain("can't");
  });

  it("shortens without losing the meaning", () => {
    const result = localRewrite(
      "In order to make sure that the work is very clearly understood, we will basically review it just before the start.",
      "make it concise",
    );
    expect(result.length).toBeLessThan(
      "In order to make sure that the work is very clearly understood, we will basically review it just before the start.".length,
    );
    expect(result.toLowerCase()).not.toContain("basically");
  });

  it("fixes capitalisation and the final full stop", () => {
    const result = localRewrite("the proposal covers the agreed scope", "fix the grammar");
    expect(result).toBe("The proposal covers the agreed scope.");
  });

  it("makes a passage specific to the client and the service", () => {
    const result = localRewrite("This project helps the client grow.", "make it more client-specific", context);
    expect(result).toContain("Northwind Trading");
    expect(result.toLowerCase()).toContain("a marketing website");
    expect(result.toLowerCase()).not.toContain("this project");
  });

  it("ties a passage to the industry without adding a claim", () => {
    const result = localRewrite("The plan covers the agreed stages.", "make it industry-specific", context);
    expect(result.toLowerCase()).toContain("retail");
    expect(result).not.toMatch(/\d/);
  });

  it("keeps the plain behaviour when no context is supplied", () => {
    const result = localRewrite("this project helps the client grow", "make it formal");
    expect(result).toBe("This project helps the client grow.");
  });

  it("never introduces a number or a price", () => {
    const source = "The proposal covers the agreed scope and the agreed fee.";
    for (const instruction of [
      "make it formal",
      "make it friendly",
      "make it concise",
      "expand",
      "simplify",
      "change the wording",
      "make it more client-specific",
      "make it industry-specific",
    ]) {
      const result = localRewrite(source, instruction, context);
      expect(result, instruction).not.toMatch(/[$£€]\s?\d/);
      expect(result, instruction).not.toMatch(/\b\d{2,}\b/);
    }
  });

  it("suggests the information a section is missing", () => {
    const advice = localMissingAdvice(context);
    expect(advice.toLowerCase()).toContain("investment");
    expect(advice).toContain("the agreed timeline");
    expect(localMissingAdvice({ kind: "contract" }).toLowerCase()).toContain("governing law");
  });
});

describe("fallbacks for actions that used to fail silently", () => {
  it("drafts a client message from the record itself", () => {
    const record = "Sent the proposal on Monday.\nThe client asked for a call.\nWe will call on Thursday.";
    const message = localMessage(record);
    expect(message).toContain("Sent the proposal on Monday");
    expect(message).toContain("We will call on Thursday");
    expect(message).not.toMatch(/\d{4,}/);
  });

  it("summarises only sentences that already exist", async () => {
    const text = "The proposal was sent on Monday. The client reviewed it with their team. A call is booked for Thursday.";
    const summary = localSummary(text);
    const summarySource = await summarize(text);
    expect(summary.length).toBeGreaterThan(10);
    for (const sentence of summary.split(/(?<=[.!?])\s+/)) {
      expect(text).toContain(sentence.replace(/[.!?]$/, ""));
    }
    // With no engine, summarize() still answers instead of returning "".
    expect(summarySource.length).toBeGreaterThan(10);
  });

  it("returns a usable message when the model is unavailable", async () => {
    const message = await suggestMessage("Sent the proposal on Monday. A call is booked for Thursday.");
    expect(message.length).toBeGreaterThan(20);
    expect(message).toContain("Sent the proposal on Monday");
  });

  it("falls back to the local rewrite instead of an empty result", async () => {
    const local = localRewrite("We can't start yet.", "make it formal");
    const result = await rewrite("We can't start yet.", "make it formal");
    expect(result).toBe(local);
    expect(result.length).toBeGreaterThan(0);
  });
});
