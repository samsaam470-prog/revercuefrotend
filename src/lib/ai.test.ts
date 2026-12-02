import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../types/api";

vi.mock("../api/client", () => ({
  api: { get: vi.fn(), post: vi.fn(), del: vi.fn() },
}));

import { api } from "../api/client";
import {
  CloudUnavailableError,
  aiAvailability,
  rewriteWithCloud,
  submitRewrite,
} from "./ai";

const post = vi.mocked(api.post);
const get = vi.mocked(api.get);
const del = vi.mocked(api.del);

beforeEach(() => {
  post.mockReset();
  get.mockReset();
  del.mockReset();
  del.mockResolvedValue({ success: true } as never);
});

describe("cloud helper client", () => {
  it("submits a typed rewrite job and reports the queue position", async () => {
    post.mockResolvedValue({ success: true, job: { id: "job_1", state: "waiting", position: 2, ahead: 1 } });
    const job = await submitRewrite("We will do the thing.", "make it formal", { sectionTitle: "Approach" });
    expect(job).toMatchObject({ id: "job_1", state: "waiting", position: 2 });
    const [path, body] = post.mock.calls[0];
    expect(path).toBe("/api/ai/jobs");
    expect(body).toMatchObject({ purpose: "rewrite", text: "We will do the thing.", instruction: "make it formal" });
    expect((body as { context?: unknown }).context).toEqual({ sectionTitle: "Approach" });
  });

  it("polls through waiting and processing before returning the text", async () => {
    post.mockResolvedValue({ job: { id: "job_2", state: "waiting", position: 1 } });
    get
      .mockResolvedValueOnce({ job: { id: "job_2", state: "waiting", position: 1 } })
      .mockResolvedValueOnce({ job: { id: "job_2", state: "processing" } })
      .mockResolvedValueOnce({
        job: { id: "job_2", state: "completed", text: "We will deliver the work efficiently.", model: "glm-4.7-flash" },
      });
    const states: string[] = [];
    const result = await rewriteWithCloud("we will do it fast", "make it formal", undefined, {
      pollMs: 250,
      onState: (state) => states.push(state.state),
    });
    expect(result.text).toBe("We will deliver the work efficiently.");
    expect(result.model).toBe("glm-4.7-flash");
    expect(states).toEqual(["waiting", "waiting", "processing", "completed"]);
    expect(get).toHaveBeenCalledTimes(3);
  });

  it("reports a missing server configuration instead of pretending to work", async () => {
    post.mockRejectedValue(
      new ApiError(503, "ai_not_configured", "The cloud AI model is not configured on this deployment."),
    );
    await expect(rewriteWithCloud("text", "improve")).rejects.toMatchObject({
      name: "CloudUnavailableError",
      reason: "not_configured",
    });
  });

  it("maps a provider rate limit to a retryable failure", async () => {
    post.mockResolvedValue({ job: { id: "job_3", state: "waiting" } });
    get.mockResolvedValue({
      job: {
        id: "job_3",
        state: "failed",
        error: { reason: "rate_limited", message: "overloaded" },
      },
    });
    const failure = await rewriteWithCloud("text", "improve", undefined, { pollMs: 250 }).catch(
      (error: unknown) => error,
    );
    expect(failure).toBeInstanceOf(CloudUnavailableError);
    expect((failure as CloudUnavailableError).reason).toBe("rate_limited");
  });

  it("cancels the server job when the user aborts", async () => {
    post.mockResolvedValue({ job: { id: "job_4", state: "waiting" } });
    get.mockResolvedValue({ job: { id: "job_4", state: "waiting" } });
    const controller = new AbortController();
    const pending = rewriteWithCloud("text", "improve", undefined, {
      pollMs: 250,
      signal: controller.signal,
    });
    await new Promise((resolve) => setTimeout(resolve, 10));
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(del).toHaveBeenCalledWith("/api/ai/jobs/job_4");
  });

  it("reports availability from the server, and fails closed when it cannot ask", async () => {
    get.mockResolvedValueOnce({
      success: true,
      ai: { configured: true, model: "glm-4.7-flash", queue: { waiting: 1, processing: 1 } },
    });
    await expect(aiAvailability()).resolves.toEqual({
      configured: true,
      model: "glm-4.7-flash",
      waiting: 1,
      processing: 1,
    });
    get.mockRejectedValueOnce(new ApiError(0, "network_error", "offline"));
    await expect(aiAvailability()).resolves.toMatchObject({ configured: false });
  });
});
