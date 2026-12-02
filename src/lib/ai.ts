/*
 * The cloud half of the helper.
 *
 * The browser never holds a Z.AI key and never calls Z.AI directly. It submits
 * a typed job to Revercue's own API, which owns the one sequential GLM queue,
 * and polls the job so the interface can show the real state: waiting (with a
 * position), processing, completed, failed or cancelled.
 *
 * Everything here degrades to a thrown `CloudUnavailableError`, which the
 * caller turns into the deterministic editing rules. A missing key, a 429, a
 * timeout or an offline network never leaves the user with a dead button.
 */

import { api } from "../api/client";
import { ApiError } from "../types/api";
import type { HelperContext } from "./webllm";

export type AiJobState = "waiting" | "processing" | "completed" | "failed" | "cancelled";

export interface AiJobStatus {
  id: string;
  state: AiJobState;
  position?: number | null;
  ahead?: number | null;
  text?: string | null;
  model?: string | null;
  error?: { reason: string; message: string } | null;
}

export interface AiAvailability {
  configured: boolean;
  model: string;
  waiting: number;
  processing: number;
}

export type CloudFailureReason =
  | "not_configured"
  | "unavailable"
  | "rate_limited"
  | "timeout"
  | "cancelled"
  | "failed";

export class CloudUnavailableError extends Error {
  readonly reason: CloudFailureReason;
  readonly retryAfterSeconds?: number;

  constructor(reason: CloudFailureReason, message: string, retryAfterSeconds?: number) {
    super(message);
    this.name = "CloudUnavailableError";
    this.reason = reason;
    if (retryAfterSeconds !== undefined) this.retryAfterSeconds = retryAfterSeconds;
  }
}

interface StatusResponse {
  success?: boolean;
  ai?: { configured?: boolean; model?: string; queue?: { waiting?: number; processing?: number } };
}

interface JobResponse {
  success?: boolean;
  job?: {
    id?: string;
    state?: AiJobState;
    position?: number | null;
    ahead?: number | null;
    text?: string | null;
    model?: string | null;
    error?: { reason?: string; message?: string } | null;
  };
}

function readJob(response: JobResponse): AiJobStatus {
  const job = response.job ?? {};
  return {
    id: String(job.id ?? ""),
    state: (job.state ?? "failed") as AiJobState,
    position: job.position ?? null,
    ahead: job.ahead ?? null,
    text: job.text ?? null,
    model: job.model ?? null,
    error: job.error
      ? { reason: String(job.error.reason ?? "failed"), message: String(job.error.message ?? "") }
      : null,
  };
}

function failureFrom(error: unknown): CloudUnavailableError {
  if (error instanceof CloudUnavailableError) return error;
  if (error instanceof ApiError) {
    if (error.status === 503) {
      const notConfigured = error.code === "ai_not_configured";
      return new CloudUnavailableError(
        notConfigured ? "not_configured" : "unavailable",
        error.message || "The cloud helper is unavailable.",
      );
    }
    if (error.status === 429) {
      const retryAfter = Number((error.details as { retry_after_seconds?: unknown })?.retry_after_seconds);
      return new CloudUnavailableError(
        "rate_limited",
        error.message || "The AI queue is busy.",
        Number.isFinite(retryAfter) ? retryAfter : undefined,
      );
    }
    if (error.status === 0) {
      return new CloudUnavailableError("unavailable", "The network is unavailable.");
    }
  }
  return new CloudUnavailableError("failed", "The cloud helper could not complete the request.");
}

function abortError(): Error {
  return typeof DOMException !== "undefined"
    ? new DOMException("The request was cancelled.", "AbortError")
    : Object.assign(new Error("The request was cancelled."), { name: "AbortError" });
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError());
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Server status: whether a key is configured and how deep the queue is. */
export async function aiAvailability(): Promise<AiAvailability> {
  try {
    const response = await api.get<StatusResponse>("/api/ai/status");
    const ai = response.ai ?? {};
    return {
      configured: Boolean(ai.configured),
      model: String(ai.model ?? "glm-4.7-flash"),
      waiting: Number(ai.queue?.waiting ?? 0),
      processing: Number(ai.queue?.processing ?? 0),
    };
  } catch {
    return { configured: false, model: "glm-4.7-flash", waiting: 0, processing: 0 };
  }
}

