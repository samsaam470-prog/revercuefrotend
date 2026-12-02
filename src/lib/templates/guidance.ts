/*
 * Section guidance.
 *
 * The template — not a hardcoded list of section names — tells the generation
 * engine what each section must achieve, which information it may use, what it
 * must never invent, and which visual (if any) helps the reader.
 *
 * Guidance is derived from the section key's archetype, refined by a per-key
 * override table and by the template's industry, and finally by anything the
 * template declares on the section itself. That gives all 73 templates complete
 * metadata without rewriting them, while still letting an individual template
 * be more specific.
 *
 * Everything here is data and pure functions: no React, no network.
 */

import type {
  DocumentTemplate,
  SectionArchetype,
  SectionGuide,
  SectionRequirement,
  TemplateGeneration,
  TemplateSection,
  TemplateVisualType,
  SectionExpectation,
} from "./types";

/* ------------------------------------------------------------- archetypes */

/** The kind of work a section does, inferred from its key. */
export function archetypeOf(key: string): SectionArchetype {
  const k = key;

  if (/signature|execution_block/.test(k)) return "signature";
  if (/next_step|approval_and_signatures|^approval$|^cta$|call_to_action/.test(k)) return "action";

  if (
    /pricing|price|fee|investment|payment|commission|rent|deposit|stipend|salary|remuneration|sponsorship_fee|referral_fee|instalment|retention|expenses|taxes|costs|amount_owed|budget|funding|capital|profit_share|consideration|credit_terms/.test(
      k,
    )
  ) {
    return "commercial";
  }

  if (
    /timeline|schedule|programme|milestone|^term$|duration|warranty_period|probation|renewal|event_date|term_and_review|notice|response_target/.test(
      k,
    )
  ) {
    return "schedule";
  }

  if (
    /process|methodology|approach|implementation|transition|phases|integration|workflow|escalation|delivery_model|development|recruitment_process|design_process|editorial_process|qa|quality|onboarding|programme_stages|how_it_works|dispute_resolution|screening/.test(
      k,
    )
  ) {
    return "process";
  }

  if (
    /liability|indemnif|warrant|governing_law|jurisdiction|confidential|intellectual_property|^ip$|termination|cancellation|force_majeure|assignment|notices|general_provisions|data_protection|data_return|data_subject|processing_instructions|breach|compliance|restrictions|exclusivity|non_compete|non_solicit|insurance|records|audit_rights|remedies|moral_rights|copyright|licen[cs]e|defects|variations|third_party|return_of|publicity|brand|^credit$|survival|subject_access|security|sla|service_levels|service_credits|suspension|supervision|taxes_and|independent_contractor|no_licence|permitted_disclosures|further_assurance|non_binding|rights_and_benefits|ownership|risk_and_title/.test(
      k,
    )
  ) {
    return "legal";
  }

  if (
    /deliverable|what_is_included|services_in_scope|^scope$|scope_boundaries|^works$|materials|outputs|inclusions/.test(
      k,
    )
  ) {
    return "scope";
  }

  if (
    /team|roles|staffing|personnel|people|duties|appointment|governance|decision_making|reporting|review|management_scope|resources|partnership_structure|capital_and/.test(
      k,
    )
  ) {
    return "governance";
  }

  if (
    /research|analysis|audit|findings|seo|financial_analysis|market|competitive|questionnaire|discovery|survey|assessment|current_position|data_and_reporting|brand_audit|workshop/.test(
      k,
    )
  ) {
    return "research";
  }

  if (
    /risk|assumption|dependenc|constraint|exclusion|safety|logistics|site_conditions|site_survey|caveat/.test(
      k,
    )
  ) {
    return "risk";
  }

  if (
    /objective|outcome|success|^kpi|benefits|growth|value|strategy|recommendation|roadmap|opportunit|priorities|positioning|creative_direction|channel|campaign_plan|content_plan|event_brief|event_flow|curriculum|training/.test(
      k,
    )
  ) {
    return "outcome";
  }

  if (/introduction|executive_summary|about|background|overview|recital|purpose|parties|definition|engagement|understanding|^context$|position/.test(k)) {
    return "opening";
  }

  if (/problem|challenge|requirement|brief/.test(k)) return "problem";

  return "solution";
}

interface GuideBase {
  purpose: string;
  writing: SectionGuide["writing"];
  visual: SectionGuide["visual"];
  validation: SectionGuide["validation"];
  requires: SectionRequirement[];
  required: boolean;
  omittable: boolean;
}

const VISUAL_NONE: SectionGuide["visual"] = { allowed: [] };

function must(never: string[], expects: SectionExpectation[], min = 80): SectionGuide["validation"] {
  return { min_length: min, expects, never_invent: never };
}

/**
 * The defaults for each archetype. `title` is interpolated into the purpose so
 * the guidance reads specifically about the section it belongs to.
 */
const ARCHETYPE_DEFAULTS: Record<
  SectionArchetype,
  (title: string, key: string) => Omit<GuideBase, "required" | "omittable">
