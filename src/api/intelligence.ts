import { api } from "./client";
import type {
  IntelligenceReportPayload,
  IntelligenceReportResponse,
  IntelligenceReportError,
  IntelligenceOverview,
  IntelligenceReport,
  IntelligenceAuditSession,
  IntelligenceStatus,
  IntelligenceCategory,
  IntelligenceTrigger,
  IntelligenceSourceType,
} from "../types/intelligence";

export const intelligenceApi = {
  /** Submit a new intelligence report. Returns report ID on success. */
  report: (body: IntelligenceReportPayload) =>
    api.post<IntelligenceReportResponse | IntelligenceReportError>(
      "/api/intelligence/report",
      body,
      { suppressUnauthorized: true },
    ),

  /** List intelligence reports (admin only). */
  list: (query: {
    status?: IntelligenceStatus;
    category?: IntelligenceCategory;
    source_type?: IntelligenceSourceType;
    trigger?: IntelligenceTrigger;
    page?: number;
    limit?: number;
  } = {}) =>
    api.get<{ data: IntelligenceReport[]; pagination: { page: number; limit: number; total: number; total_pages: number } }>(
      "/api/admin/intelligence",
      { query },
    ),

  /** Get a single intelligence report (admin only). */
  get: (id: string) =>
    api.get<IntelligenceReport>(`/api/admin/intelligence/${id}`),

  /** Update report status (admin only). */
  updateStatus: (id: string, status: IntelligenceStatus, notes?: string) =>
    api.patch<{ success: true }>(`/api/admin/intelligence/${id}/status`, { status, notes }),

  /** Merge reports (admin only). */
  merge: (primaryId: string, duplicateIds: string[]) =>
    api.post<{ success: true }>(`/api/admin/intelligence/${primaryId}/merge`, { duplicate_ids: duplicateIds }),

  /** Get intelligence overview (admin only). */
  overview: () => api.get<IntelligenceOverview>("/api/admin/intelligence/overview"),

  /** List audit sessions (admin only). */
  auditSessions: (query: { status?: string; page?: number; limit?: number } = {}) =>
    api.get<{ data: IntelligenceAuditSession[]; pagination: { page: number; limit: number; total: number; total_pages: number } }>(
      "/api/admin/intelligence/audit-sessions",
      { query },
    ),

  /** Create an audit session. */
  createAuditSession: (body: { agent_name?: string; agent_provider?: string }) =>
    api.post<{ success: true; session_id: string }>("/api/intelligence/audit-session", body, { suppressUnauthorized: true }),

  /** Complete an audit session. */
  completeAuditSession: (sessionId: string) =>
    api.post<{ success: true }>(`/api/intelligence/audit-session/${sessionId}/complete`, {}, { suppressUnauthorized: true }),
};

export default intelligenceApi;