function contextPayload(context?: HelperContext): Record<string, string> | undefined {
  if (!context) return undefined;
  const payload: Record<string, string> = {};
  const fields: (keyof HelperContext)[] = [
    "sectionTitle",
    "documentTitle",
    "clientName",
    "businessName",
    "industry",
    "service",
    "tone",
    "kind",
  ];
  for (const field of fields) {
    const value = context[field];
    if (typeof value === "string" && value.trim()) payload[field] = value.slice(0, 200);
  }
  return Object.keys(payload).length ? payload : undefined;
}

/** Submits a rewrite. Returns as soon as the job is queued. */
export async function submitRewrite(
  text: string,
  instruction: string,
  context?: HelperContext,
): Promise<AiJobStatus> {
  try {
    const response = await api.post<JobResponse>("/api/ai/jobs", {
      purpose: "rewrite",
      text,
      instruction,
      context: contextPayload(context),
    });
    return readJob(response);
  } catch (error) {
    throw failureFrom(error);
  }
}

export async function getAiJob(id: string): Promise<AiJobStatus> {
  try {
    const response = await api.get<JobResponse>(`/api/ai/jobs/${encodeURIComponent(id)}`);
    return readJob(response);
  } catch (error) {
    throw failureFrom(error);
  }
}

/** Best-effort cancellation; a request already sent to the provider cannot stop. */
export async function cancelAiJob(id: string): Promise<void> {
  try {
    await api.del<{ success?: boolean }>(`/api/ai/jobs/${encodeURIComponent(id)}`);
  } catch {
    /* the job will settle on its own */
  }
}

export interface CloudRewriteOptions {
  signal?: AbortSignal;
  /** Called on every queue transition, so the panel can show waiting/processing. */
  onState?: (state: AiJobStatus) => void;
  pollMs?: number;
  timeoutMs?: number;
}

export interface CloudRewriteResult {
  text: string;
  model: string;
  waitedMs: number;
}

/**
 * Submits a rewrite and polls until it finishes. Cancelling aborts the local
 * poll and asks the server to cancel; a queued job is removed, a running one is
 * allowed to finish rather than leaving a dangling provider request.
 */
export async function rewriteWithCloud(
  text: string,
  instruction: string,
  context?: HelperContext,
  options: CloudRewriteOptions = {},
): Promise<CloudRewriteResult> {
  const started = Date.now();
  const pollMs = Math.max(250, options.pollMs ?? 700);
  const timeoutMs = Math.max(5_000, options.timeoutMs ?? 90_000);
  const signal = options.signal;

  if (signal?.aborted) throw abortError();
  let job = await submitRewrite(text, instruction, context);
  options.onState?.(job);

  const deadline = started + timeoutMs;
  while (job.state === "waiting" || job.state === "processing") {
    if (Date.now() >= deadline) {
      await cancelAiJob(job.id);
      throw new CloudUnavailableError("timeout", "The cloud helper took too long to answer.");
    }
    try {
      await delay(pollMs, signal);
    } catch (error) {
      await cancelAiJob(job.id);
      throw error;
    }
    job = await getAiJob(job.id);
    options.onState?.(job);
  }

  if (job.state === "cancelled") {
    throw new CloudUnavailableError("cancelled", "The request was cancelled.");
  }
  if (job.state === "failed") {
    const reason = job.error?.reason ?? "failed";
    const mapped: CloudFailureReason =
      reason === "rate_limited" ? "rate_limited" : reason === "timeout" ? "timeout" : "unavailable";
    throw new CloudUnavailableError(mapped, job.error?.message || "The cloud helper failed.");
  }
  const rewritten = (job.text ?? "").trim();
  if (!rewritten) {
    throw new CloudUnavailableError("failed", "The cloud helper returned an empty answer.");
  }
  return { text: rewritten, model: job.model ?? "glm-4.7-flash", waitedMs: Date.now() - started };
}