> = {
  opening: (title) => ({
    purpose: `${title} sets the scene: who the document is for, what they asked for, and what it proposes.`,
    writing: {
      objective: `Explain the client's situation and the purpose of ${title.toLowerCase()} in this document. Use only supplied brief details and client-sourced research.`,
      include: ["the client's own description of the situation", "the service or project in the client's words", "why this document exists"],
      avoid: ["invented history with the client", "results or awards that were not supplied", "generic industry marketing copy"],
      detail: "standard",
    },
    visual: {
      allowed: ["image"],
      preferred: "image",
      purpose: "A real photograph of the client's product, place or team helps the reader recognise themselves.",
      placement: "after_opening",
      requires_client_data: true,
      attribution_required: true,
    },
    validation: must(["experience", "client history", "results", "statistics"], ["facts"]),
    requires: [{ field: "client_name", label: "client name" }],
  }),

  problem: (title) => ({
    purpose: `${title} states the actual challenge the client faces, in their terms, not a generic pain point.`,
    writing: {
      objective: `Explain the specific problem ${title.toLowerCase()} addresses, using the client's own description of it.`,
      include: ["the client's stated problem", "the consequence of leaving it unresolved", "the constraint that makes it hard"],
      avoid: ["invented metrics about the client", "problems the client did not describe", "fear-based claims"],
      detail: "standard",
    },
    visual: { allowed: [] },
    validation: must(["impact figures", "root causes", "client complaints"], ["facts"]),
    requires: [{ field: "problem", label: "client problem or goal" }],
  }),

  solution: (title) => ({
    purpose: `${title} explains the recommended answer and why it fits this client.`,
    writing: {
      objective: `Describe what is proposed in ${title.toLowerCase()} and connect it to the client's situation.`,
      include: ["the recommended approach", "the reason it fits the brief", "what is deliberately not included"],
      avoid: ["unverifiable superiority claims", "features the author did not offer", "case studies that were not supplied"],
      detail: "standard",
    },
    visual: { allowed: [], preferred: "diagram", purpose: "A diagram only helps when the recommendation has real structure to show.", placement: "after_opening" },
    validation: must(["guaranteed outcomes", "invented case studies"], ["facts"]),
    requires: [{ field: "service", label: "service description" }],
  }),

  scope: (title) => ({
    purpose: `${title} fixes what is included, so both parties read the same boundary.`,
    writing: {
      objective: `List what ${title.toLowerCase()} covers, using the author's supplied scope or deliverables only.`,
      include: ["the supplied scope wording", "the deliverables already agreed", "the boundary of the engagement"],
      avoid: ["deliverables the author did not agree", "quantities or volumes", "implied extra work"],
      detail: "standard",
    },
    visual: {
      allowed: ["icon"],
      preferred: "icon",
      purpose: "A single icon per grouping helps a long list scan quickly; it adds no information.",
      placement: "after_list",
    },
    validation: must(["deliverables", "quantities", "volumes"], ["facts"]),
    requires: [{ field: "scope", label: "confirmed scope" }],
  }),

  deliverables: (title) => ({
    purpose: `${title} lists the concrete outputs the client receives, each one recognisable.`,
    writing: {
      objective: `Name every output in ${title.toLowerCase()} as a physical or digital thing the client can hold or use.`,
      include: ["the deliverables entered in the brief", "the format of each output", "who receives it"],
      avoid: ["activities described as deliverables", "outputs that were not agreed", "counts that were not supplied"],
      detail: "standard",
    },
    visual: {
      allowed: ["icon"],
      preferred: "icon",
      purpose: "Icons make a short list of outputs faster to scan; they are not decorative.",
      placement: "after_list",
    },
    validation: must(["deliverables", "quantities"], ["facts"]),
    requires: [{ field: "deliverables", label: "agreed deliverables" }],
  }),

  process: (title) => ({
    purpose: `${title} explains how the work actually runs: stages, review points and approvals.`,
    writing: {
      objective: `Describe the delivery stages in ${title.toLowerCase()}, who reviews each one, and what has to be approved before the next starts.`,
      include: ["the real stage names", "the review or approval point in each stage", "who is responsible for each stage"],
      avoid: ["stage names the author did not use", "approval gates that were not agreed", "promised turnaround times"],
      detail: "detailed",
    },
    visual: {
      allowed: ["diagram"],
      preferred: "diagram",
      purpose: "A flow diagram shows the sequence and the decision points in one glance.",
      placement: "after_opening",
    },
    validation: must(["stage names", "approval gates", "turnaround times"], ["steps"]),
    requires: [{ field: "service", label: "how the service is delivered" }],
  }),

  schedule: (title) => ({
    purpose: `${title} gives the agreed dates and milestones, or states plainly that they are not yet set.`,
    writing: {
      objective: `State the agreed start, the milestones and the delivery date for ${title.toLowerCase()}.`,
      include: ["the supplied timeline", "the milestones the client will see", "the dependencies that could move a date"],
      avoid: ["invented dates", "invented durations", "guaranteed delivery promises"],
      detail: "brief",
    },
    visual: {
      allowed: ["diagram"],
      preferred: "diagram",
      purpose: "A sequence diagram is only useful when the dates are not already shown by a timeline block.",
      placement: "after_opening",
    },
    validation: must(["dates", "durations"], ["dates"]),
    requires: [{ field: "timeline", label: "agreed timeline" }],
  }),

  commercial: (title) => ({
    purpose: `${title} states the money: what is charged, when it is due, and what it covers.`,
    writing: {
      objective: `State the price and payment mechanics for ${title.toLowerCase()} using only the amounts the author supplied.`,
      include: ["the supplied price or rate", "the invoicing cycle", "what the fee includes and excludes"],
      avoid: ["invented amounts", "discounts", "tax treatment", "interest or late-payment rates"],
      detail: "brief",
    },
    visual: { allowed: [], requires_real_data: true },
    validation: must(["fees", "payment schedule", "tax treatment", "interest rates"], ["amount"], 60),
    requires: [{ field: "pricing", label: "confirmed pricing" }],
  }),

  legal: (title) => ({
    purpose: `${title} is a binding clause: it must be read as contract language, not marketing.`,
    writing: {
      objective: `Write ${title.toLowerCase()} as a plain, readable clause that states the obligation of each party, and mark every decision the author must make.`,
      include: ["the obligation of each party", "the consequence of a breach", "the choice the author has to make, marked in square brackets"],
      avoid: ["a jurisdiction that was not chosen", "a liability cap that was not agreed", "statutory rights claims", "research prose"],
      detail: "detailed",
    },
    visual: { allowed: [] },
    validation: must(
      ["jurisdiction", "liability caps", "notice periods", "statutory rights", "enforceability claims"],
      ["obligations"],
      60,
    ),
    requires: [{ field: "parties", label: "contracting parties" }],
  }),

  governance: (title) => ({
    purpose: `${title} records who decides what, who reports to whom, and how an issue escalates.`,
    writing: {
      objective: `Set out the roles, decision rights and reporting rhythm for ${title.toLowerCase()}.`,
      include: ["the roles the author named", "the decisions each role can make", "the meeting or reporting rhythm"],
      avoid: ["named people the author did not supply", "response times that were not agreed"],
      detail: "standard",
    },
    visual: {
      allowed: ["diagram"],
      preferred: "diagram",
      purpose: "An escalation or operating-model diagram shows the route an issue takes.",
      placement: "after_opening",
    },
    validation: must(["named people", "response times"], ["names"]),
    requires: [{ field: "service", label: "the service being governed" }],
  }),

  research: (title) => ({
    purpose: `${title} presents what was actually found, with the evidence separated from the interpretation.`,
    writing: {
      objective: `Report the findings for ${title.toLowerCase()}, distinguishing supplied facts from estimates and from what is still unknown.`,
      include: ["the information the client supplied", "what was verified and where it came from", "what remains unknown"],
      avoid: ["invented statistics", "benchmarks that were not retrieved", "findings presented as verified when they are not"],
      detail: "detailed",
    },
    visual: {
      allowed: ["chart"],
      preferred: "chart",
      purpose: "A chart is only appropriate when the author supplied the numbers behind it.",
      placement: "after_opening",
      requires_real_data: true,
    },
    validation: must(["statistics", "benchmarks", "findings"], ["facts"]),
    requires: [{ field: "problem", label: "the question the analysis answers" }],
  }),

  risk: (title) => ({
    purpose: `${title} names the real risks, assumptions and dependencies, and who carries each one.`,
    writing: {
      objective: `List the risks or conditions in ${title.toLowerCase()} that the author identified, with the mitigation for each.`,
      include: ["the risks the author named", "the dependency on the client or a third party", "what happens if the assumption fails"],
      avoid: ["invented risks presented as findings", "certifications that were not supplied", "site measurements"],
      detail: "standard",
    },
    visual: { allowed: [] },
    validation: must(["certifications", "site measurements", "insurance cover"], ["facts"]),
    requires: [],
  }),

  outcome: (title) => ({
    purpose: `${title} describes the change the client can expect, without overpromising.`,
    writing: {
      objective: `Describe the intended result of ${title.toLowerCase()} and how it will be judged, using supplied targets only.`,
      include: ["the outcome the client asked for", "the measure the client already uses", "the realistic timeframe"],
      avoid: ["invented percentages", "guaranteed results", "revenue claims"],
      detail: "standard",
    },
    visual: { allowed: ["icon"], preferred: "icon", purpose: "An icon per outcome helps scanning; it adds no new claim.", placement: "after_list" },
    validation: must(["percentages", "revenue claims", "guaranteed results"], ["facts"]),
    requires: [],
  }),

  action: (title) => ({
    purpose: `${title} asks for one specific decision and says exactly what happens next.`,
    writing: {
      objective: `Name the single next action for ${title.toLowerCase()}, who takes it, and what follows.`,
      include: ["the decision required", "who makes it", "what happens immediately after approval"],
      avoid: ["invented deadlines", "multiple competing calls to action"],
      detail: "brief",
    },
    visual: { allowed: [] },
    validation: must(["deadlines"], ["facts"], 30),
    requires: [{ field: "cta", label: "next step" }],
  }),

  signature: () => ({
    purpose: "Records the parties' signatures, names and dates so the document can be executed.",
    writing: {
      objective: "Leave the signature block for the parties to complete; never prefill a signature or a date.",
      include: ["the parties named in the document"],
      avoid: ["prefilled signatures", "signing dates"],
      detail: "brief",
    },
    visual: { allowed: [] },
    validation: must(["signatures"], ["names"], 0),
    requires: [{ field: "parties", label: "contracting parties" }],
  }),
};

