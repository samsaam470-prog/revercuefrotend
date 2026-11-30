import type { BlogPost } from "../blog";

// Cluster D — FAQ and boundaries. These articles answer the most common
// questions freelancers receive, and how to answer them without starting
// a negotiation.
export const FAQ_BOUNDARIES_POST: BlogPost = {
  slug: "faq-boundaries",
  title: "Frequently asked questions about scope and boundaries",
  excerpt:
    "Direct answers, priced choices, and a written scope prevent the most common client conflicts.",
  date: "2026-11-25",
  readMinutes: 6,
  links: [
    { label: "Proposal approval", to: "/blog/proposal-approval" },
    { label: "Scope creep", to: "/blog/scope-creep" },
    { label: "Change requests", to: "/blog/change-request" },
  ],
  body: [
    {
      paragraphs: [
        "Clients ask the same questions repeatedly. Most of them are really about where the boundary sits, even when they frame it as a request for a feature or a time estimate.",
      ],
    },
    {
      heading: "Should I charge for small changes?",
      paragraphs: [
        "Set a threshold in advance, such as anything under thirty minutes, and absorb it deliberately rather than resentfully. The point is that the decision is yours, not the client's default.",
      ],
    },
    {
      heading: "What if the client refuses to pay for any change?",
      paragraphs: [
        "Then the project has a fixed scope and a fixed date, and the answer to new requests is that something else has to come out. Offer the swap rather than the refusal.",
      ],
    },
    {
      heading: "Does a change request ruin the relationship?",
      paragraphs: [
        "A priced change with a choice attached usually improves it, because it shows the client you take their request seriously enough to plan it.",
      ],
    },
    {
      heading: "What if I already absorbed the work?",
      paragraphs: [
        "Say so once, plainly, and reset the boundary for what remains. You cannot invoice the past, but you can stop repeating it.",
      ],
    },
    {
      heading: "How do I price a change quickly?",
      paragraphs: [
        "Use your normal rate for the hours you can estimate, and add a contingency for the ones you cannot. A slightly generous quick quote is better than a precise one that arrives next week.",
      ],
    },
    {
      heading: "The takeaway",
      paragraphs: [
        "Most client questions about scope are really boundary questions. Answer them directly, price the choice, and refer to the written scope. That prevents the majority of conflicts before they start.",
      ],
    },
  ],
};