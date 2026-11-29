---
title: "Twelve fields that make a client document machine-readable"
subtitle: "A proposal that a person can read and a parser can lift. The schema is smaller than you think, and the order of the fields matters more than the format."
platform: medium
tags: ["data-modelling", "schema-org", "aeo", "documents"]
readMinutes: 8
canonical: "https://revercue.co.uk/blog"
---

Every document you send is read at least twice: once by a human deciding whether to reply, and once by something that extracts facts and puts them in a summary. The second read is unforgiving. It has no patience for layout, no ability to see your elegant two-column price block rendered as an image, and no way to ask you a clarifying question.

The fix is not a tool. It is a fixed set of fields, in a fixed order, written as text. Twelve of them cover almost every proposal, contract, invoice and intake form a small studio sends.

## The twelve

| # | Field | Why it exists |
| --- | --- | --- |
| 1 | Document type | "Proposal" vs "Contract" changes every downstream interpretation |
| 2 | Title | The project name in the client's words |
| 3 | Issuer | Legal entity, not a Gmail display name |
| 4 | Recipient | Company and the person you actually address |
| 5 | Issued date | Anchors every relative phrase in the document |
| 6 | Valid until | The single most-quoted field after price |
| 7 | Currency | Explicit, always — `GBP`, not `£` alone |
| 8 | Total | A number, in text, not in an image |
| 9 | Line items | Quantity, unit, price; one row per deliverable |
| 10 | Timeline | Start date and duration in days or weeks |
| 11 | Terms | Payment schedule, revision rounds, change rule |
| 12 | Status | Draft, sent, accepted, expired — machine-visible |

That is the whole schema. If your document has these twelve as text, a language model can answer "what does this cost, what is included, when does it start, is it still valid" without guessing. If any one is missing, it will guess, and its guess is what your client reads.

## Why order matters as much as presence

Extraction follows reading order more often than you would like. Two documents with identical fields but different orders produce different summaries.

Put the four decision fields first: type, title, total, valid until. Then the parties. Then the line items and timeline. Then terms. Then status.

The reason is not aesthetic. A summariser that truncates — because the page is long, or the context window is small, or the user asked for a short answer — keeps the beginning. If the beginning is "About us, our philosophy, our process", the summary is vibes. If it is the price and the date, the summary is the deal.

## Making it real: JSON-LD in the page

The cheapest upgrade to a document page is structured data. It costs twenty lines and it lets a crawler skip the guesswork.

```json
{
  "@context": "https://schema.org",
  "@type": "Offer",
  "name": "Checkout rebuild — proposal",
  "identifier": "PRO-2026-114",
  "dateIssued": "2026-11-28",
  "priceValidUntil": "2026-12-12",
  "priceCurrency": "GBP",
  "price": "8400.00",
  "seller": {
    "@type": "Organization",
    "name": "Revercue Studio Ltd",
    "url": "https://revercue.co.uk"
  },
  "itemOffered": {
    "@type": "Service",
    "name": "Six-week checkout rebuild",
    "description": "Discovery, rebuild of the checkout flow, two revision rounds, handover."
  }
}
```

Three notes from doing this in production.

First, `priceValidUntil` is the field that pays for itself. It is the difference between "this may still be available" and "this offer closed on 12 December".

Second, keep the JSON-LD consistent with the visible text. When they disagree, extractors trust the page less, and some will refuse to quote either. Consistency is a ranking property, not just a nicety.

Third, do not put the JSON-LD on a page that requires a session. A crawler cannot log in, so the structured data is invisible where it matters.

## The fields people skip, and what it costs

**Currency.** `£8,400` is ambiguous to a parser trained mostly on `$` and to a human reading a forwarded screenshot on a phone in another country. `GBP 8,400` is unambiguous.

**Issued date.** Without it, "valid for 14 days" is unanchored, and a summary will either omit the deadline or invent one.

**Status.** This is the field nobody includes and everybody needs. A proposal that was superseded last month still renders perfectly. If the page cannot say "superseded", the reader assumes "current". One visible word fixes a whole class of embarrassing forwards.

**Line items with quantities.** "Two rounds of revision" is a line item. "Reasonable revisions" is a future argument. Anything you would have to interpret in a dispute belongs in a field with a number.

## A generator, in forty lines

If you are building this yourself, the pattern is a single source of truth and two renderers — HTML for humans, JSON-LD for machines — from the same object.

```ts
type Proposal = {
  id: string;
  title: string;
  issuer: { name: string; url: string };
  recipient: string;
  issued: string;      // ISO date
  validUntil: string;  // ISO date
  currency: string;
  items: { label: string; qty: number; unit: number }[];
  startsOn: string;
  terms: string[];
  status: "draft" | "sent" | "accepted" | "expired";
};

const total = (p: Proposal) =>
  p.items.reduce((sum, i) => sum + i.qty * i.unit, 0).toFixed(2);
```

Render the total into the visible page as text, and into the JSON-LD as the same string. Then write one test that asserts they match, because the day they drift is the day a client quotes a number you did not intend.

## The validation layer