/* ------------------------------------------------------ per-key overrides */

type GuideOverride = Partial<Omit<GuideBase, "writing" | "visual" | "validation">> & {
  writing?: Partial<SectionGuide["writing"]>;
  visual?: Partial<SectionGuide["visual"]>;
  validation?: Partial<SectionGuide["validation"]>;
};

/**
 * The sections where the archetype alone is not specific enough. These are the
 * places where getting the content wrong is expensive: money, dates, legal
 * obligations and industry technique.
 */
const SECTION_OVERRIDES: Record<string, GuideOverride> = {
  introduction: {
    purpose: "Opens the document: the client's situation, what is proposed, and what the reader will find.",
    writing: {
      objective:
        "Open with the client's own situation in one or two sentences, then say what this document proposes and what decision it supports.",
      include: ["the client's situation", "the proposed service", "the purpose of the document"],
      avoid: ["the author's company history", "generic industry statements", "claims about the client that were not supplied"],
      detail: "standard",
    },
    visual: { allowed: ["image"], preferred: "image", purpose: "One real image of the client's world, or none at all.", placement: "after_opening", requires_client_data: true, attribution_required: true },
    requires: [{ field: "client_name", label: "client name" }],
  },

  executive_summary: {
    purpose: "Gives a decision-maker the whole proposal in a short read: situation, recommendation, cost, timing.",
    writing: {
      objective: "Summarise the recommendation, the investment and the timing in no more than four sentences, without repeating the introduction.",
      include: ["the recommendation", "the investment", "the timing"],
      avoid: ["new facts that appear nowhere else", "repeating the introduction wording"],
      detail: "brief",
    },
    visual: { allowed: [] },
    validation: must(["figures that are not in the brief"], ["facts"], 100),
  },

  about: {
    purpose: "Describes the business delivering the work, factually and briefly.",
    writing: {
      objective: "Describe the provider in two or three factual sentences taken from the supplied business description or website.",
      include: ["the business description the author supplied", "the website", "the relevant specialism"],
      avoid: ["founded-in dates", "headcount", "client logos", "awards"],
      detail: "brief",
    },
    visual: { allowed: [], preferred: undefined },
    validation: must(["founded dates", "headcount", "client names", "awards"], ["facts"], 60),
    requires: [{ field: "business_name", label: "your business name" }],
  },

  scope: {
    purpose: "Fixes exactly what the engagement includes, so the boundary is not argued later.",
    writing: {
      objective: "State the supplied scope in the author's own wording, then list what the boundary excludes.",
      include: ["the supplied scope clause", "the deliverables", "the exclusions"],
      avoid: ["deliverables that were not agreed", "implied extra rounds"],
      detail: "standard",
    },
    requires: [{ field: "scope", label: "confirmed scope" }],
  },

  what_is_included: {
    purpose: "Lists the concrete outputs the client receives, one per line.",
    writing: {
      objective: "List each output as a thing the client receives, using the deliverables entered in the brief.",
      include: ["the brief's deliverables"],
      avoid: ["activities dressed as outputs", "counts that were not supplied"],
      detail: "brief",
    },
    requires: [{ field: "deliverables", label: "agreed deliverables" }],
  },

  timeline: {
    purpose: "Gives the agreed phases, milestones and dates, or states clearly that they are not yet set.",
    writing: {
      objective: "Turn the supplied timeline into named phases with the outcome of each; if no dates were supplied, say so instead of inventing them.",
      include: ["the supplied timeline", "the milestones", "the dependencies"],
      avoid: ["invented dates", "invented durations"],
      detail: "brief",
    },
    visual: { allowed: [], preferred: undefined },
    requires: [{ field: "timeline", label: "agreed timeline" }],
  },

  pricing: {
    purpose: "Shows the investment for the scope described, from the packages the author entered.",
    writing: {
      objective: "Present the supplied packages and prices; never calculate, discount or estimate an amount.",
      include: ["the package names and prices entered in the brief"],
      avoid: ["invented amounts", "discounts", "financing options"],
      detail: "brief",
    },
    visual: { allowed: [] },
    validation: must(["amounts", "discounts"], ["amount"], 40),
    requires: [{ field: "pricing", label: "confirmed packages or pricing" }],
  },

  investment: {
    purpose: "Presents the investment and what it covers, so the client can compare it with the value.",
    writing: {
      objective: "Present the supplied investment and explain what it includes, without adding or rounding any figure.",
      include: ["the supplied prices", "what each price covers"],
      avoid: ["invented amounts", "payment plans that were not offered"],
      detail: "brief",
    },
    visual: { allowed: [] },
    requires: [{ field: "pricing", label: "confirmed pricing" }],
  },

  payment_terms: {
    purpose: "States when invoices are issued, when they are due, and how they are paid.",
    writing: {
      objective: "State the supplied payment schedule exactly, and mark any decision the author still has to make.",
      include: ["the supplied payment schedule", "the invoicing cycle", "the payment method"],
      avoid: ["invented due dates", "late-payment interest", "tax treatment"],
      detail: "brief",
    },
    visual: { allowed: [] },
    validation: must(["due dates", "interest rates", "tax treatment"], ["amount"], 50),
    requires: [{ field: "payment_terms", label: "payment terms" }],
  },

  process: {
    purpose: "Explains the delivery process the author actually follows, with its review and approval points.",
    writing: {
      objective: "Describe the real delivery stages, what the client reviews at each one, and what has to be approved before the next begins.",
      include: ["the stage names the author uses", "the client's review point", "the approval that releases the next stage"],
      avoid: ["stage names the author does not use", "turnaround promises"],
      detail: "detailed",
    },
  },

  methodology: {
    purpose: "Explains the approach and the reasoning behind it, not a restatement of the process list.",
    writing: {
      objective: "Explain why the work is sequenced this way and what governs each decision point.",
      include: ["the sequencing rationale", "the review points", "who approves"],
      avoid: ["generic methodology language", "accreditations that were not supplied"],
      detail: "detailed",
    },
  },

  technical_approach: {
    purpose: "Explains the technical approach, the standards applied and the constraints that shape it.",
    writing: {
      objective: "Describe the architecture or technical approach at the level the client's decision requires, naming the real components.",
      include: ["the real components and platforms", "the constraints", "the standards that apply"],
      avoid: ["invented benchmark figures", "certifications", "stack choices the author did not make"],
      detail: "detailed",
    },
    visual: {
      allowed: ["diagram"],
      preferred: "diagram",
      purpose: "An architecture diagram is the clearest way to show how the components connect.",
      placement: "after_opening",
      requires_client_data: true,
    },
    requires: [{ field: "service", label: "the technical scope" }],
  },

  integration_plan: {
    purpose: "Shows which systems connect, what data moves between them and in which direction.",
    writing: {
      objective: "Name each system, the data that moves, and the method and owner of each integration.",
      include: ["the systems in scope", "the data that moves", "who owns each integration"],
      avoid: ["invented system names", "data volumes", "API limits that were not verified"],
      detail: "detailed",
    },
    visual: {
      allowed: ["diagram"],
      preferred: "diagram",
      purpose: "A system integration diagram is the point of this section.",
      placement: "after_opening",
      requires_client_data: true,
    },
    requires: [{ field: "service", label: "the systems being integrated" }],
  },

  development_process: {
    purpose: "Describes the development stages, review gates and release path.",
    writing: {
      objective: "Describe each development stage, what is reviewed at its end, and how a release is accepted.",
      include: ["the stage sequence", "the review gate", "the release and acceptance step"],
      avoid: ["invented release dates", "test coverage figures"],
      detail: "detailed",
    },
    visual: { allowed: ["diagram"], preferred: "diagram", purpose: "The development workflow as a flow diagram.", placement: "after_opening" },
  },

  qa_plan: {
    purpose: "States how quality is tested and what counts as accepted.",
    writing: {
      objective: "Name the test types, who runs them, and the acceptance condition for each.",
      include: ["the test types", "the acceptance criteria", "who signs off"],
      avoid: ["invented coverage percentages", "defect rates"],
      detail: "standard",
    },
    visual: { allowed: ["diagram"], preferred: "diagram", purpose: "A test-and-acceptance flow shows where a defect is caught.", placement: "after_opening" },
  },

  site_survey: {
    purpose: "Records what the site survey covers and what it found, without inventing measurements.",
    writing: {
      objective: "List what was surveyed and what was observed; leave every measurement to be recorded on site.",
      include: ["the areas surveyed", "the access conditions", "the observations the author recorded"],
      avoid: ["measurements", "structural conclusions", "certifications"],
      detail: "standard",
    },
    visual: {
      allowed: ["image"],
      preferred: "image",
      purpose: "A photograph of the actual site is the only honest visual here.",
      placement: "after_opening",
      requires_client_data: true,
      attribution_required: true,
    },
  },

  safety: {
    purpose: "Sets out the safety standards, responsibilities and documents required before work starts.",
    writing: {
      objective: "State who is responsible for safety, which documents are required, and what stops work.",
      include: ["the safety responsibilities each party holds", "the documents required", "the stop-work condition"],
      avoid: ["certification numbers", "accident statistics", "regulatory claims"],
      detail: "standard",
    },
    visual: { allowed: [] },
    validation: must(["certification numbers", "accident statistics"], ["obligations"]),
  },

  financial_analysis: {
    purpose: "Presents the financial analysis the client asked for, using their numbers.",
    writing: {
      objective: "Describe the analysis performed and the conclusions the supplied figures support; state clearly where figures are missing.",
      include: ["the figures the client supplied", "the method used", "the conclusion the figures support"],
      avoid: ["invented figures", "projections presented as fact", "tax or investment advice"],
      detail: "detailed",
    },
    visual: {
      allowed: ["chart"],
      preferred: "chart",
      purpose: "A chart of the client's own figures is appropriate; a chart of invented figures is not.",
      placement: "after_opening",
      requires_real_data: true,
    },
    requires: [{ field: "problem", label: "the financial question" }],
  },

  recruitment_process: {
    purpose: "Explains the search, screening and interview stages and the client's decision points.",
    writing: {
      objective: "Describe each stage of the recruitment process, the client's involvement, and the placement point.",
      include: ["the search method", "the screening step", "the interview and decision stages"],
      avoid: ["invented timelines", "placement guarantees"],
      detail: "detailed",
    },
    visual: { allowed: ["diagram"], preferred: "diagram", purpose: "The candidate journey as a funnel or flow.", placement: "after_opening" },
  },

  candidate_profile: {
    purpose: "Defines the experience, attributes and requirements the role needs.",
    writing: {
      objective: "Describe the profile required, separating essential requirements from desirable ones.",
      include: ["the requirements the client gave", "the attributes", "the experience level"],
      avoid: ["invented salary bands", "years of experience that were not specified"],
      detail: "standard",
    },
    visual: { allowed: [] },
  },

  delivery_model: {
    purpose: "Shows how the service is staffed, scheduled and reviewed as an operating model.",
    writing: {
      objective: "Describe the operating model: the team structure, the shift or delivery pattern, and the review rhythm.",
      include: ["the team structure", "the delivery pattern", "the governance rhythm"],
      avoid: ["headcount promises", "response times that were not agreed"],
      detail: "detailed",
    },
    visual: { allowed: ["diagram"], preferred: "diagram", purpose: "An operating-model diagram shows who does what, for whom.", placement: "after_opening" },
  },

  escalation: {
    purpose: "Gives the route and the timing for raising an issue, level by level.",
    writing: {
      objective: "Name each escalation level, who receives it, and the time allowed at each level.",
      include: ["the escalation levels", "the contact role at each level", "the time allowed"],
      avoid: ["invented response times", "named individuals"],
      detail: "standard",
    },
    visual: { allowed: ["diagram"], preferred: "diagram", purpose: "An escalation flow is clearer than a paragraph of levels.", placement: "after_opening" },
  },

  service_levels: {
    purpose: "States the measured service targets and what happens when one is missed.",
    writing: {
      objective: "List each service level, how it is measured, and the credit or remedy if it is missed.",
      include: ["the service levels", "the measurement method", "the remedy"],
      avoid: ["invented percentages", "credits that were not agreed"],
      detail: "standard",
    },
    visual: { allowed: ["diagram"], preferred: "diagram", purpose: "A service-delivery flow shows where the measurement happens.", placement: "after_opening" },
    validation: must(["percentages", "credits"], ["obligations", "amount"]),
  },

  channels: {
    purpose: "Names the channels proposed, the role of each and the effort behind it.",
    writing: {
      objective: "Describe each channel, its role in the plan, and the effort or budget it needs.",
      include: ["the channels proposed", "the role of each", "the effort or budget"],
      avoid: ["invented reach figures", "conversion rates", "follower counts"],
      detail: "standard",
    },
    visual: { allowed: ["diagram"], preferred: "diagram", purpose: "A channel diagram shows how the channels feed one another.", placement: "after_opening" },
  },

  seo_findings: {
    purpose: "Reports what the SEO review actually found, separated from what is recommended.",
    writing: {
      objective: "Report the technical and content findings with their evidence, then the recommendation for each.",
      include: ["the findings with their evidence", "what was checked", "the recommendation"],
      avoid: ["invented traffic figures", "ranking claims", "competitor data that was not retrieved"],
      detail: "detailed",
    },
    visual: { allowed: ["chart"], preferred: "chart", purpose: "Only with figures that were actually measured.", placement: "after_opening", requires_real_data: true },
    requires: [{ field: "service", label: "the site or scope reviewed" }],
  },

  governing_law: {
    purpose: "Names the law that governs the agreement and where disputes are heard. The author must choose it.",
    writing: {
      objective: "Leave the jurisdiction as a decision for the author; never name a country, state or court.",
      include: ["a marked decision for the governing law and the courts"],
      avoid: ["any specific jurisdiction", "any specific court", "enforceability claims"],
      detail: "brief",
    },
    visual: { allowed: [] },
    validation: must(["jurisdiction", "courts"], ["obligations"], 20),
    requires: [{ field: "jurisdiction", label: "governing law and jurisdiction" }],
  },

  liability: {
    purpose: "Sets the limit on each party's financial responsibility. It is a negotiated decision, not a default.",
    writing: {
      objective: "State the liability position with the cap and the exclusions marked for the author to complete.",
      include: ["the cap to be agreed, marked", "the excluded losses", "the carve-outs"],
      avoid: ["an invented cap figure", "unlimited liability claims", "statutory wording"],
      detail: "detailed",
    },
    visual: { allowed: [] },
    validation: must(["liability caps", "statutory rights"], ["obligations"], 40),
  },

  confidentiality: {
    purpose: "Defines what is confidential, how long it stays confidential, and the permitted disclosures.",
    writing: {
      objective: "Define the confidential information, the duration, and the narrow permitted disclosures.",
      include: ["the categories of information", "the duration", "the permitted disclosures"],
      avoid: ["an invented duration", "an invented carve-out", "regulatory claims"],
      detail: "standard",
    },
    visual: { allowed: [] },
    validation: must(["durations", "carve-outs"], ["obligations"], 40),
  },

  intellectual_property: {
    purpose: "Sets who owns the deliverables and any pre-existing material.",
    writing: {
      objective: "State the ownership position for new deliverables and for pre-existing material separately.",
      include: ["ownership of new work", "pre-existing material and its licence", "third-party assets"],
      avoid: ["an invented assignment of rights", "moral-rights waivers that were not agreed"],
      detail: "detailed",
    },
    visual: { allowed: [] },
    validation: must(["ownership transfers"], ["obligations"], 40),
  },

  data_protection: {
    purpose: "Sets how personal data is handled, on whose instructions, and how a breach is reported.",
    writing: {
      objective: "State each party's data role, the processing instructions, and the breach notification route.",
      include: ["the data role of each party", "the processing instructions", "the breach notification"],
      avoid: ["a named regulator", "a statutory fine amount", "compliance guarantees"],
      detail: "detailed",
    },
    visual: { allowed: ["diagram"], preferred: "diagram", purpose: "A data-flow diagram shows what moves where.", placement: "after_opening", requires_client_data: true },
    validation: must(["regulator names", "fine amounts", "compliance guarantees"], ["obligations"], 40),
  },

  next_step: {
    purpose: "Asks for one specific decision and states what happens immediately after it.",
    writing: {
      objective: "Name the single action, who takes it, and what happens next.",
      include: ["the decision required", "the person who makes it", "what follows approval"],
      avoid: ["invented deadlines", "several competing actions"],
      detail: "brief",
    },
    visual: { allowed: [] },
  },
};

