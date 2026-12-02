import { api } from "./client";
import type { Paginated } from "../types/api";
import type { VisualRequestPayload, VisualsResponse } from "../types/visuals";
import type { SectionGuidePayload } from "../lib/templates/guidance";
import type {
  Contract,
  DocContent,
  DocumentSummary,
  FormQuestion,
  Proposal,
} from "../types";

export interface PackageInput {
  name: string;
  price?: number;
  deliverables: string;
}

export interface RequirementPayload {
  client_id?: string;
  client_name?: string;
  client_email?: string;
  client_phone?: string;
  title?: string;
  industry?: string;
  service?: string;
  client_website?: string;
  own_website?: string;
  business_name?: string;
  problem?: string;
  target_audience?: string;
  cta?: string;
  sections?: string[];
  packages?: PackageInput[];
  currency?: string;
  timeline_length?: string;
  tone?: string;
  scroll_length?: string;
  faqs?: { question: string; answer: string }[];
  questions?: FormQuestion[];
}

export interface ExtractPayload {
  client_name?: string;
  client_website?: string;
  user_website?: string;
  business_name?: string;
  industry?: string;
  service?: string;
  problem?: string;
  target_audience?: string;
}

export interface ExtractNote {
  title: string;
  body: string;
  source?: string;
  /** `client` is first-hand research; `web`/`background` is context only. */
  kind?: "client" | "web" | "background";
}

export interface ResearchFacts {
  business_name?: string;
  value_prop?: string;
  key_points?: string[];
  location?: string;
  author_business_name?: string;
  author_description?: string;
  author_website?: string;
}

export interface OrganizePayload {
  client_name?: string;
  business_name?: string;
  business_website?: string;
  business_description?: string;
  industry?: string;
  service?: string;
  research: { notes: ExtractNote[]; facts?: ResearchFacts };
  sections: string[];
  tone: string;
  /** The template the author chose: it sets the structure and the intent. */
  template?: {
    id: string;
    name: string;
    type: "proposal" | "contract";
    category: string;
    audience: string;
    use_case: string;
    complexity: string;
    design: string;
    industry?: string;
    /** The template's own section guidance: the writer follows it. */
    section_guides?: SectionGuidePayload[];
    sections_meta?: {
      key: string;
      title: string;
      kind?: string;
      required?: boolean;
      /** The section's guidance archetype, so the organizer knows what it does. */
      archetype?: string;
    }[];
    generation?: {
      purpose: string;
      audience: string;
      industry_group: string;
      tone_notes: string;
      key_information: string[];
    };
  };
  document_type?: "proposal" | "contract";
  document: { blocks: unknown[] };
  /** The brief's first-hand content: preferred over generic research. */
  brief?: {
    problem?: string;
    target_audience?: string;
    timeline?: string;
    cta?: string;
    /** A contract's own scope clause. */
    scope?: string;
    /** Contract details the author supplied, so a section is not flagged as missing them. */
    payment_terms?: string;
    parties?: string;
    revisions?: string;
    cancellation?: string;
    jurisdiction?: string;
    packages?: { name: string; price?: number; deliverables?: string }[];
  };
}

/** @deprecated Use VisualRequestPayload from types/visuals. */
export interface VisualRequest extends Omit<VisualRequestPayload, "type"> {
  type: string;
  kind?: string;
}

export const proposalsApi = {
  list: (query: { status?: string; page?: number; limit?: number } = {}) =>
    api.get<Paginated<DocumentSummary>>("/api/proposals", { query }),

  draft: (body: RequirementPayload) =>
    api.post<{ success: true; id: string; status: string; client_id?: string }>(
      "/api/proposals/draft",
      body,
    ),

  get: (id: string) => api.get<{ proposal: Proposal }>(`/api/proposals/${id}`),

  update: (id: string, body: Partial<Proposal> & { content?: DocContent }) =>
    api.patch<{ success: true; updated_at?: string }>(`/api/proposals/${id}`, body),

  publish: (id: string) =>
    api.post<{ success: true; public_id: string; url: string }>(`/api/proposals/${id}/publish`),

  duplicate: (id: string, client_id?: string) =>
    api.post<{ success: true; id: string; status: string }>(`/api/proposals/${id}/duplicate`, {
      client_id,
    }),

  archive: (id: string) =>
    api.post<{ success: true; status: string; archive_deletion_date?: string }>(
      `/api/proposals/${id}/archive`,
    ),

  unarchive: (id: string) =>
    api.post<{ success: true; status: string }>(`/api/proposals/${id}/unarchive`),

  share: (id: string, channel: string) =>
    api.post<{ success: true }>(`/api/proposals/${id}/share`, { channel }),

  password: (id: string, body: { password: string } | { remove: true }) =>
    api.post<{ success: true; password_protected: boolean; count?: string }>(
      `/api/proposals/${id}/password`,
      body,
    ),

  remove: (id: string) => api.del<{ success: true }>(`/api/proposals/${id}`),

  pdf: (id: string) => api.get<Blob>(`/api/proposals/${id}/pdf`, { raw: true }),
};

/* Layer 1 (the research), Layer 3 (the pattern fix) and Layer 4 (the assets). */
export const pipelineApi = {
  extract: (body: ExtractPayload) =>
    api.post<{
      success?: boolean;
      notes?: ExtractNote[];
      images?: string[];
      result?: {
        notes?: ExtractNote[];
        images?: string[];
        business_name?: string;
        value_prop?: string;
        key_points?: string[];
        location?: string | null;
        author_business_name?: string;
        author_description?: string;
        author_website?: string;
      };
    }>("/api/extract", body),

  organize: (body: OrganizePayload) =>
    api.post<{
      success?: boolean;
      sections?: Record<string, string>;
      result?: {
        suggested_faqs?: { question?: string; answer?: string }[];
        suggested_packages?: { name?: string; price?: number; deliverables?: string; description?: string }[];
        learned_structure?: { sections?: string[] };
        organized_sections?: Record<string, string>;
        tone?: string;
      };
      /**
       * The organizer's visual plan, already anchored to block ids. Charts and
       * diagrams carry real data; images are existing research assets.
       */
      visual_requests?: unknown;
      provenance?: {
        source: "deterministic_patterns" | "glm_organized";
        client_specific_notes: number;
        background_notes: number;
        missing_information?: string[];
        section_checks?: {
          key: string;
          title: string;
          status: "complete" | "needs_information" | "review";
          missing: string[];
          notes: string[];
        }[];
        quality?: { complete: number; needs_information: number; review: number; repeated: string[] };
        warnings: string[];
        bot?: {
          used_glm: boolean;
          model: string | null;
          fallback_reason: string | null;
          placements: { sectionKey: string; afterBlockId: string; type: string; query: string; reason: string }[];
          removed_claims: string[];
          missing: string[];
          queue_waited_ms: number | null;
          notes: string[];
        };
      };
    }>("/api/organize", body),

  visuals: (body: { document: unknown; requests: VisualRequestPayload[] }) =>
    api.post<VisualsResponse>("/api/organize/visuals", body),

  extractVisuals: (body: { requests: VisualRequest[] }) =>
    api.post<{ success: true; assets: unknown[] }>("/api/extract/visuals", body),
};

export type { Contract };
