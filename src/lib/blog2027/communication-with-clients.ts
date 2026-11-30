import type { BlogPost } from "../blog";

// Cluster E — client communication. These articles cover the day-to-day
// communication habits that prevent scope creep, missed deadlines, and
// unhappy invoices.
export const COMMUNICATION_WITH_CLIENTS_POST: BlogPost = {
  slug: "communication-with-clients",
  title: "Communication habits that prevent scope creep",
  excerpt:
    "A daily log, a standard response, and a weekly check-in keep the client and the freelancer on the same page.",
  date: "2026-11-24",
  readMinutes: 7,
  links: [
    { label: "Proposal approval", to: "/blog/proposal-approval" },
    { label: "Scope creep", to: "/blog/scope-creep" },
    { label: "Change requests", to: "/blog/change-request" },
  ],
  body: [
    {
      paragraphs: [
        "Most scope creep is not a client trying it on. It is a small, reasonable request that arrives without a price attached. The freelancer who answers every request the same way builds a boundary that is visible, not invisible.",
      ],
    },
    {
      heading: "Respond to every out-of-scope request with the same three-part sentence",
      paragraphs: [
        "Yes, we can do that. It is not in the current scope, which covers X. It is about Y hours or Z pounds, and it does Z to the date. Do you want me to add it, or keep the original date?",
      ],
    },
    {
      heading: "Keep a simple weekly log",
      paragraphs: [
        "Two lines per request, dated, is enough to show at invoice time that the extra work was agreed rather than assumed. It also makes the pattern visible to you, which is often the moment you realise the project needs re-scoping rather than another change request.",
      ],
    },
    {
      heading: "Hold a weekly check-in",
      paragraphs: [
        "A 15-minute call or email summary each week gives the client a venue for everything that is not in the scope, so it does not accumulate as tiny requests between invoices.",
      ],
    },
    {
      heading: "The takeaway",
      paragraphs: [
        "Communication habits prevent more scope creep than any contract clause. Name the boundary, answer every request the same way, and log it. The client who can see the pattern chooses the original scope more often than not.",
      ],
    },
  ],
};