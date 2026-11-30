---
title: "Your HTML-to-PDF Pipeline Is Nondeterministic, and That Is a Testing Problem"
subtitle: "Same input, different bytes. Four sources of drift, and the paged-media rules that remove them."
platform: hackernoon
tags: ["javascript", "pdf", "testing", "webdev"]
readMinutes: 7
canonical: "https://revercue.co.uk"
---

A document generator has one property that is easy to miss and expensive to lose: the same input must produce the same output. Not "looks the same". The same bytes.

The moment a client signs a PDF and later downloads it again for their records, byte equality is the only thing that lets you say "this is the document you signed" without a database of every rendering. It is also the only way to write a regression test that means anything.

Most HTML-to-PDF pipelines fail this quietly. Here are the four sources of drift I have hit, and what to do about each.

## Drift one: fonts

Headless Chrome renders with whatever fonts the container has. If your CSS says `font-family: Inter, system-ui, sans-serif` and the container has no Inter, the text is laid out in a different font with different metrics. Line breaks move. Page breaks move. A four-page document becomes five.

The fix is to embed, not to hope:

```css
@font-face {
  font-family: "Inter";
  src: url("/fonts/Inter-Regular.woff2") format("woff2");
  font-weight: 400;
  font-display: block;
}
```

`font-display: block` matters here. Without it, the renderer may print a fallback if the font has not loaded by the time it decides to lay out, which is a race you will lose once in a thousand runs and then spend two days trying to reproduce.

Also subset the font, and pin the version. A font company that ships an update with adjusted kerns changes every PDF you produce from that day forward.

## Drift two: the clock

Anything that renders "today" into the document — a date in the header, a "valid until" line — makes the output a function of when you ran it. That is fine in production and fatal for tests.

Inject the clock. Every date in the document should come from a single `now` value passed into the renderer, so a test can pin it and a re-render can reproduce a historical document exactly.

```ts
type RenderCtx = { now: Date; locale: string; buildId: string };
```

`buildId` is the sneaky one. If the footer says "v1.4.2", the PDF changes when you deploy, even though the document did not. Either keep the version out of the signed artefact or store the build id with the signature so you can explain the difference later.

## Drift three: page breaks

Print layout is where CSS gets strange. `break-inside: avoid` is respected inconsistently, `orphans` and `widows` are partially supported, and a table that nearly fits will sometimes split and sometimes not depending on sub-pixel rounding.

The rules that actually hold in Chromium's print path:

```css
@page {
  size: A4;
  margin: 18mm 16mm;
}

section, .card, tr {
  break-inside: avoid;
}

h2, h3 {
  break-after: avoid;
}

table { border-collapse: collapse; }
```

Keep the work away from the edges of the page. If a section is 95% of a page tall, it will be pushed and you will get a mostly blank page. Cap section heights or let the content flow; do not tune it to one document.

And test with a long document. The bugs are always on page 4.

## Drift four: images and external resources

Any `src` pointing at a remote URL makes the render depend on that URL being up, and on the same bytes being behind it. A logo that gets re-exported at a different DPI changes the output.

Inline the images as data URLs, or serve them from the same build with content hashes. Then a render is reproducible offline, which is also what you want when the renderer runs in a container with no egress.

```ts
const logo = `data:image/png;base64,${await readFile("logo.png", "base64")}`;
```

## Testing byte equality is easier than it sounds

You do not need to compare entire PDFs. Compare a hash of the text layer plus a hash of the rendered page images:

```ts
const pdf = await render(ctx);
const layers = await extractText(pdf);        // deterministic from the PDF
expect(sha256(layers)).toBe(fixture.hash);
```

Text extraction is stable across renderer versions when the content is stable, and it catches the failures that matter: a missing section, a changed total, a page that lost its header. Pixel comparison catches layout drift, but it also fails on font hinting changes between Chrome versions, so pin the renderer image and only then compare pixels.

Store fixtures for three cases: the shortest document you allow, the longest, and one with a table that spills across a page. Those three catch almost everything.

## The part nobody likes

The deterministic pipeline is slower. You cannot use the system Chrome, you cannot skip font loading, you cannot fetch images over the network. Every one of those constraints costs a few hundred milliseconds per render.

You pay it because the alternative is a document system where "the PDF changed" is a thing you cannot explain. For invoices, proposals, and anything with a signature attached, being able to say "this render is identical to that render, here is the hash" is worth more than the milliseconds.

Revercue generates proposals this way: pinned fonts, injected clock, inlined images, and a text-layer hash stored next to the document so a re-download can be checked rather than trusted.

Render twice in CI. If the hashes differ, you have a bug that will eventually reach a client.
