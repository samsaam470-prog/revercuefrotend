import { describe, expect, it } from "vitest";
import type { Block } from "../types";
import { applyBrief, applyOrganized, normaliseKey, type Brief } from "./brief";
import {
  CONTRACT_TEMPLATES,
  PROPOSAL_TEMPLATES,
  archetypeOf,
  industryGroupOf,
  isCompleteGuide,
  sectionGuidePayload,
  type LibraryTemplate,
} from "./templates";
import { planVisualRequests } from "./visual-document";

const ALL: LibraryTemplate[] = [...PROPOSAL_TEMPLATES, ...CONTRACT_TEMPLATES];
const VALID_VISUALS = new Set(["image", "icon", "chart", "diagram", "svg"]);

const briefFor = (template: LibraryTemplate): Brief => ({
  clientName: "Northwind Trading",
  currency: "GBP",
  problem: "The current process is manual and slow.",
  sections: template.sections.map((section) => section.title),
  timeline: "Discovery, Design, Build, Launch",
  tone: "formal",
  cta: "Approve the proposal to book the kickoff.",
  industry: template.industry,
  service: `${template.industry.toLowerCase()} services`,
  clientWebsite: "https://northwind.example",
  businessWebsite: "https://studio.example",
  businessName: "Revercue Studio",
  targetAudience: "independent retailers",
  packages: [
    { name: "Essential", price: 1200, deliverables: "Design system; Five pages" },
    { name: "Growth", price: 2400, deliverables: "Design system; Ten pages; Training" },
  ],
  faqs: [],
  questions: [],
  scope: "Design, build and launch the agreed work.",
  parties: "Northwind Trading and Reverte Studio",
  paymentTerms: "GBP 2400, 50% on signature and 50% on launch",
  revisions: "Two rounds of revisions per page.",
  cancellation: "Thirty days written notice.",
});

/**
 * The heading a block sits under, so a visual request can be traced back to the
 * section that asked for it.
 */
function sectionOfBlock(blocks: Block[], id: string): string {
  const index = blocks.findIndex((block) => block.id === id);
  if (index < 0) return "";
  for (let cursor = index; cursor >= 0; cursor -= 1) {
    if (blocks[cursor].type === "heading") return blocks[cursor].text || "";
  }
  return "";
}

