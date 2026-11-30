---
title: "Webhooks That Fire Twice: Idempotency for People Who Do Not Have a Platform Team"
subtitle: "Retries, at-least-once delivery, and the four columns that stop a duplicate from becoming a double charge."
platform: hackernoon
tags: ["api", "nodejs", "architecture", "webdev"]
readMinutes: 7
canonical: "https://revercue.co.uk"
---

The first time a customer tells you they got the same notification twice, you go looking for a bug in your code. There usually is not one. There is a retry, and a timeout, and a rule you wrote without noticing.

At-least-once delivery is the only thing you can honestly promise over a network you do not control. Exactly-once is a property of a transaction, not of a delivery. Once you accept that, the work is not to prevent duplicates; it is to make duplicates harmless.

## The three ways you will send the same event twice

1. **The receiver was slow.** Your request timed out at five seconds. They processed it at six. Your retry made them process it twice.
2. **Your own queue redelivered.** Most hosted queues guarantee at-least-once, which means a worker that crashed after the side effect but before the acknowledgement causes a replay.
3. **A human pressed the button.** Support re-sends an invoice email, and the webhook fires again. The email is fine. The accounting entry is not.

The first two are structural. The third is the one people forget, and it is the one that generates a real double charge.

## An event id is not enough

The minimum viable design is an `event_id` on every outgoing event and a unique index on the receiver side. That stops the fast duplicate. It does not stop the slow one, where the second delivery arrives while the first is still being processed.

So the receiver needs three states, not two:

```sql
create table processed_events (
  event_id    text primary key,
  received_at timestamptz not null default now(),
  status      text not null default 'in_progress', -- in_progress | done
  result      jsonb
);
```

Claim first, work second. Insert with `on conflict do nothing returning event_id`. If no row comes back, someone else has it: either return the stored result, or return 409 and let the sender retry later. That is the whole lock.

```ts
const claim = await db.query(
  `insert into processed_events (event_id) values ($1)
   on conflict do nothing returning event_id`,
  [eventId]
);

if (claim.rowCount === 0) {
  const prior = await db.query(
    `select status, result from processed_events where event_id = $1`,
    [eventId]
  );
  return Response.json({ status: "duplicate", prior: prior.rows[0] }, { status: 200 });
}

try {
  const result = await handle(event);
  await db.query(`update processed_events set status = 'done', result = $2 where event_id = $1`, [eventId, result]);
  return Response.json(result);
} catch (err) {
  await db.query(`delete from processed_events where event_id = $1`, [eventId]);
  throw err;
}
```

Deleting on failure is the part that gets skipped. If you leave the row as `in_progress` forever, a genuine retry will be rejected as a duplicate and the event is silently lost. That is worse than a duplicate.

## Keys must be derived, not random

A random `event_id` per *attempt* is useless; every retry is a new event. The id has to be stable across retries, which means it must be derived from the thing that happened:

- `invoice.paid:inv_123` when there is one natural subject,
- `order.shipped:ord_9:2026-11-30T10:00Z` when the same subject can legitimately produce several events,
- and a `version` column when you might evolve what the event means.

The rule: the id is a function of the business fact, not of the send. If you cannot write that function, you cannot deduplicate and you should say so in your docs rather than pretend.

## Sign, then verify, then read

A webhook endpoint is a public URL that causes side effects. It needs a signature over the raw body, checked in constant time, with a timestamp inside the signed payload so a captured request cannot be replayed in a week.

```ts
const expected = hmacSha256(secret, `${ts}.${rawBody}`);
if (!timingSafeEqual(expected, header("x-signature"))) return new Response("bad signature", { status: 401 });
if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return new Response("stale", { status: 401 });
```

Verify against the raw bytes. If your framework parses JSON before your handler sees it, `JSON.stringify(req.body)` will not match what was sent, and you will spend an evening on it.

## The sender's half of the contract

Idempotency is a shared responsibility, and your side is:

- **Retry with backoff, not on a timer.** 1s, 5s, 30s, 5m, 30m, then stop. Cap retries; a receiver that is down is down.
- **Send a stable id in a header** as well as the body, so a receiver can deduplicate before parsing.
- **Expose the deliveries.** A page listing attempts with status codes and timestamps turns "we never got it" into a fact instead of a debate.
- **Disable an endpoint after sustained failure.** Something like 95% failure over an hour, not a single 500.
- **Order is not promised.** If your receiver cares about order, put a sequence number on the event and have them hold out-of-order arrivals. Most receivers do not, until they do.

## What you actually get

You get a system where a retry storm is a cost problem, not a correctness problem. That is the achievable goal. "Exactly once" will be offered to you by a vendor every few months; read the footnote, it always says at-least-once plus deduplication, which is exactly what is described above.

Revercue sends a webhook when a proposal is opened, accepted, or expires, and the payload carries a derived event id so a client's CRM does not create three "proposal viewed" records from one view.

Duplicate delivery is not a bug to fix. It is weather. Build the roof.
