---
title: "Your PDF Is Invisible to Screen Readers, and the Fix Is Not a Plugin"
subtitle: "Tagged PDFs, reading order, and the four minutes of work that make a business document usable by everyone."
platform: hackernoon
tags: ["accessibility", "pdf", "webdev", "design"]
readMinutes: 6
canonical: "https://revercue.co.uk"
---

A document that looks right and reads as an empty rectangle is still broken. Most PDFs produced by web apps are exactly that: an image of text to a screen reader, a set of coordinates to a keyboard user, and a dead end for anyone who needs to copy a number out of a table.

The good news is that the fixes are small and mostly about structure you already have in your HTML. The bad news is that they are usually skipped because nobody tests the document, only the page it was generated from.

## What a screen reader actually needs

A tagged PDF carries a structure tree: headings, paragraphs, lists, tables with header cells, and an order. When the tags are missing, assistive technology falls back to guessing from text position, and the guess is often wrong: two-column layouts get read across the gutter, table cells lose their headers, and a sidebar becomes part of the body text.

When you generate from HTML in a modern renderer, you usually get tags for free if the source is semantic. `<div class="heading">` gives you nothing. `<h1>` gives you a heading. That is the first four minutes of work: stop using styled divs for structure.

```html
<article>
  <h1>Proposal for Northwind</h1>
  <p class="meta">Prepared 30 November 2026</p>

  <table>
    <caption>Scope and pricing</caption>
    <thead>
      <tr><th scope="col">Item</th><th scope="col">Amount</th></tr>
    </thead>
    <tbody>
      <tr><th scope="row">Discovery</th><td>£2,400</td></tr>
    </tbody>
  </table>
</article>
```

`<caption>`, `<thead>` and `scope` are what turn a grid of numbers into a table a screen reader can navigate cell by cell, announcing the column on every move.

## The things that still break after tagging

**Reading order vs visual order.** CSS positioning can put a callout box visually above the content while it sits last in the DOM. The structure tree follows the DOM. If the visual and logical orders disagree, screen reader users get one document and sighted users get another. Reorder the DOM, not the layout.

**Contrast in print.** A brand palette designed for a screen is often unusable on paper and worse in a PDF opened at 60% zoom. 4.5:1 for body text, 3:1 for large text, and check the light greys — most of them are around 2.8:1.

**Colour as the only signal.** "Overdue" in red, "paid" in green. Add a word. This costs nothing and fixes the document for a colour-blind reader, a printed copy, and a black-and-white screenshot pasted into Slack.

**Form fields without labels.** If you use AcroForm fields, each one needs a `/TU` tooltip and a tab order. Unlabelled fields read as "edit text" and the user has no idea which one.

**Images that carry meaning.** Decorative dividers should be marked as artefacts so they are skipped. A chart needs an alternative: either alt text that states the conclusion, or a data table appended after it. "Chart" is not alt text.

## What to test, in order

1. Open the PDF and press Tab. Every interactive element gets focus in a sensible order, and focus is visible.
2. Reflow at 200% zoom. Text does not overlap or clip. (This is a legal requirement in several jurisdictions, not a nicety.)
3. Run the document through a PDF accessibility checker. It will flag untagged content, missing titles, and untagged tables. It will not catch bad reading order; a human has to.
4. Listen to it. A screen reader over a two-page proposal takes four minutes and finds things a checker never will: "link, link, link" for a repeated URL, or a heading level skipped from h1 to h4.

If you can only do one, do the listening test on your most important document, once. It reorders your priorities permanently.

## Where the structure has to come from

The mistake is treating accessibility as a post-processing step on the PDF. By the time you have a PDF, the semantics are already gone or already there; you cannot recover an `<h2>` from 18-point bold text reliably.

So the real work is upstream: the document model that renders to HTML should name its blocks. A heading is a heading because the model says `type: "heading", level: 2`, not because it has a font size. That same model produces a good HTML page, a tagged PDF, and a clean Markdown export, which is the cheapest way to know the structure is real.

## The honest trade-off

Tagged PDFs from headless Chrome are decent, not perfect. Complex multi-column layouts, footnotes, and tables spanning pages will produce structure trees you would not have designed by hand. If you need publication-grade tagging, you need a real PDF library with an explicit tag tree, which is a different project.

For business documents — proposals, invoices, statements — the semantic HTML plus a modern renderer is enough, and it is dramatically better than what most tools ship.

Revercue renders proposals from a block model that names headings, tables and callouts, so the HTML page, the PDF and the exported Markdown all carry the same structure. Same source, three outputs, one of which a screen reader can actually use.

Open your last PDF with a screen reader. It is a four-minute test and it will change what you build next.
