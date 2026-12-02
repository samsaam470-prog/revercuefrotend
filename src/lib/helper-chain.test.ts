import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The provider chain: on-device model → cloud model → deterministic rules.
 *
 * The test runner has no WebGPU, so the on-device engine is simulated by the
 * module mock below. Each test imports a fresh copy of `webllm` so the cached
 * engine promise from a previous case cannot leak into the next one.
 */

const cloud = vi.hoisted(() => ({ rewriteWithCloud: vi.fn() }));
const engine = vi.hoisted(() => ({ create: vi.fn() }));

vi.mock("./ai", () => ({ rewriteWithCloud: cloud.rewriteWithCloud }));
vi.mock("@mlc-ai/web-llm", () => ({ CreateMLCEngine: engine.create }));

beforeEach(() => {
  vi.resetModules();
  cloud.rewriteWithCloud.mockReset();
  engine.create.mockReset();
  vi.unstubAllGlobals();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function webgpu() {
  vi.stubGlobal("navigator", { gpu: {} });
}

function engineReturning(content: string) {
  return {
    chat: { completions: { create: vi.fn(async () => ({ choices: [{ message: { content } }] })) } },
  };
}

describe("helper provider chain", () => {
  it("uses the on-device model when it is available", async () => {
    webgpu();
    engine.create.mockResolvedValue(engineReturning("On-device rewrite."));
    const { rewriteDetailed } = await import("./webllm");
    const outcome = await rewriteDetailed("we will do it", "make it formal");
    expect(outcome).toEqual({ text: "On-device rewrite.", provider: "on-device" });
    expect(cloud.rewriteWithCloud).not.toHaveBeenCalled();
  });

  it("uses the cloud model when the browser cannot run the on-device model", async () => {
    cloud.rewriteWithCloud.mockResolvedValue({ text: "Cloud rewrite.", model: "glm-4.7-flash", waitedMs: 12 });
    const { rewriteDetailed } = await import("./webllm");
    const outcome = await rewriteDetailed("we will do it", "make it formal");
    expect(outcome).toEqual({ text: "Cloud rewrite.", provider: "cloud" });
    expect(cloud.rewriteWithCloud).toHaveBeenCalledTimes(1);
  });

  it("falls through to the cloud model when on-device initialisation fails", async () => {
    webgpu();
    engine.create.mockRejectedValue(new Error("no WebGPU adapter"));
    cloud.rewriteWithCloud.mockResolvedValue({ text: "Cloud rewrite.", model: "glm-4.7-flash", waitedMs: 9 });
    const { rewriteDetailed } = await import("./webllm");
    const outcome = await rewriteDetailed("we will do it", "make it formal");
    expect(engine.create).toHaveBeenCalled();
    expect(outcome.provider).toBe("cloud");
  });

  it("falls through when the on-device model returns nothing", async () => {
    webgpu();
    engine.create.mockResolvedValue(engineReturning(""));
    cloud.rewriteWithCloud.mockResolvedValue({ text: "Cloud rewrite.", model: "glm-4.7-flash", waitedMs: 9 });
    const { rewriteDetailed } = await import("./webllm");
    const outcome = await rewriteDetailed("we will do it", "make it formal");
    expect(outcome.provider).toBe("cloud");
  });

  it("uses the deterministic rules when both AI providers fail", async () => {
    cloud.rewriteWithCloud.mockRejectedValue(new Error("offline"));
    const { rewriteDetailed } = await import("./webllm");
    const outcome = await rewriteDetailed("we will do the thing fast", "make it formal");
    expect(outcome.provider).toBe("rules");
    expect(outcome.text.length).toBeGreaterThan(0);
    expect(outcome.text).not.toBe("we will do the thing fast");
  });

  it("keeps the rules when the cloud is disabled, without calling it", async () => {
    const { rewriteDetailed } = await import("./webllm");
    const outcome = await rewriteDetailed("we will do the thing fast", "fix the grammar", undefined, {
      allowCloud: false,
    });
    expect(outcome.provider).toBe("rules");
    expect(cloud.rewriteWithCloud).not.toHaveBeenCalled();
  });

  it("lets a deliberate cancel stop the request instead of rewriting locally", async () => {
    cloud.rewriteWithCloud.mockRejectedValue(new DOMException("cancelled", "AbortError"));
    const { rewriteDetailed } = await import("./webllm");
    await expect(rewriteDetailed("we will do it", "make it formal")).rejects.toMatchObject({ name: "AbortError" });
  });

  it("passes the queue state through to the panel", async () => {
    const onCloudState = vi.fn();
    cloud.rewriteWithCloud.mockImplementation(async (_text, _instruction, _context, options) => {
      options.onState({ id: "job_1", state: "waiting", position: 2 });
      options.onState({ id: "job_1", state: "processing" });
      return { text: "Cloud rewrite.", model: "glm-4.7-flash", waitedMs: 5 };
    });
    const { rewriteDetailed } = await import("./webllm");
    await rewriteDetailed("we will do it", "make it formal", undefined, { onCloudState });
    expect(onCloudState.mock.calls.map(([state]) => state.state)).toEqual(["waiting", "processing"]);
  });
});
