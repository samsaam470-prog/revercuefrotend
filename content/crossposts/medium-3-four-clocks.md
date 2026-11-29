---
title: "The four clocks of a document"
subtitle: "Sent, viewed, decided, expired. Most tools record one of them and call it analytics. The gap between the other three is where deals quietly die."
platform: medium
tags: ["analytics", "documents", "product-design", "freelancing"]
readMinutes: 8
canonical: "https://revercue.co.uk/blog"
---

A document has a life, and like most lives it is easier to reason about in phases. For client work there are four, and each one has its own clock: when it was sent, when it was first opened, when the decision happened, and when it stopped being valid.

The interesting number is never any single timestamp. It is the gap between two of them.

## Clock one: sent

You know this one. It is in your email client. It is also the least useful, because it only proves intent.

What matters is what you sent, exactly. Two proposals with the same title and different scope, sent a week apart, are indistinguishable in an inbox. If your document has an identifier — `PRO-2026-114`, a version, a date — then "which one did they agree to" has an answer nine months later.

## Clock two: first viewed

This is the clock that makes people anxious, and the anxiety is usually misplaced. A "viewed" event means a page loaded. It does not mean a human read it, and it certainly does not mean they read all of it.

Three reasons a view is not a read:

- Link previews. Slack, email clients and messaging apps fetch the page to render a thumbnail. That is a view.
- Forwarding. The client's assistant opens it, then their boss opens it, then their boss's boss. Three views, one decision.
- The second open. People open a document once to confirm it exists and again when they actually read it, usually days later.

So a single view at 9am on a Monday is weak evidence. Two views in the same session, with scrolling, is stronger. A view followed by a second visit the next morning is the strongest cheap signal you get: they thought about it overnight.

The design implication: do not notify on the first view. Notify on the pattern — first view, then a return. That is a "they are deciding" signal rather than a "the link works" signal.

## Clock three: decided

This one is usually missing entirely, which is odd because it is the only clock that produces money.

A decision is an event with a timestamp, an actor and an outcome: accepted, declined, or asked for a change. In most freelance workflows it exists only as an email somewhere, which means it cannot be queried, counted, or compared across quarters.

If you are building this, the cheapest version is a status field that a person flips, plus an audit row: who changed it, from what, to what, when. Not a workflow engine. One enum and one append-only table.

> Win rate is not a number you compute at the end of the year. It is a byproduct of recording when a decision happened.

## Clock four: expired

The clock nobody sets, and the one that generates the most awkward conversations.

Expiry has two halves that people conflate: the offer expiring (a business fact, stated in the document) and the link expiring (an access fact, enforced by your system). They should be related but not identical. A sensible default is that the link outlives the offer by a couple of weeks, because finance teams are slower than the person who said yes.

When expiry is explicit, the follow-up writes itself: "the proposal closed on the 12th, here is a reissued version at current rates". When it is implicit, the follow-up is a guess about whether the client is late or gone.

## What the gaps tell you

Put the four clocks in a row and the interesting metrics fall out of the differences.

| Gap | What it means | What to do |
| --- | --- | --- |
| Sent → first view, under 1 hour | They were waiting for it | Follow up same day; the decision is warm |
| Sent → first view, over 4 days | It is buried | One short nudge, no guilt, no novel |
| First view → return view | Real consideration | Answer the unasked question; do not discount yet |
| Return view → decision, over 7 days | Something is stuck | Ask what is blocking, not whether they are interested |
| Decision → expired | A process failure, not a sales failure | Shorten the validity window or the approval chain |

None of this needs a data team. It needs four timestamps and the honesty to look at them.

## Designing the events

If you are building document tooling, the temptation is to log everything: scroll depth, section dwell time, device, referrer. Most of it is noise that costs you storage and produces dashboards nobody opens.

Start with four events and their properties:

```ts
type DocEvent =
  | { type: "sent"; docId: string; at: string; channel: "email" | "link" }
  | { type: "viewed"; docId: string; at: string; sessionId: string }
  | { type: "decided"; docId: string; at: string; outcome: "accepted" | "declined" | "change"; actor: string }
  | { type: "expired"; docId: string; at: string };
```

Four names, one table, indexed by `docId`. You can compute every gap above with a single group-by, and you can answer "how many of last quarter's proposals were decided before expiry" without asking anyone.

The naming matters more than people expect. Call the second event `opened` rather than `viewed` and you stop over-reading it; call the third `decided` rather than `converted` and you stop pretending a document is a funnel.

## Privacy, briefly and seriously

