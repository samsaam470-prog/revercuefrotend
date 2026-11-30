/**
 * Pieces published off-site on Substack, Medium, Hashnode and Hacker Noon.
 *
 * The blog page renders one section per platform, but only for posts that have
 * a `url` — an unpublished draft must never appear as a card. The markdown for
 * each piece lives in `content/crossposts/` and is published with
 * `scripts/crosspost/publish.mjs`, which records the live URL in
 * `content/crossposts/published.json`.
 */
export type CrossPostPlatform =
  | "substack"
  | "medium"
  | "hashnode"
  | "hackernoon";

export interface CrossPost {
  platform: CrossPostPlatform;
  title: string;
  excerpt: string;
  date: string;
  readMinutes: number;
  /** Live post URL. `null` while the piece is still a draft. */
  url: string | null;
}

export const CROSSPOST_PLATFORMS: Record<
  CrossPostPlatform,
  { name: string; home: string | null; blurb: string }
> = {
  substack: {
    name: "Substack",
    home: "https://revercue.substack.com/",
    blurb:
      "Essays on client documents, sent to the newsletter: what the artefact you hand over is really doing, and how to make it survive a forward.",
  },
  medium: {
    name: "Medium",
    home: "https://medium.com/@tripcue.official",
    blurb:
      "Longer technical pieces on the same idea, written for people who build: schemas, answer engines and the clocks a document runs on.",
  },
  hashnode: {
    name: "Hashnode",
    home: "https://revercue.hashnode.dev/",
    blurb:
      "Engineering deep dives from the build: offline sync queues, signed share links and the Postgres policies behind them.",
  },
  hackernoon: {
    name: "Hacker Noon",
    home: "https://hackernoon.com/u/muhammadabdullah",
    blurb:
      "Longer pieces for engineers: browser encryption, deterministic PDFs, webhook idempotency and the accessibility of the documents we send.",
  },
};

