/**
 * Pieces published off-site on Substack, Medium and Hashnode.
 *
 * The blog page renders one section per platform, but only for posts that have
 * a `url` — an unpublished draft must never appear as a card. The markdown for
 * each piece lives in `content/crossposts/` and is published with
 * `scripts/crosspost/publish.mjs`, which records the live URL in
 * `content/crossposts/published.json`.
 */
export type CrossPostPlatform = "substack" | "medium" | "hashnode";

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
    platform: "hashnode",
    title: "Offline-first document editing: the sync queue, the conflict, and the closed tab",
    excerpt:
      "A builder that works on a train is mostly a story about ordering: the outbox, the merge rule, and three failures that only appear in the wild.",
    date: "2026-11-29",
    readMinutes: 9,
    url: null,
  },
  {
    platform: "hashnode",
    title: "Signed, expiring share links: HMAC tokens, revocation, and what to log",
    excerpt:
      "A share link is an authorization decision you make once. The token, the revocation list, and the log entries that settle arguments.",
    date: "2026-11-29",
    readMinutes: 9,
    url: null,
  },
  {
    platform: "hashnode",
    title: "Row-level security for shared documents: policies that stop a link becoming a leak",
    excerpt:
      "Multi-tenant documents with clients, collaborators and anonymous links. The policies are six lines; the mistakes are all in the joins.",
    date: "2026-11-29",
    readMinutes: 8,
    url: null,
  },
];
