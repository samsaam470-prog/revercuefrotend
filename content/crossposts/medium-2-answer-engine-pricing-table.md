---
title: "What an answer engine actually does with your pricing table"
subtitle: "Three packages, two footnotes and a discount code walk into a summariser. Here is the part of the pipeline you can influence, and the part you cannot."
platform: medium
tags: ["aeo", "geo", "pricing", "content-strategy"]
readMinutes: 8
canonical: "https://revercue.co.uk/blog"
---

Search used to be a list. You ranked, someone clicked, they read your page. Answer engines changed the middle of that sentence: someone asks "what does a freelance checkout rebuild cost", and instead of a list of studios, they get four sentences and two citations.

Most advice about that shift is either vague ("be helpful") or impossible to act on ("get mentioned by journalists"). But there is a version of this you can test in an afternoon, on your own pricing page, with no tooling: read your page the way a retrieval system does, and see whether the honest answer is in it.

## The pipeline, minus the magic

Whatever model is behind the answer, the steps are roughly:

1. **Retrieve** candidate pages for the query.
2. **Extract** text from each — headings, paragraphs, tables, sometimes structured data.
3. **Select** passages that might answer the question.
4. **Compose** an answer, citing the passages it used.
5. **Post-check** for obvious contradictions or low confidence.

You cannot influence step 1 much beyond having pages that exist and are crawled. You have enormous influence over step 2, real influence over step 3, and indirect influence over step 4. That is the honest map, and it is more useful than a checklist of "AI SEO tips".

## Step 2: what survives extraction

Imagine your pricing page as a retrieval system sees it.

| What you built | What extraction gets |
| --- | --- |
| A `<table>` with real `<td>` cells | Row-and-column structure, usually intact |
| A CSS grid of `<div>`s | A flat stream of text, order ambiguous |
| Three pricing cards as images | Nothing, or alt text |
| A price inside a "starting from" sentence | The number, but not what it applies to |
| Prices per package in separate accordions | Text, if the content is in the DOM; not if it is fetched on open |
| A monthly/annual toggle | Only the default state |

If your prices are in a grid of divs, you are not invisible — you are ambiguous. The model sees "£2,400 £6,800 £14,000" with no reliable link between a number and a package. It will either pick one and hope, or describe your pricing as "ranging from £2,400", which is true, unhelpful, and now the sentence your future client read.

Real tables with headers fix this. Not because tables are magic, but because a table carries the association explicitly.

## Step 3: passages, not pages

Answer engines mostly quote spans, not documents. A span is usually a heading plus the paragraph or list under it. That has a direct consequence for how you write:

- A heading that is a question gets retrieved for that question.
- A paragraph with one claim gets quoted cleanly.
- A paragraph with three claims gets quoted badly, or split, or dropped.
- A list with the price in the last item gets truncated before the price.

So the structure that works is almost embarrassingly literal. Heading: "How much does a checkout rebuild cost?" Paragraph: "A six-week checkout rebuild is £8,400, fixed price, including two rounds of revision. The price assumes you have analytics in place; if not, add £1,200 for instrumentation."

That paragraph will be quoted nearly verbatim. It contains a number, a qualifier, and the condition under which the number changes. It is also exactly what a human wants to read. There is no trade-off here, which is why the advice keeps being repeated in different costumes.

## Step 4: the summary you cannot control

Here is the part people find uncomfortable: the model will compress you. If you sell three packages and the question is "how much does this cost", the answer is likely one number, not three.

You can influence which number by making the "typical" case explicit. A single sentence — "Most projects land in the middle package at £6,800" — gives the summariser a defensible thing to say. Without it, it picks the lowest number, because "starting from" is the phrasing most represented in its training data, and low numbers read as helpful.

That is the whole trick, and it has nothing to do with tricks. You are pre-answering the compression question honestly.

## What not to do

Three patterns that backfire, all common:

**Hiding prices to force a call.** The retrieval system finds no number, so it either says "pricing is not publicly available" — which is an answer, and a bad one — or it quotes a competitor who did publish. You do not win the call; you lose the citation.

**Keyword-stuffed headings.** "Affordable Freelance Checkout Rebuild Services UK Cheap" is now a passage that will never be selected, because it does not answer anything. Question-shaped headings are not an SEO trick; they are the retrieval unit.

**Contradicting yourself across pages.** Your pricing page says £8,400, your blog says "from £6,000", your proposal template says £7,500. Step 5 exists precisely to catch this. Consistency across pages is the cheapest credibility you can buy.

## A twenty-minute audit

Do this on your own pricing page, in a browser, with the CSS disabled.