describe("section guidance", () => {
  it("covers all 73 templates with complete guidance for every section", () => {
    expect(PROPOSAL_TEMPLATES).toHaveLength(35);
    expect(CONTRACT_TEMPLATES).toHaveLength(38);
    expect(ALL).toHaveLength(73);

    for (const template of ALL) {
      expect(template.sectionGuides, template.id).toHaveLength(template.sections.length);
      expect(template.sectionGuides.map((guide) => guide.key), template.id).toEqual(
        template.sections.map((section) => section.key),
      );
      for (const guide of template.sectionGuides) {
        expect(isCompleteGuide(guide), `${template.id}:${guide.key}`).toBe(true);
        expect(guide.writing.objective.length, `${template.id}:${guide.key}`).toBeGreaterThan(20);
        expect(guide.validation.min_length, `${template.id}:${guide.key}`).toBeGreaterThanOrEqual(0);
        for (const type of guide.visual.allowed) {
          expect(VALID_VISUALS.has(type), `${template.id}:${guide.key}:${type}`).toBe(true);
        }
        if (guide.visual.preferred) {
          expect(guide.visual.allowed, `${template.id}:${guide.key}`).toContain(guide.visual.preferred);
        }
      }
      expect(template.generation.purpose.length, template.id).toBeGreaterThan(10);
      expect(template.generation.tone_notes.length, template.id).toBeGreaterThan(20);
      expect(template.generation.industry_group.length, template.id).toBeGreaterThan(2);
    }
  });

  it("states what each section must never invent", () => {
    for (const template of CONTRACT_TEMPLATES) {
      for (const guide of template.sectionGuides) {
        const archetype = archetypeOf(guide.key);
        if (archetype === "legal") {
          expect(guide.validation.never_invent.length, `${template.id}:${guide.key}`).toBeGreaterThan(0);
        }
        if (archetype === "commercial") {
          expect(guide.validation.never_invent, `${template.id}:${guide.key}`).toContain("fees");
        }
        if (guide.key === "governing_law") {
          expect(guide.validation.never_invent).toContain("jurisdiction");
        }
        if (guide.key === "liability") {
          expect(guide.validation.never_invent).toContain("liability caps");
        }
      }
    }
    for (const template of PROPOSAL_TEMPLATES) {
      const pricing = template.sectionGuides.find((guide) => guide.key === "pricing");
      if (pricing) {
        expect(pricing.validation.never_invent).toEqual(
          expect.arrayContaining(["amounts", "discounts"]),
        );
        expect(pricing.validation.expects).toContain("amount");
      }
    }
  });

  it("keeps money and legal sections text-first", () => {
    for (const template of ALL) {
      for (const guide of template.sectionGuides) {
        const archetype = archetypeOf(guide.key);
        if (archetype === "commercial" || archetype === "signature" || archetype === "action") {
          expect(guide.visual.allowed, `${template.id}:${guide.key}`).toEqual([]);
        }
        if (archetype === "legal") {
          // A legal clause may carry an operational diagram, never imagery.
          expect(guide.visual.allowed, `${template.id}:${guide.key}`).not.toContain("image");
          expect(guide.visual.allowed, `${template.id}:${guide.key}`).not.toContain("icon");
        }
      }
    }
  });

  it("adds the visuals an industry actually needs", () => {
    const find = (key: string, group: string) => {
      for (const template of ALL) {
        if (industryGroupOf(template.industry) !== group) continue;
        const guide = template.sectionGuides.find((entry) => entry.key === key);
        if (guide) return guide;
      }
      return undefined;
    };

    expect(find("integration_plan", "software")?.visual.allowed).toContain("diagram");
    expect(find("technical_approach", "software")?.visual.allowed).toContain("diagram");
    expect(find("site_survey", "construction")?.visual.allowed).toContain("image");
    expect(find("seo_findings", "marketing")?.visual.allowed).toContain("chart");
    expect(find("financial_analysis", "finance")?.visual.allowed).toContain("chart");
    expect(find("recruitment_process", "recruitment")?.visual.allowed).toContain("diagram");
    expect(find("programme", "construction")?.visual.allowed).toContain("diagram");

    const seo = find("seo_findings", "marketing");
    const finance = find("financial_analysis", "finance");
    expect(seo?.visual.requires_real_data, "seo_findings").toBe(true);
    expect(finance?.visual.requires_real_data, "financial_analysis").toBe(true);
    expect(find("site_survey", "construction")?.visual.requires_client_data, "site_survey").toBe(true);
  });

  it("sends the writer only the guidance it uses", () => {
    const payload = sectionGuidePayload(PROPOSAL_TEMPLATES[0].sectionGuides);
    expect(payload).toHaveLength(PROPOSAL_TEMPLATES[0].sections.length);
    for (const entry of payload) {
      expect(entry.key).toBeTruthy();
      expect(entry.objective.length).toBeGreaterThan(20);
      expect(Array.isArray(entry.include)).toBe(true);
      expect(Array.isArray(entry.avoid)).toBe(true);
      expect(Array.isArray(entry.requires)).toBe(true);
      expect(typeof entry.min_length).toBe("number");
      expect(Array.isArray(entry.visual_allowed)).toBe(true);
    }
    expect(JSON.parse(JSON.stringify(payload))).toEqual(payload);
  });

  it("derives guidance for a heading that is not in the library", () => {
    const guide = sectionGuidePayload([
      {
        key: normaliseKey("Integration plan"),
        title: "Integration plan",
        purpose: "Shows which systems connect and what data moves.",
        required: true,
        omittable: false,
        writing: { objective: "Name each system and the data that moves.", include: ["systems"], avoid: ["invented system names"], detail: "detailed" },
        visual: { allowed: ["diagram"] },
        validation: { min_length: 80, expects: ["steps"], never_invent: ["data volumes"] },
        requires: [],
      },
    ]);
    expect(guide[0].key).toBe("integration_plan");
  });
});

