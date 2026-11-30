---
title: "An audit log for shared documents: what to record, what to skip, and why append-only is not enough"
subtitle: "If a client asks who opened the proposal and when, the answer has to be a query, not an investigation. Here is the table, the write path, and the three things that make it useless anyway."
platform: hashnode
tags: ["postgres", "audit", "security", "backend"]
readMinutes: 8
canonical: "https://revercue.co.uk"
---

The first serious enterprise question about a document product is not about features. It is "can you show me who viewed this, and when". If the answer involves looking at server logs, you have a problem: logs rotate, they are not scoped per tenant, and nobody can read them without a terminal.

An audit log is a small feature that is easy to build badly. Here is the version I use, with the parts that turned out to matter.

## The table

```sql
create table audit_events (
  id           bigserial primary key,
  org_id       uuid not null,
  actor_id     uuid,                      -- null when the actor is anonymous
  actor_kind   text not null,             -- user | link | system | api_key
  action       text not null,             -- document.viewed, link.created, ...
  subject_type text not null,             -- document | link | member
  subject_id   uuid not null,
  metadata     jsonb not null default '{}',
  ip           inet,
  user_agent   text,
  created_at   timestamptz not null default now()
);

create index on audit_events (org_id, created_at desc);
create index on audit_events (subject_type, subject_id, created_at desc);
```

Three design decisions in there.

`org_id` first. Every query is tenant-scoped, and the index has to match the query or you will scan. This is the difference between a page that loads in 40ms and one that times out at 10,000 events.

`actor_id` is nullable because shared links have no user. `actor_kind` carries the distinction, and it is a string rather than an enum so you can add `agent` when the first integration arrives without a migration.

`metadata` is jsonb, and it is not a dumping ground. It holds the details the UI shows: which page of the document was opened, which field changed, the old and new value for edits. Keep it under a few hundred bytes; if you find yourself storing a whole document, the event is wrong.

## Write path: one insert, no transaction dance

The event should be written in the same transaction as the thing it describes, when possible:

```ts
await db.transaction(async (tx) => {
  const link = await tx.insert(links).values({ ... }).returning();
  await tx.insert(auditEvents).values({
    orgId, actorId: user.id, actorKind: "user",
    action: "link.created",
    subjectType: "link", subjectId: link.id,
    metadata: { expiresIn: 604800, documentId },
    ip, userAgent,
  });
});
```

If the event insert fails, the action did not happen. That is the property you want: an action without a record is worse than no action, because it makes the log a liar.

Views are the exception. You do not want a view to fail because the audit insert hit a lock, so views are written asynchronously through a queue and the log is allowed to be a few seconds behind. Say that in the UI: "views appear within a minute".

## Append-only is not enough

`revoke update, delete on audit_events from app_user;` is the first step and it is not sufficient. The application still owns the role that can drop the table, a leaked credential can still insert whatever it wants, and a clock that is wrong makes the ordering a story rather than a fact.

What actually helps, in order of cost:

1. **A separate role.** The web app can `insert` and `select`; only a migration role can `alter` or `drop`. That is ten minutes and it stops the class of bug where a cleanup script deletes "old" rows.
2. **A monotonic id plus `created_at` default from the database.** Do not let the application send the timestamp. `bigserial` gives you a total order that survives clock skew.
3. **A daily digest.** Hash the day's events, store the hash. Cheap, and it turns "did someone edit history" into a comparison instead of a feeling.
4. **Shipping to cold storage.** Export to object storage monthly with the same hash. This is what makes retention defensible.

Full hash chains and write-once storage exist. Most products do not need them, and a hash chain that you never verify is decoration.

## The three things that make it useless anyway

**1. Unscoped events.** If a single event can belong to two organisations (a link created by org A and viewed by a member of org B), one row cannot describe it. Either write two events with a `via_org_id` in metadata, or accept that the query will be wrong for one of the two. Pick and document.

**2. No retention policy.** Logs grow faster than documents. A document opened fifty times a day for two years is 36,000 events. Decide now: 90 days hot, 13 months cold, aggregate counters forever. Deleting raw events after the window is fine; not deciding is what causes the panic.

**3. No way to read it.** A table nobody queries is not an audit log, it is a backup. The feature is a screen: filter by document, by actor, by action, with the timestamp in the viewer's timezone and the IP shown but not shouted. Export to CSV for the client who wants to load it into their own tooling.

## The query that gets asked

"Who opened this proposal, and did they open it again after the price changed?"

```sql
select created_at, actor_kind, actor_id, ip, metadata->>'page' as page
from audit_events
where subject_type = 'document' and subject_id = $1
  and action = 'document.viewed'
order by created_at;
```

That is the whole justification for the feature. Not compliance theatre — a sentence you can answer in one query, in front of a client, without leaving the app.

Revercue records link creation, every view with the page reached, and every accept or decline against the document, so a proposal's history is a page in the product rather than a support ticket.

Write the event with the action. Then make it readable.