1. Read the page top to bottom as text. Is the price of each package adjacent to its description?
2. Are the package names in headings, or only in styled divs?
3. Is there a date on the page? ("Prices reviewed November 2026" is enough.)
4. Does one paragraph state the typical project and its cost in one sentence?
5. Does the page answer "what is not included" anywhere?

Five answers, no tools. Most pages fail two of them, and both failures are usually fixable in an hour.

## Testing retrieval yourself

You cannot inspect a commercial retrieval index, but you can test the two things that decide whether you are retrievable: is the text extractable, and does the sentence exist?

A forty-line script answers both, and it is worth keeping in the repo so it runs whenever the pricing page changes.

```js
import { JSDOM } from "jsdom";

const html = await (await fetch("https://example.com/pricing")).text();
const doc = new JSDOM(html).window.document;

// 1. text as an extractor sees it
const text = doc.body.textContent.replace(/\s+/g, " ");

// 2. the sentence you want quoted
const claims = [
  "A six-week checkout rebuild is £8,400",
  "Most projects land in the middle package",
  "Prices reviewed November 2026",
];

for (const claim of claims) {
  console.log(text.includes(claim) ? "ok   " : "MISS ", claim);
}

// 3. is the price adjacent to its package name?
const table = doc.querySelector("table");
console.log("real table:", Boolean(table), "rows:", table?.rows.length ?? 0);
```

Running that against your own page is humbling the first time. Sentences you believe are on the page turn out to be split across elements, or inside an aria-label, or only in an image. Every MISS is a sentence you cannot be quoted on, regardless of how good the model is.

It also catches the most expensive failure mode: the sentence exists but with a different number than the one in your proposal template. Consistency is testable, so test it.

## Measuring without lying

Analytics for this is mostly guesswork, and it is worth being blunt about which parts are honest.

| Claim | Honest? | Why |
| --- | --- | --- |
| "We get X visits from AI assistants" | Rarely | Referrers are stripped or spoofed; category is new |
| "We are cited in Y answers" | Sometimes | Manually checkable, if you record the query and date |
| "Our pages are retrievable" | Yes | You can test extraction directly |
| "Our numbers agree across pages" | Yes | You can diff them |
| "AEO increased revenue by Z%" | Almost never | Attribution is not available at that resolution |

The two honest rows are the two you can control, and they are also the two that matter: retrievability and consistency. Build a small log of manual citation checks — query, assistant, date, whether you appeared, and the sentence used — and treat it as qualitative evidence, not a funnel. Ten entries over a quarter tells you more than a dashboard of invented attribution.

The trap is buying a tool that produces a confident percentage. A percentage implies a denominator, and nobody currently has a trustworthy one.

## The three pages that matter

If you only fix three pages, fix these.

1. **The pricing page.** The number people ask about, and the number most often buried.
2. **The service page for the thing you actually sell.** One offer, one paragraph, one price or range, one clear next step. Not a menu of nine capabilities.
3. **The comparison page, if you have one.** "X vs Y" queries are the most retrieval-friendly queries in existence, because the asker has already narrowed the question. A page that honestly compares your approach to the obvious alternative — including where the alternative wins — gets quoted far more than a page that only praises itself.

That last one is uncomfortable and it works. Answer engines are selected for answers that resolve a question. "It depends, here is how" resolves; "we are the best" does not.

## The honest caveat

Answer engines are non-deterministic and will sometimes get you wrong no matter what you do. Citations are not a funnel you can attribute cleanly, and a lot of "AI traffic" reporting is currently guesswork dressed as analytics. What you can measure is narrower and still worth having: whether your pages are retrievable at all, whether your numbers agree across pages, and whether the sentence you want quoted exists in a quotable form.

Also: this only works if the underlying offer is clear. A perfectly structured page for a confusing service produces a perfectly clear summary of confusion.

## FAQ

**Should I publish prices if my competitors do not?**
If you want to be in the answer, yes. If you genuinely cannot price without discovery, publish a range and the conditions that move it — that is still quotable and still honest.

**Do FAQ blocks help?**
They are the single highest-yield block on a pricing page, because the question is already the heading and the answer is already a paragraph. Keep them real; do not invent questions nobody asks.

**Does structured data matter here?**
It helps for facts a model wants exactly — price, currency, validity. It does not replace readable text. Do the text first.

## The shortcut

Revercue's pages are built so the price, the scope and the validity window are text in a table, with the same numbers in structured data. If you want the pattern without rebuilding your site, start at [revercue.co.uk](https://revercue.co.uk?utm_source=medium&utm_medium=post&utm_campaign=answer-engine-pricing).

Then disable the CSS on your own pricing page and read it. That is the audit.

And keep the audit script in the repo. A pricing page that agreed with itself in November and drifted by February is the normal case, not the exception — the check is cheap, and the day it fails you will be glad it ran without you.
