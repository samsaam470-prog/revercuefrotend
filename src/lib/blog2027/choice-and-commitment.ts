import type { BlogPost } from "../blog";

// Cluster F — choice and commitment. These articles cover how to present
// choices to a client, how the client chooses, and what happens after the
// choice is made.
export const CHOICE_AND_COMMITMENT_POST: BlogPost = {
  slug: "choice-and-commitment",
  title: "Presenting choices, not alternatives",
  excerpt:
    "A proposal that offers a single recommended option and a single priced alternative lets the client decide without a negotiation.",
  date: "2026-11-23",
  readMinutes: 8,
  links: [
    { label: "Proposal approval", to: "/blog/proposal-approval" },
    { label: "Scope creep", to: "/blog/scope-creep" },
    { label: "Change requests", to: "/blog/change-request" },
  ],
  body: [
    {
      paragraphs: [
        "A proposal should never present two options and ask 'which do you prefer?' without naming the cost and consequence of each. The client who cannot compare options on price and date will default to the status quo, or walk away.",
      ],
    },
    {
      heading: "One recommended option, one priced alternative",
      paragraphs: [
        "Yes, we can add the pricing page. It is not in the current scope, which covers five pages. Adding it is about six hours, 480, and it moves delivery from the 14th to the 19th. Do you want me to add it, or keep the original date?",
      ],
    },
    {
      heading: "Never start with the alternative",
      paragraphs: [
        "Starting with it is out of scope reads as a door closing, even when the offer that follows is generous. Always start with yes, then name the cost, then the date consequence, then let the client choose.",
      ],
    },
    {
      heading: "The client's choice is always between two real options",
      paragraphs: [
        "Option A: add the change and accept the new date and price. Option B: keep the original scope and date. There is no Option C that preserves both the change and the original date.",
      ],
    },
    {
      heading: "The takeaway",
      paragraphs: [
        "Present one recommended option and one priced alternative. Name the cost and date for each. The client chooses, and the project stays honest.",
      ],
    },
  ],
};