/* ---------------------------------------------------------- industry layer */

export type IndustryGroup =
  | "software"
  | "construction"
  | "marketing"
  | "finance"
  | "recruitment"
  | "bpo"
  | "creative"
  | "legal"
  | "general";

const INDUSTRY_MATCHERS: { group: IndustryGroup; match: RegExp; label: string }[] = [
  { group: "software", label: "Technology & software", match: /software|web|mobile|app|saas|platform|data|cyber|it |hosting|ai |automation|api|cloud/i },
  { group: "construction", label: "Construction & engineering", match: /construction|renovation|contracting|engineering|building|site|trade|electrical|plumbing/i },
  { group: "marketing", label: "Marketing & growth", match: /marketing|seo|content|social|brand|campaign|advertis|copy|search/i },
  { group: "finance", label: "Finance & consulting", match: /financ|account|consult|strategy|audit|credit|investment|bookkeep/i },
  { group: "recruitment", label: "Recruitment & people", match: /recruit|employment|hiring|staffing|hr |learning|training|people/i },
  { group: "bpo", label: "Outsourcing & operations", match: /outsourc|bpo|support|administrative|service management|managed service|property management|maintenance|logistics/i },
  { group: "creative", label: "Creative & production", match: /design|photo|video|illustrat|creative|event|film|production/i },
  { group: "legal", label: "Legal & compliance", match: /legal|intellectual property|confidential|data protection|compliance|sponsorship|supply|distribution|procurement/i },
];

