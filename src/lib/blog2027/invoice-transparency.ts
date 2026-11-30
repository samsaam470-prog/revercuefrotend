import type { BlogPost } from "../blog";

// Cluster C — invoice transparency. These articles cover how to make
// invoices read as a fair record of what was agreed, not a surprise.
export const INVOICE_TRANSPARENCY_POST: BlogPost = {
  slug: "invoice-transparency",
  title: "Why your invoice should not be a surprise",
  excerpt:
    "An invoice that shows the scope, the changes, and the date shift lets the client see exactly what they are paying for — and why.",
  date: "2026-11-26",
  readMinutes: 7,
  links: [
    { label: "Proposal approval", to: "/blog/proposal-approval" },
    { label: "Scope creep", to: "/blog/scope-creep" },
    { label: "Change requests", to: "/blog/change-request" },
  ],
  body: [
    {
      paragraphs: [
        "A freelancer who absorbs scope changes quietly and then sends an inflated invoice at the end creates the feeling of a bait-and-switch. The client feels ambushed; the freelancer feels unpaid for the work they did deliver.",
      ],
    },
    {
      heading: "Show the scope on every invoice",
      paragraphs: [
        "Include a one-line summary of what the project covers: 'Five pages, two rounds of revision, one approver.' When a change is invoiced, list it separately: 'Additional page — 6 hours, 480.'",
      ],
    },
    {
      heading: "Itemise change requests",
      paragraphs: [
        "Never bundle multiple changes into a single line item. Each change gets its own line: the description, the hours, the rate, the total, and the date shift. The client can see what they are paying for, and they can choose which changes to accept.",
      ],
    },
    {
      heading: "Record the date shift explicitly",
      paragraphs: [
        "When a change moves the delivery date, state it on the invoice: 'Date moved from November 28 to December 2 — two days added for the additional page.' The client knows why the date changed, and the freelancer has a record of the agreement.",
      ],
    },
    {
      heading: "The takeaway",
      paragraphs: [
        "An invoice is a record of agreement, not a demand. Show the scope, itemise changes, and record date shifts. The client who can see exactly what they are paying for is less likely to question the total, and the freelancer who documents the agreement is paid fairly.",
      ],
    },
  ],
};