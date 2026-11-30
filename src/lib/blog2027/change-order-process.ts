import type { BlogPost } from "../blog";

// Cluster B — managing change and order. These articles cover how to steer
// a project when the client wants to reorder work, skip steps, or add
// dependencies halfway through.
export const CHANGE_ORDER_PROCESS_POST: BlogPost = {
  slug: "change-order-process",
  title: "How to change the work order without derailing the project",
  excerpt:
    "When a client reorders deliverables, the sentence that names cost and date moves the decision back to them — and keeps the project honest.",
  date: "2026-11-27",
  readMinutes: 7,
  links: [
    { label: "Proposal approval", to: "/blog/proposal-approval" },
    { label: "Scope creep", to: "/blog/scope-creep" },
    { label: "Payment terms", to: "/pricing" },
  ],
  body: [
    {
      paragraphs: [
        "Clients sometimes ask to reorder deliverables — 'can we do the blog post before the pricing page?' — without realizing that each piece depends on earlier decisions, reviews, or approvals. Reordering without adjusting the schedule or the price creates rework and resentment.",
      ],
    },
    {
      heading: "Name the dependency",
      paragraphs: [
        "Before agreeing to a reorder, state what must come first and why. 'We can write the blog post first, but we need the service descriptions from the pricing page, which are due on the 20th. If we start early, the date shifts by two days.'",
      ],
    },
    {
      heading: "Use the three-part sentence",
      paragraphs: [
        "Yes, we can reorder that. It is not in the current sequence, which covers X, Y, Z. Reordering it is about A hours / B pounds, and it moves the delivery date by C days. Do you want me to reorder it, or keep the original order?",
      ],
    },
    {
      heading: "Attach a date consequence",
      paragraphs: [
        "Every reorder has a time cost. Be specific: 'Moving the blog post before the pricing page adds two days because we need to generate the pricing data first.' If the client prefers the new order, the new date is the agreement. If they keep the original order, they keep the original date.",
      ],
    },
    {
      heading: "When the client insists",
      paragraphs: [
        "If the client pushes without accepting the cost or date change, the project needs a scope review. Present the options: keep the original sequence and date, or reorder and accept the new date and price. There is no third option that preserves both.",
      ],
    },
    {
      heading: "The takeaway",
      paragraphs: [
        "Reordering work is a legitimate request — it becomes a problem only when the cost and date are not made explicit. Name the dependency, quote the cost, and attach a new date. The client chooses, and the project stays honest.",
      ],
    },
  ],
};