export const CROSSPOSTS: CrossPost[] = [
  {
    platform: "substack",
    title: "The document is the product now",
    excerpt:
      "Your client never buys the process, only the artefact that survives it. Three readers now open the same file, and one of them does not scroll.",
    date: "2026-11-29",
    readMinutes: 8,
    url: "https://revercue.substack.com/p/the-document-is-the-product-now",
  },
  {
    platform: "substack",
    title: "The eleven-minute proposal",
    excerpt:
      "Two people read what you send: the one who decides, and the one who summarises it for them. Write for the second and the first relaxes.",
    date: "2026-11-29",
    readMinutes: 8,
    url: "https://revercue.substack.com/p/the-eleven-minute-proposal",
  },
  {
    platform: "substack",
    title: "The quiet economics of a link that expires",
    excerpt:
      "Every link is a small promise about time. Three clocks govern a document, and most tools only show you one of them.",
    date: "2026-11-29",
    readMinutes: 8,
    url: "https://revercue.substack.com/p/the-quiet-economics-of-a-link-that",
  },
  {
    platform: "medium",
    title: "Twelve fields that make a client document machine-readable",
    excerpt:
      "A proposal a person can read and a parser can lift. The schema is smaller than you think, and the order of the fields matters more than the format.",
    date: "2026-11-29",
    readMinutes: 8,
    url: "https://medium.com/@tripcue.official/twelve-fields-that-make-a-client-document-machine-readable-655b0d60bd94",
  },
  {
    platform: "medium",
    title: "What an answer engine actually does with your pricing table",
    excerpt:
      "Retrieval, extraction, selection, composition. The part of the pipeline you can influence, and the part you cannot.",
    date: "2026-11-29",
    readMinutes: 8,
    url: "https://medium.com/@tripcue.official/what-an-answer-engine-actually-does-with-your-pricing-table-e631d426703a",
  },
  {
    platform: "medium",
    title: "The four clocks of a document",
    excerpt:
      "Sent, viewed, decided, expired. Most tools record one of them and call it analytics; the gap between the other three is where deals die.",
    date: "2026-11-29",
    readMinutes: 8,
    url: "https://medium.com/@tripcue.official/the-four-clocks-of-a-document-326a76e088a2",
  },
  {
    platform: "medium",
    title: "Sharing proposals effectively: beyond the PDF",
    excerpt:
      "A proposal link can do more than deliver a document — it can carry choices, questions, and tracking that a dead file cannot",
    date: "2026-11-30",
    readMinutes: 8,
    url: "https://medium.com/@tripcue.official/sharing-proposals-effectively-beyond-the-pdf",
  },
  {
    platform: "medium",
    title: "Embedded questions in proposals, not email threads",
    excerpt:
      "Every question sent by email is a pause, and pauses are where proposals die. An embedded question keeps the answer next to the scope it belongs to.",
    date: "2026-11-30",
    readMinutes: 7,
    url: "https://medium.com/@tripcue.official/embedded-questions-in-proposals-not-email-threads",
  },
  {
    platform: "medium",
    title: "Tracking what happens after you send",
    excerpt:
      "A PDF is a photograph of a conversation that has not happened yet. You export it, you send it, and then you wait in the dark.",
    date: "2026-11-30",
    readMinutes: 7,
    url: "https://medium.com/@tripcue.official/tracking-what-happens-after-you-send",
  },
  {
    platform: "hashnode",
    title: "Offline-first document editing: the sync queue, the conflict, and the closed tab",
    excerpt:
      "A builder that works on a train is mostly a story about ordering: the outbox, the merge rule, and three failures that only appear in the wild.",
    date: "2026-11-30",
    readMinutes: 9,
    url: "https://revercue.hashnode.dev/offline-first-document-editing-the-sync-queue-the-conflict-and-the-closed-tab",
  },
  {
    platform: "hashnode",
    title: "Signed, expiring share links: HMAC tokens, revocation, and what to log",
    excerpt:
      "A share link is an authorization decision you make once. The token, the revocation list, and the log entries that settle arguments.",
    date: "2026-11-30",
    readMinutes: 9,
    url: "https://revercue.hashnode.dev/signed-expiring-share-links-hmac-tokens-revocation-and-what-to-log",
  },
  {
    platform: "hashnode",
    title: "Row-level security for shared documents: policies that stop a link becoming a leak",
    excerpt:
      "Multi-tenant documents with clients, collaborators and anonymous links. The policies are six lines; the mistakes are all in the joins.",
    date: "2026-11-30",
    readMinutes: 8,
    url: "https://revercue.hashnode.dev/row-level-security-for-shared-documents-policies-that-stop-a-link-becoming-a-leak",
  },
  {
    platform: "hashnode",
    title:
      "An audit log for shared documents: what to record, what to skip, and why append-only is not enough",
    excerpt:
      "If a client asks who opened the proposal and when, the answer has to be a query rather than an investigation. The table, the write path, and the three things that make it useless anyway.",
    date: "2026-11-30",
    readMinutes: 8,
    url: "https://revercue.hashnode.dev/an-audit-log-for-shared-documents-what-to-record-what-to-skip-and-why-append-only-is-not-enough",
  },
  {
    platform: "hackernoon",
    title:
      "Encrypting a shared link in the browser: keys, fragments, and the recovery problem",
    excerpt:
      "A capability URL is easy to build and hard to get right: AES-GCM, a key in the fragment, and the four places it quietly fails in production.",
    date: "2026-11-30",
    readMinutes: 8,
    url: null,
  },
  {
    platform: "hackernoon",
    title:
      "Your HTML-to-PDF pipeline is nondeterministic, and that is a testing problem",
    excerpt:
      "Same input, different bytes: fonts, the clock, page breaks and remote images, plus the paged-media rules that remove all four.",
    date: "2026-11-30",
    readMinutes: 7,
    url: null,
  },
  {
    platform: "hackernoon",
    title:
      "Webhooks that fire twice: idempotency for people who do not have a platform team",
    excerpt:
      "Retries, at-least-once delivery and the four columns that stop a duplicate from becoming a double charge.",
    date: "2026-11-30",
    readMinutes: 7,
    url: null,
  },
  {
    platform: "hackernoon",
    title: "Your PDF is invisible to screen readers, and the fix is not a plugin",
    excerpt:
      "Tagged PDFs, reading order, and the four minutes of semantic HTML that make a business document usable by everyone.",
    date: "2026-11-30",
    readMinutes: 6,
    url: null,
  },
];