/** The coarse family a template's industry belongs to. */
export function industryGroupOf(industry: string): IndustryGroup {
  return INDUSTRY_MATCHERS.find((entry) => entry.match.test(industry))?.group ?? "general";
}

export function industryGroupLabel(group: IndustryGroup): string {
  return INDUSTRY_MATCHERS.find((entry) => entry.group === group)?.label ?? "General business";
}

/** Extra visuals that genuinely help a particular industry's sections. */
const INDUSTRY_VISUALS: Record<IndustryGroup, Record<string, TemplateVisualType[]>> = {
  software: {
    technical_approach: ["diagram"],
    integration_plan: ["diagram"],
    development_process: ["diagram"],
    qa_plan: ["diagram"],
    saas_phases: ["diagram"],
    security: ["icon"],
    it_roadmap: ["diagram"],
    app_platforms: ["icon"],
    maintenance: ["diagram"],
    support: ["diagram"],
  },
  construction: {
    site_survey: ["image"],
    materials: ["image"],
    programme: ["diagram"],
    works: ["image"],
    engineering_approach: ["diagram"],
    inspection: ["diagram"],
    handover: ["diagram"],
    safety: ["icon"],
  },
  marketing: {
    channels: ["diagram"],
    channel_strategy: ["diagram"],
    campaign_plan: ["diagram"],
    seo_findings: ["chart"],
    content_plan: ["diagram"],
    recommended_strategy: ["diagram"],
    kpi: ["chart"],
    reporting: ["chart"],
    editorial_process: ["diagram"],
  },
  finance: {
    financial_analysis: ["chart"],
    funding: ["chart"],
    budget: ["chart"],
    investment: ["chart"],
    recommendations: ["diagram"],
    implementation: ["diagram"],
  },
  recruitment: {
    recruitment_process: ["diagram"],
    candidate_profile: ["icon"],
    assessment: ["diagram"],
    placement: ["diagram"],
  },
  bpo: {
    delivery_model: ["diagram"],
    bpo_governance: ["diagram"],
    escalation: ["diagram"],
    service_levels: ["diagram"],
    services_in_scope: ["icon"],
    reporting: ["chart"],
  },
  creative: {
    design_process: ["diagram"],
    creative_direction: ["image"],
    production_approach: ["diagram"],
    event_flow: ["diagram"],
  },
  legal: {},
  general: {},
};