Tracking a document means tracking a person's behaviour. Three rules keep that from becoming creepy:

1. Tell them. One line in the document footer: "This link records when it is opened."
2. Do not record what you would not say out loud. Section-level dwell time is fine if it helps you answer a question they asked. Screenshots of their cursor are not.
3. Keep it for a stated period. A retention rule you can quote is a feature, not paperwork.

The moment a client discovers tracking they did not know about, every later analysis is suspect. Consent is cheaper than damage control.

## Building the table

Four events, one append-only table. Append-only matters: a document's history is evidence, and evidence you can update is not evidence.

```sql
create table doc_events (
  id          bigserial primary key,
  doc_id      uuid not null,
  kind        text not null check (kind in ('sent','viewed','decided','expired')),
  occurred_at timestamptz not null default now(),
  actor       text,          -- user id, or 'link' for anonymous shares
  session_id  text,          -- views only, to collapse repeat loads
  outcome     text,          -- decided only: accepted | declined | change
  meta        jsonb not null default '{}'::jsonb
);

create index on doc_events (doc_id, occurred_at);
create index on doc_events (kind, occurred_at);
```

The gaps become one query. Sent to first view, per document, in the last quarter:

```sql
select d.id,
       min(e.occurred_at) filter (where e.kind = 'sent')   as sent_at,
       min(e.occurred_at) filter (where e.kind = 'viewed') as first_view,
       min(e.occurred_at) filter (where e.kind = 'decided') as decided_at,
       min(e.occurred_at) filter (where e.kind = 'expired') as expired_at
from documents d
join doc_events e on e.doc_id = d.id
where d.created_at > now() - interval '90 days'
group by d.id;
```

Two details make this survivable. `session_id` on views lets you collapse a page refresh into one event without losing the fact that they came back an hour later — group by session, then count distinct sessions per day. And `outcome` on decisions means "declined" is a first-class result rather than an absence of data, which is the difference between a win rate you can trust and one that quietly counts silence as a loss.

One thing to resist: adding a `status` column to `documents` and deriving analytics from it. A column holds the current state; the table holds the history. You need the history to answer "how long did this sit before someone decided", and you cannot reconstruct it from a column that was overwritten.

## What to show the client

Almost none of this belongs in the client's view. There is a narrow, useful exception.

Showing a client "viewed 6 times" is surveillance with a dashboard. Showing them "this offer closes on 12 December, and the link closes on 11 January" is a service. The second one gives them the same information you have, framed as their decision rather than your monitoring.

A rule that keeps this humane: never send a message that quotes their behaviour back at them ("I see you opened this three times"). Do use your own copy of the data to decide when to send a message that helps — a nudge the day before expiry, a reissue when the scope changed.

## Retention, briefly

Keep events for as long as you might need to answer a question about a document, and no longer. For freelance work that is typically the life of the engagement plus the period your accountant or insurer cares about — call it two years — after which the events can be aggregated and the raw rows dropped.

Aggregating rather than deleting is the compromise that keeps the analytics honest: monthly counts per outcome survive, individual browsing history does not. Write the rule down, put it in the footer, and then actually run the job that enforces it. A retention policy nobody executes is a sentence in a privacy page.

## The honest caveat

Timestamps are not intentions. People open documents in meetings where they are not the decision-maker, and they accept things they later regret. Analytics tell you where attention went; they do not tell you why. The most valuable data in this whole system is still a two-line reply that says "the price is the issue".

And if you are a solo freelancer with six proposals a month, you may not need a dashboard at all. You need to know which proposal is old enough to nudge. One sorted list, sorted by first view, is enough.

## FAQ

**How long should I wait before following up?**
Two working days after the first view, or five after sending if there was no view. Shorter reads as pressure; longer reads as indifference.

**Should I notify clients that I track opens?**
Yes, in one plain line. It changes nothing about your data and everything about trust.

**Is "time on page" useful?**
Rarely. A long time on page is either deep reading or a tab left open. Prefer return visits as a signal.

## The shortcut

Revercue records the four clocks for every document — sent, opened, decided, expired — and shows the gaps rather than a vanity count. If you want that without building it, start at [revercue.co.uk](https://revercue.co.uk?utm_source=medium&utm_medium=post&utm_campaign=four-clocks).

Then look at your last three proposals and ask which clock you are missing. It is almost always the third.

Recording the decision is a five-second habit on the way to your next task, and it is the only number in the whole system that compounds: after a quarter you know your win rate, your average decision time, and how many good proposals you lost to silence rather than to a competitor.
