import type { Block } from "../../types";

export type TemplateType = "proposal" | "contract";

/** The visual family a template belongs to. Families share page settings. */
export type DesignFamily =
  | "modern-corporate"
  | "minimal-professional"
  | "premium-consulting"
  | "creative-agency"
  | "technology"
  | "editorial"
  | "institutional"
  | "engineering"
  | "legal";

export type TemplateComplexity = "simple" | "standard" | "detailed";

/* ------------------------------------------------ section guidance types */

/** The visual kinds the pipeline and the renderer can actually deliver. */
export type TemplateVisualType = "image" | "icon" | "chart" | "diagram" | "svg";

/** The categories of information a finished section must carry. */
export type SectionExpectation = "amount" | "dates" | "steps" | "facts" | "obligations" | "names";

/** What kind of work a section does, inferred from its key. */
export type SectionArchetype =
  | "opening"
  | "problem"
  | "solution"
  | "scope"
  | "deliverables"
  | "process"
  | "schedule"
  | "commercial"
  | "legal"
  | "governance"
  | "research"
  | "risk"
  | "outcome"
  | "action"
  | "signature";

/** A brief field a section cannot be written honestly without. */
export interface SectionRequirement {
  field: string;
  label: string;
}

/** What the generation engine is told about a section's visuals. */
export interface SectionVisualGuide {
  /** Visual kinds that genuinely help this section. Empty means text-first. */
  allowed: TemplateVisualType[];
  preferred?: TemplateVisualType;
  purpose?: string;
  placement?: "after_opening" | "after_list" | "end";
  /** Charts may only be drawn from numbers the author supplied. */
  requires_real_data?: boolean;
  /** The visual must be built from this client's information, never invented. */
  requires_client_data?: boolean;
  attribution_required?: boolean;
}

/** What the generation engine is told to write in a section. */
export interface SectionWritingGuide {
  /** What the finished section must explain, in one sentence. */
  objective: string;
  /** The information it should use. */
  include: string[];
  /** The information it must never invent. */
  avoid: string[];
  detail: "brief" | "standard" | "detailed";
}

/** What makes a section complete, and what it may never fabricate. */
export interface SectionValidationGuide {
  min_length: number;
  expects: SectionExpectation[];
  never_invent: string[];
}

/**
 * Everything the generation engine, the visual planner and the quality checks
 * need to know about one section. Built from the template's own metadata, so a
 * section called "Integration plan" is planned like a technical diagram rather
 * than being missed because it is not called "process".
 */
export interface SectionGuide {
  key: string;
  title: string;
  /** Why the section exists. */
  purpose: string;
  required: boolean;
  /** May be dropped when the information is genuinely unavailable. */
  omittable: boolean;
  writing: SectionWritingGuide;
  visual: SectionVisualGuide;
  validation: SectionValidationGuide;
  requires: SectionRequirement[];
}

/** The template-level brief the generator works from. */
export interface TemplateGeneration {
  purpose: string;
  audience: string;
  /** Coarse industry family, used to pick industry-specific visuals. */
  industry_group: string;
  tone_notes: string;
  key_information: string[];
}

/**
 * How a section appears on the page. Every kind maps to a block type the
 * canvas, the renderer and the PDF export already understand.
 */
export type SectionKind =
  | "paragraph"
  | "list"
  | "deliverables"
  | "timeline"
  | "pricing"
  | "pricing_table"
  | "terms"
  | "signature";

export interface TemplateSection {
  /** The heading the client reads. */
  title: string;
  /**
   * The pipeline key for this section. It is also the placeholder that receives
   * the written copy, so it must equal the normalised title.
   */
  key: string;
  kind?: SectionKind;
  /** Item text for list, timeline and terms sections. `{{tokens}}` allowed. */
  items?: string[];
  /** Representative copy used only in the picker's preview. */
  sample?: string;
  /** Optional overrides for the guidance derived from the section's key. */
  purpose?: string;
  required?: boolean;
  omittable?: boolean;
  writing?: Partial<SectionWritingGuide>;
  visual?: Partial<SectionVisualGuide>;
  validation?: Partial<SectionValidationGuide>;
  requires?: SectionRequirement[];
}

/** Page settings a template applies to a new document. */
export interface TemplateTheme {
  brand_primary: string;
  brand_secondary: string;
  page_background: string;
  max_width: number;
  base_font_size: number;
  page_padding: number;
}

export interface DocumentTemplate {
  id: string;
  type: TemplateType;
  name: string;
  category: string;
  industry: string;
  /** One line for the template card. */
  description: string;
  /** A fuller paragraph for the preview panel. */
  longDescription: string;
  audience: string;
  useCase: string;
  complexity: TemplateComplexity;
  businessTypes: string[];
  tags: string[];
  design: DesignFamily;
  theme: TemplateTheme;
  sections: TemplateSection[];
  /** The generation brief: what this document is for and who reads it. */
  generation?: TemplateGeneration;
  /** Research image sits above the opening, when one is available. */
  hero?: boolean;
  /** Opens with the document title and the parties, like a cover page. */
  cover?: boolean;
  suggested?: boolean;
}

/** A template with the blocks the editor actually receives. */
export interface LibraryTemplate extends DocumentTemplate {
  blocks: Block[];
  /** Complete, resolved guidance for every section, in document order. */
  sectionGuides: SectionGuide[];
  /** Always present: a resolved generation brief for this template. */
  generation: TemplateGeneration;
}

/** The shape the builder pages and the pipeline already understand. */
export interface BuiltInTemplate {
  id: string;
  name: string;
  description: string;
  suggested?: boolean;
  type: TemplateType;
  blocks: Block[];
}