describe("guidance-driven visual planning", () => {
  it("plans only visuals the template allows, for every template", () => {
    for (const template of ALL) {
      const brief = briefFor(template);
      const blocks = applyOrganized(applyBrief(template.blocks, brief), brief);
      const requests = planVisualRequests({
        blocks,
        brief,
        kind: template.type,
        guides: template.sectionGuides,
      });
      const rendersTimeline = blocks.some((block) => block.type === "timeline");

      for (const request of requests) {
        expect(["image", "icon", "chart", "diagram"]).toContain(request.type);
        const sectionTitle = sectionOfBlock(blocks, request.afterBlockId);
        const key = normaliseKey(sectionTitle);
        const guide = template.sectionGuides.find((entry) => entry.key === key);
        expect(guide, `${template.id}:${sectionTitle}`).toBeTruthy();
        expect(guide?.visual.allowed, `${template.id}:${key}:${request.type}`).toContain(
          request.type === "chart" ? "chart" : request.type,
        );
        if (request.type === "diagram") {
          // The page already shows the phases when a timeline block exists.
          expect(rendersTimeline, `${template.id}:${key}`).toBe(false);
          expect((request.data as { steps?: string[] }).steps?.length).toBeGreaterThanOrEqual(2);
        }
        if (request.type === "chart") {
          expect(
            brief.packages.filter((item) => typeof item.price === "number").length,
            `${template.id}:${key}`,
          ).toBeGreaterThanOrEqual(2);
        }
        if (request.type === "image") {
          expect(key, `${template.id}:${key}`).not.toBe("pricing");
          expect(key, `${template.id}:${key}`).not.toBe("payment_terms");
        }
      }

      // One generated visual per section, never two anchored to the same block.
      expect(new Set(requests.map((request) => request.afterBlockId)).size).toBe(requests.length);
    }
  });

  it("never places a visual in a pricing or payment section", () => {
    const template = PROPOSAL_TEMPLATES[0];
    const brief = briefFor(template);
    const blocks = applyOrganized(applyBrief(template.blocks, brief), brief);
    const requests = planVisualRequests({
      blocks,
      brief,
      kind: "proposal",
      guides: template.sectionGuides,
    });
    const forbidden = new Set(["pricing", "payment_terms", "fees", "investment", "cancellation"]);
    for (const request of requests) {
      expect(forbidden.has(normaliseKey(sectionOfBlock(blocks, request.afterBlockId)))).toBe(false);
    }
  });
});

describe("template drafting matrix", () => {
  it("drafts every template from an industry-specific brief without leaving tokens", () => {
    for (const template of ALL) {
      const brief = briefFor(template);
      const blocks = applyOrganized(applyBrief(template.blocks, brief), brief);
      expect(JSON.stringify(blocks), template.id).not.toContain("{{");
      for (const section of template.sections) {
        expect(
          blocks.some((block) => block.type === "heading" && block.text === section.title),
          `${template.id}: ${section.title}`,
        ).toBe(true);
      }
    }
  });

  it("handles a minimal brief honestly for every template", () => {
    for (const template of ALL) {
      const minimal: Brief = {
        clientName: "the client",
        currency: "USD",
        problem: "",
        sections: template.sections.map((section) => section.title),
        timeline: "",
        tone: "formal",
        cta: "",
        industry: "",
        service: "",
        packages: [],
        faqs: [],
        questions: [],
        scope: "",
        parties: "",
        paymentTerms: "",
        revisions: "",
        cancellation: "",
      };
      const blocks = applyOrganized(applyBrief(template.blocks, minimal), minimal);
      const serialised = JSON.stringify(blocks);
      expect(serialised, template.id).not.toContain("{{");
      // No invented money and no invented jurisdiction anywhere.
      expect(serialised, template.id).not.toMatch(/[$£€]\s?\d/);
      expect(serialised.toLowerCase(), template.id).not.toContain("governed by the laws of");
    }
  });

  it("leaves the governing law as a decision for every contract", () => {
    for (const template of CONTRACT_TEMPLATES) {
      const brief = briefFor(template);
      const blocks = applyOrganized(applyBrief(template.blocks, brief), brief);
      const governing = blocks.find((block) => block.meta?.placeholder === "governing_law");
      expect(governing, template.id).toBeTruthy();
      expect(governing?.text?.toLowerCase(), template.id).toContain("choose the governing law");
    }
  });
});
