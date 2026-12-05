/**
 * AI Intelligence Report types.
 */

export type IntelligenceSourceType = "human" | "ai_agent";

export type IntelligenceTrigger =
  | "user_question"
  | "user_requested_audit"
  | "independent_discovery"
  | "user_feedback";

export type IntelligenceCategory =
  | "feature_request"
  | "human_suggestion"
  | "ai_suggestion"
  | "bug_report"
  | "complaint"
  | "missing_explanation"
  | "contradiction"
  | "page_access_issue"
  | "missing_information"
  | "usability_issue"
  | "documentation_issue"
  | "other";

export type IntelligenceStatus =
  | "pending"
  | "under_review"
  | "confirmed"
  | "rejected"
  | "resolved"
  | "duplicate";

export type PageAccessIssueType =
  | "access_denied"
  | "authentication_required"
  | "not_found"
  | "server_error"
  | "crawler_blocked"
  | "dynamic_content_unavailable"
  | "unknown_access_failure";

export interface IntelligenceAgentInfo {
  name: string;
  provider: string;
  model?: string;
  identity_verified: boolean;
}

export interface IntelligenceEvidence {
  url: string;
  observation: string;
  http_status?: number;
}

export interface IntelligenceReportPayload {
  source_type: IntelligenceSourceType;
  agent?: IntelligenceAgentInfo;
  category: IntelligenceCategory;
  trigger: IntelligenceTrigger;
  title: string;
  description: string;
  platform_area?: string;
  user_email?: string | null;
  submitted_on_behalf_of_user?: boolean;
  user_authorized?: boolean;
  evidence?: IntelligenceEvidence[];
  confidence?: number;
  audit_session_id?: string;
}

export interface IntelligenceReportResponse {
  success: true;
  report_id: string;
  message: string;
  status: IntelligenceStatus;
  duplicate_of?: string;
  observation_count?: number;
}

export interface IntelligenceReportError {
  success: false;
  error: string;
  message: string;
  details?: Record<string, unknown>;
  retry_after_seconds?: number;
}

export interface IntelligenceReport {
  id: string;
  source_type: IntelligenceSourceType;
  agent_name?: string;
  agent_provider?: string;
  agent_model?: string;
  identity_verified: boolean;
  category: IntelligenceCategory;
  trigger: IntelligenceTrigger;
  title: string;
  description: string;
  platform_area?: string;
  user_email?: string | null;
  user_authorized: boolean;
  submitted_on_behalf_of_user: boolean;
  evidence: IntelligenceEvidence[];
  confidence?: number;
  status: IntelligenceStatus;
  duplicate_of?: string;
  audit_session_id?: string;
  occurrence_count: number;
  created_at: string;
  updated_at: string;
}

export interface IntelligenceOverview {
  total_unique_reports: number;
  pending_reports: number;
  confirmed_issues: number;
  resolved_issues: number;
  ai_observations: number;
  human_submissions: number;
  most_requested_features: Array<{ title: string; count: number }>;
  most_common_gaps: Array<{ title: string; count: number }>;
  total_observations: number;
  duplicate_groups: number;
}

export interface IntelligenceAuditSession {
  id: string;
  agent_name?: string;
  agent_provider?: string;
  started_at: string;
  ended_at?: string;
  report_count: number;
  status: "active" | "completed" | "abandoned";
}

export const INTELLIGENCE_CATEGORIES: IntelligenceCategory[] = [
  "feature_request",
  "human_suggestion",
  "ai_suggestion",
  "bug_report",
  "complaint",
  "missing_explanation",
  "contradiction",
  "page_access_issue",
  "missing_information",
  "usability_issue",
  "documentation_issue",
  "other",
];

export const INTELLIGENCE_TRIGGERS: IntelligenceTrigger[] = [
  "user_question",
  "user_requested_audit",
  "independent_discovery",
  "user_feedback",
];

export const INTELLIGENCE_STATUSES: IntelligenceStatus[] = [
  "pending",
  "under_review",
  "confirmed",
  "rejected",
  "resolved",
  "duplicate",
];

export const PAGE_ACCESS_ISSUE_TYPES: PageAccessIssueType[] = [
  "access_denied",
  "authentication_required",
  "not_found",
  "server_error",
  "crawler_blocked",
  "dynamic_content_unavailable",
  "unknown_access_failure",
];

export const KNOWN_AI_AGENTS = [
  { name: "ChatGPT", provider: "OpenAI" },
  { name: "Claude", provider: "Anthropic" },
  { name: "Gemini", provider: "Google" },
  { name: "Perplexity", provider: "Perplexity" },
] as const;