/** Legal and money sections stay text-first whatever the industry is. */
const TEXT_FIRST_ARCHETYPES = new Set(["legal", "commercial", "signature", "action"]);

/* ------------------------------------------------------------ resolution */

function mergeVisual(
  base: SectionGuide["visual"],
  override: Partial<SectionGuide["visual"]> | undefined,
  industryAllowed: TemplateVisualType[] | undefined,
  archetype: SectionArchetype,
): SectionGuide["visual"] {
  const merged: SectionGuide["visual"] = { ...base, ...(override ?? {}) };
  if (override?.allowed) merged.allowed = [...override.allowed];

  if (industryAllowed?.length && !TEXT_FIRST_ARCHETYPES.has(archetype)) {
    merged.allowed = Array.from(new Set([...merged.allowed, ...industryAllowed]));
    if (!merged.preferred && industryAllowed.length) merged.preferred = industryAllowed[0];
  }
  if (TEXT_FIRST_ARCHETYPES.has(archetype) && !override?.allowed) {
    merged.allowed = [];
    merged.preferred = undefined;
  }
  // A preference the section does not allow is a contradiction: drop it rather
  // than plan a visual the guidance forbids.
  if (!merged.allowed.length || (merged.preferred && !merged.allowed.includes(merged.preferred))) {
    merged.preferred = undefined;
  }
  return merged;
}