A schema is only worth the checks that keep it true. Four assertions catch nearly every real failure, and they take an afternoon to write once.

```ts
function assertProposal(p: Proposal, html: string, ld: unknown) {
  const sum = p.items.reduce((s, i) => s + i.qty * i.unit, 0);
  if (Math.abs(sum - Number(p.total)) > 0.005) throw new Error("total != line items");
  if (Date.parse(p.validUntil) <= Date.parse(p.issued)) throw new Error("validUntil before issued");
  if (!/^[A-Z]{3}$/.test(p.currency)) throw new Error("currency must be ISO 4217");
  const jsonLd = JSON.stringify(ld);
  if (!jsonLd.includes(p.total)) throw new Error("structured data disagrees with the page");
  if (!html.includes(p.title)) throw new Error("title missing from rendered text");
}
```

That last check looks trivial and is the one that has saved me twice: a render that fell back to a placeholder title, so the page displayed "Untitled proposal" while the structured data confidently announced the real one. Two readers, two different documents, one bug that no visual review would catch.

The other three are the arithmetic failures. Totals that drift from line items after a discount is applied manually. A validity window that ends before it starts because someone copied last quarter's dates. A currency written as `£` in the page and `GBP` in the schema, which is not a mismatch a human notices and is exactly the mismatch an extractor treats as uncertainty.

Run the assertions in CI, not in your head. A proposal generator that can emit a wrong total is a proposal generator that will.

## Migrating a library you already have

You will not rewrite twenty past documents, and you should not try. The useful move is to convert the ones that can still be quoted.

Start with the three most recent sent proposals. For each, extract the twelve fields into a spreadsheet by hand. It takes about fifteen minutes per document and it tells you two things immediately: which fields your template was consistently missing, and which numbers you would now write differently.

Then fix the template, not the archive. New documents carry all twelve fields; old ones stay as they are, with an end date attached so they stop circulating. The archive is a record of what you sent, not a product you are maintaining.

The one exception is a document a client still references — a contract with an ongoing engagement, a proposal that turned into a project. Those are worth converting, because they are the ones that get forwarded to new people, and they are the ones where a missing field causes a real conversation rather than an academic one.

## Where the schema should live

One decision determines whether the twelve fields survive contact with a real codebase: is the schema a type, a database table, or a convention?

A type is the cheapest start and the fastest to break, because nothing stops a second renderer from inventing its own shape. A table is the most durable and the heaviest, and it forces every document through a migration whenever a field changes. A convention is what most people have without admitting it, and it is why two pages of the same site disagree about the price.

The version I have found workable is a type plus a single render function, with the type exported from one module and imported everywhere. Documents are stored as JSON validated against the type at the boundary — on create, on update, on render — so a malformed document cannot reach a page.

```ts
import { z } from "zod";

const ProposalSchema = z.object({
  id: z.string(),
  title: z.string().min(1),
  issued: z.string().date(),
  validUntil: z.string().date(),
  currency: z.string().length(3),
  total: z.string().regex(/^\d+\.\d{2}$/),
  items: z.array(z.object({ label: z.string(), qty: z.number().positive(), unit: z.number().nonnegative() })).min(1),
  status: z.enum(["draft", "sent", "accepted", "expired"]),
});

type Proposal = z.infer<typeof ProposalSchema>;
```

The `total` as a string is deliberate. Money in floats drifts; money in a string with two decimals is exact, and it renders identically in the page and in the structured data. The day you need to sum a hundred invoices you will be glad you did not store `8400.000000001`.

Keep the schema versioned — a `schemaVersion` field on the document — so an old proposal can be rendered by the code that understood it. Without that, every schema change is a migration of documents nobody is looking at, which is the kind of work that never gets prioritised and never stops being needed.

## The honest caveat

Structured data does not guarantee a citation, and a citation is not a sale. What it guarantees is that when a machine does read the page, it reads the right number. That is a smaller promise than most "AEO" advice makes, and it is the one that holds up.

There is also a real limit: none of this survives a PDF generated from a screenshot-heavy deck, and none of it survives a link behind a login. If your workflow ends in an image, the schema is decoration.

## FAQ

**Do I need JSON-LD if the page is plain HTML with clear headings?**
It helps, but headings and text go a long way. Do the twelve fields first; add structured data when you want the extra precision.

**Should invoices use the same schema?**
Mostly. Swap `Offer` for `Invoice`-style fields and add an invoice number and a due date. The decision fields — total, currency, due, issuer — are identical.

**Does this leak anything to competitors?**
Your price is already on the page. The schema makes it quotable, which is the point. If you do not want a number quoted, do not send a document containing it.

## The shortcut

Revercue documents are built on this schema: every proposal, contract, form and invoice carries the same twelve fields, renders as text, and exposes them as structured data. If you would rather not maintain the renderer, start at [revercue.co.uk](https://revercue.co.uk?utm_source=medium&utm_medium=post&utm_campaign=twelve-fields).

Twelve fields. One order. Two renderers. That is the whole trick.

If you take one thing from this: the schema is not for the machine. It is for you, six months from now, when a client asks why the number on the page differs from the number in the email, and you need an answer that is not a shrug.
