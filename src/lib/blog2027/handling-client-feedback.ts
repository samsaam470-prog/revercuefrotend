import type { BlogPost } from "../blog";

// Cluster A — handling client feedback. This group covers the everyday
// conversations that keep projects moving when scope is stable but comments
// keep arriving.
export const HANDLING_CLIENT_FEEDBACK_POST: BlogPost = {
  slug: "handling-client-feedback",
  title: "How to handle client feedback without losing momentum",
  excerpt:
    "Small feedback requests add up. A three-part sentence, a running log, and a weekly threshold keep the work visible and the budget intact.",
  date: "2026-11-28",
  readMinutes: 8,
  links: [
    { label: "Proposal approval", to: "/blog/proposal-approval" },
    { label: "Scope creep", to: "/blog/scope-creep" },
    { label: "Change requests", to: "/blog/change-request" },
  ],
  body: [
    {
      paragraphs: [
        "Clients often send feedback as a series of small remarks that seem harmless individually — a tweak here, a word change there, a quick opinion. Left unmanaged, these accumulate into days of unpaid work by the time the invoice arrives.",
        "The instinct is to absorb everything quietly, especially when the client seems happy. But quiet absorption creates a hidden cost that shows up as resentment at review time, and the client never learns where the boundary sits.",
      ],
    },
    {
      heading: "Name the boundary in writing",
      paragraphs: [
        "The scope document should list what is included, what is excluded, how many revision rounds are built in, and who the approved sign-off person is. Exclusions do most of the work because they are the first thing a client reads when a question arises.",
      ],
    },
    {
      heading: "Respond to every request the same way",
      paragraphs: [
        "Yes, we can do that. It is not in the current scope, which covers X. Adding it is about Y hours / Z pounds, and it moves the delivery date by Z days. Do you want me to add it, or keep the original date?",
        "Starting with yes keeps the relationship intact. Starting with it is out of scope reads as a door closing, even when the offer that follows is generous. Always attach a consequence to the date, because time is the currency clients feel most clearly.",
      ],
    },
    {
      heading: "Set a weekly threshold",
      paragraphs: [
        "Absorb small favours deliberately rather than resentfully. Say, 'I can fold this into the next round on Thursday, or I can quote it separately — whichever you prefer.' This keeps the favour available without making it free by default.",
        "Keep a simple log of requests and answers, even if it is a list in the project record. Two lines per request, dated, is enough to show at invoice time that the extra work was agreed rather than assumed.",
      ],
    },
    {
      heading: "When the client pushes back",
      paragraphs: [
        "If the client argues that something should be included, point at the document rather than at your memory. If it is genuinely implied, include it and say so. If it is not implied, hold the line calmly and offer the smallest version that fits the budget.",
        "If the client repeats the argument, the conversation is no longer about the page — it is about whether the project is viable as priced. That is a harder conversation, and it is much better held in week three than in week seven.",
      ],
    },
    {
      heading: "The takeaway",
      paragraphs: [
        "Feedback is cheapest to handle in the first hour. Name the boundary, answer every request with yes + cost + date, and let the client choose. Most will choose the original scope once the price is on the table, and the ones who choose the change will pay for it.",
      ],
    },
  ],
};