function mergeRequires(
  base: SectionRequirement[],
  override: SectionRequirement[] | undefined,
): SectionRequirement[] {
  if (!override) return base;
  const seen = new Set<string>();
  return [...base, ...override].filter((entry) => {
    const key = entry.field;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** The complete guide for one section of one template. */
export function guideForSection(
  section: TemplateSection,
  options: { industry?: string; required?: boolean } = {},
): SectionGuide {
  const archetype = archetypeOf(section.key);
  const base = ARCHETYPE_DEFAULTS[archetype](section.title, section.key);
  const override = SECTION_OVERRIDES[section.key];
  const group = industryGroupOf(options.industry ?? "");
  const industryAllowed = INDUSTRY_VISUALS[group]?.[section.key];

  const writing: SectionGuide["writing"] = {
    ...base.writing,
    ...(override?.writing ?? {}),
    ...(section.writing ?? {}),
  };
  const validation: SectionGuide["validation"] = {
    ...base.validation,
    ...(override?.validation ?? {}),
    ...(section.validation ?? {}),
  };

  return {
    key: section.key,
    title: section.title,
    purpose: section.purpose ?? override?.purpose ?? base.purpose,
    required: section.required ?? options.required ?? true,
    omittable: section.omittable ?? override?.omittable ?? !(section.required ?? true),
    writing,
    visual: mergeVisual(base.visual, { ...(override?.visual ?? {}), ...(section.visual ?? {}) }, industryAllowed, archetype),
    validation,
    requires: mergeRequires(override?.requires ?? base.requires, section.requires),
  };
}

/** Guidance for every section of a template, in document order. */
export function guidesForTemplate(template: DocumentTemplate): SectionGuide[] {
  return template.sections.map((section) => guideForSection(section, { industry: template.industry }));
}

/** The generation brief the engine works from. */
export function generationForTemplate(template: DocumentTemplate): TemplateGeneration {
  const group = industryGroupOf(template.industry);
  const tone =
    template.type === "contract"
      ? "Plain, precise contract language. State the obligation; never dress a clause as marketing."
      : template.design === "creative-agency" || template.design === "editorial"
        ? "Confident and specific, warm but never casual. Concrete nouns, no superlatives."
        : "Professional and specific. Short sentences, concrete nouns, no filler.";
  return {
    purpose: template.useCase,
    audience: template.audience,
    industry_group: group,
    tone_notes: tone,
    key_information: [
      template.description,
      `${template.type === "contract" ? "Contract" : "Proposal"} for ${template.businessTypes.slice(0, 2).join(" and ")}`,
      ...template.tags.slice(0, 3),
    ].filter(Boolean),
  };
}

/**
 * The compact guidance payload the API receives. Only what the writer actually
 * uses is sent, so the request stays small for a 20-section document.
 */
export interface SectionGuidePayload {
  key: string;
  title: string;
  purpose: string;
  objective: string;
  include: string[];
  avoid: string[];
  expects: string[];
  never_invent: string[];
  min_length: number;
  requires: SectionRequirement[];
  visual_allowed: TemplateVisualType[];
  visual_preferred?: TemplateVisualType;
}

export function sectionGuidePayload(guides: SectionGuide[]): SectionGuidePayload[] {
  return guides.map((guide) => ({
    key: guide.key,
    title: guide.title,
    purpose: guide.purpose,
    objective: guide.writing.objective,
    include: guide.writing.include,
    avoid: guide.writing.avoid,
    expects: guide.validation.expects,
    never_invent: guide.validation.never_invent,
    min_length: guide.validation.min_length,
    requires: guide.requires,
    visual_allowed: guide.visual.allowed,
    ...(guide.visual.preferred ? { visual_preferred: guide.visual.preferred } : {}),
  }));
}

/** Finds the guide for a heading or section key, tolerating legacy spellings. */
export function guideForKey(guides: SectionGuide[], key: string): SectionGuide | undefined {
  const normalised = key.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  return guides.find((guide) => guide.key === normalised) ??
    guides.find((guide) => guide.title.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") === normalised);
}

/** Used by the template matrix test: a guide is only useful if it says something. */
export function isCompleteGuide(guide: SectionGuide): boolean {
  return (
    guide.purpose.trim().length >= 20 &&
    guide.writing.objective.trim().length >= 20 &&
    guide.writing.include.length > 0 &&
    guide.writing.avoid.length > 0 &&
    guide.validation.never_invent.length > 0 &&
    typeof guide.validation.min_length === "number" &&
    Array.isArray(guide.visual.allowed)
  );
}

/** Section keys that carry explicit, hand-written guidance. */
export const GUIDED_SECTION_KEYS = Object.keys(SECTION_OVERRIDES).sort();
