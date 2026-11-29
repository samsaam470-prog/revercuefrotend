---
title: "Offline-first document editing: the sync queue, the conflict, and the closed tab"
subtitle: "A builder that works on a train is mostly a story about ordering. Here is the queue, the merge rule, and the three failures that only appear when the tab dies."
platform: hashnode
tags: ["offline-first", "indexeddb", "service-workers", "javascript"]
readMinutes: 9
canonical: "https://revercue.co.uk/guides/offline-builder-guide"
---

Every offline-first feature starts with the same demo: turn off wifi, keep typing, turn wifi back on, everything is fine. The demo works because it happens in five minutes, in one tab, with one editor.

Production is different in four specific ways. The tab closes mid-write. Two tabs open the same document. The network comes back but the server rejects the payload. And the laptop's clock is wrong by nine minutes, which quietly breaks your ordering.

This is the design I ended up with for a document builder that has to work without a connection, written as the sequence of decisions rather than the finished code.

## The storage model is the whole argument

You have three storage options in a browser, and the choice determines what you can do later.

| Store | Good for | Fails at |
| --- | --- | --- |
| `localStorage` | A flag, a token, a last-opened id | Anything over a few MB, anything concurrent |
| IndexedDB | Documents, queues, blobs | Ergonomics; you write a small wrapper |
| Cache API | Assets, the app shell | Structured data with queries |

For a builder you want IndexedDB for the document and the outbox, plus a service worker cache for the shell. `localStorage` for a single value: the id of the document currently open, so a reload can restore it.

The important part is not which database. It is that the document and the operation log live in the same database, in the same transaction, so you cannot end up with a document that changed but no record of the change.

```ts
// db.ts — one database, two stores, one version
import { openDB } from "idb";

export const db = openDB("builder", 3, {
  upgrade(d) {
    d.createObjectStore("docs", { keyPath: "id" });
    d.createObjectStore("outbox", { keyPath: "opId" });
    d.createObjectStore("meta");
  },
});

export async function applyLocal(docId: string, ops: Op[]) {
  const tx = (await db).transaction(["docs", "outbox"], "readwrite");
  const docs = tx.objectStore("docs");
  const outbox = tx.objectStore("outbox");
  const doc = await docs.get(docId);

  const next = ops.reduce(apply, doc);          // pure reducer
  await docs.put({ ...next, updatedAt: next.clock });
  for (const op of ops) await outbox.put({ ...op, docId, status: "pending" });
  await tx.done;                                 // atomic: both or neither
  return next;
}
```

Two properties matter here. The reducer is pure, so the same ops replayed on the server produce the same document. And the outbox write is in the same transaction, so a crash between them is impossible.

## The op log, not the document

If you sync whole documents, you have chosen last-write-wins and you will lose someone's paragraph in a way you cannot detect. Sync operations instead: small, named, replayable.

An operation is a verb, a target and a payload:

```ts
type Op =
  | { opId: string; kind: "setText"; blockId: string; text: string; clock: number }
  | { opId: string; kind: "insertBlock"; blockId: string; after: string; block: Block; clock: number }
  | { opId: string; kind: "moveBlock"; blockId: string; toIndex: number; clock: number }
  | { opId: string; kind: "deleteBlock"; blockId: string; clock: number };
```

`opId` is generated on the client — `crypto.randomUUID()` — and never changes. That single decision gives you idempotency for free: the server can receive the same op twice and store it once, and the outbox can retry without creating duplicates.

## Clock: a counter, not a timestamp

Do not use `Date.now()` for ordering. Clocks are wrong, timezones are a fiction, and a laptop resuming from sleep can go backwards.

Use a Lamport-style counter per document: `clock = max(seenClock, localClock) + 1` on every local op. The server keeps the highest clock it has seen and rejects ops that arrive with a clock lower than the last accepted one *for the same op id* — not for the whole document, or you will drop legitimate edits.

This will not give you a total order across clients, and it does not need to. It gives you a deterministic tiebreak when two ops touch the same block, which is the only place order is observable.

## The merge rule, stated plainly

You need one rule, written down, that you can defend in a bug report. Mine is:

- **Different blocks:** both ops apply. No conflict.
- **Same block, text:** the op with the higher clock wins, and the losing text is preserved in a `revisions` array on the block.
- **Same block, delete vs edit:** delete wins, unless the edit's clock is higher by more than the tombstone window (I use 30 seconds), in which case the block is restored with the edit.
- **Same block, structure (insert/reorder):** last writer wins on position, both blocks survive.

The revisions array is the part people skip. It turns "we lost the client's paragraph" into "the client's paragraph is here, we kept the other version". You rarely need to show it; you always want to have it.

> Conflict resolution is not about picking a winner. It is about being able to explain the loss.

## Reconnecting: drain, then reconcile

When connectivity returns, the outbox drains in order. Two rules make it survive real networks:

1. **Send in batches, acknowledge per op.** A batch that fails halfway should not resend the ops that succeeded.
2. **Backoff with jitter, and stop after N attempts.** An outbox that retries forever will drain a phone battery and hammer a server that is already unhappy.

```ts
async function drain(docId: string) {
  const ops = await pending(docId);                 // ordered by clock
  for (let i = 0; i < ops.length; i += 20) {
    const batch = ops.slice(i, i + 20);
    const res = await fetch(`/api/docs/${docId}/ops`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ops: batch }),
    });
    if (!res.ok) { await backoff(); return; }        // stop, keep the rest
    const { accepted, doc } = await res.json();
    await markAccepted(accepted);                   // per op
    await mergeServer(doc);                         // pull what others did
  }
}
```

The `mergeServer` call is not optional. Draining your outbox without pulling is how a client ends up editing a document that has moved on.

## The three failures that only show up in the wild

**The closed tab.** The user types into a block and hits the window close button before the debounce fires. If your editor only persists on blur or on a 500ms timer, you lose the last keystrokes. Persist on input into an in-memory doc, and flush to IndexedDB on a short timer *and* on `visibilitychange` — `pagehide` is not reliable on mobile Safari.

**Two tabs, one document.** Tab A and Tab B both have the document in memory. Tab A writes, Tab B overwrites with stale state. Fix: use a `BroadcastChannel` to announce local ops, and have every other tab apply them to memory. If you cannot be bothered, at least take a Web Lock (`navigator.locks.request`) on a document id so only one tab edits; the others get a read-only banner.

**The rejected payload.** The server will reject something eventually: a schema change, a block id that no longer exists, a permission revoked mid-session. Your client must treat a 4xx as terminal for that op — move it to a `failed` store, surface it, and stop retrying. Silent infinite retry is how a "sync bug" becomes a support thread with no evidence.

## Compaction, because the outbox only grows

An op log is append-only by design, and that is fine for a month. It is not fine for a document that has been edited for a year across forty sessions.

Two compaction passes keep it bounded, and both are safe because the reducer is pure:

1. **Collapse repeats.** A run of `setText` ops on the same block with no intervening op on that block collapses to the last one. Typing a paragraph produces one op per keystroke batch; after a sync, only the final text matters.
2. **Snapshot and truncate.** Once every op with `clock <= N` has been acknowledged by the server, store a snapshot of the document at clock `N` as a new baseline and drop the ops below it. Load = snapshot + replay of ops above it.

```ts
async function compact(docId: string, upTo: number) {
  const ops = await acked(docId, upTo);
  if (ops.length < 200) return;                     // not worth the write
  const snap = ops.reduce(apply, await baseline(docId));
  await putSnapshot(docId, snap, upTo);              // { doc, clock: upTo }
  await deleteOps(docId, upTo);
}
```

Run compaction on load, not on write, so the user never waits for it mid-sentence. In practice it takes a few milliseconds and happens on the first open of the day.

The trap is compacting before acks arrive. If the server has not seen those ops, deleting them locally loses the only copy. Gate on `status === 'acked'`, never on age.

## Storage quotas and the polite failure

Browsers do not guarantee you space. Safari's eviction is notorious; Chrome will clear site data under storage pressure, especially for sites the user has not visited recently.

Three mitigations, in order of value:

| Mitigation | What it buys |
| --- | --- |
| `navigator.storage.persist()` | A request for durable storage — granted quietly on installed PWAs |
| `navigator.storage.estimate()` | Warning before you hit the quota, so you can compact first |
| Server copy | The actual guarantee; local storage is a cache with feelings |

Ask for persistence on first document creation, not on the first save — the prompt behaviour is friendlier and the intent is clearer. Then handle `QuotaExceededError` as a real state: compact, retry once, and if it fails, tell the user that the last N changes are only in memory and offer an export. An editor that silently stops persisting is worse than one that says it is out of room.

## The tab, the phone, and the sleeping laptop

Three lifecycle events matter and they behave differently everywhere.

- `visibilitychange` with `document.visibilityState === 'hidden'` fires reliably on tab switch and app backgrounding. Flush here.
- `pagehide` fires on navigation and close, and is your last reliable chance on mobile Safari, where `beforeunload` is unreliable.
- `freeze` (Page Lifecycle API) fires before a backgrounded tab is discarded — worth listening to if you support it, since it is the difference between a flush and a lost buffer.

The decision that saves the most pain is not a listener at all: keep the canonical document in memory and write to IndexedDB on a 400–800ms debounce *plus* on every lifecycle event. Debounced writes alone lose the last keystrokes to a closed tab; write-on-every-keystroke alone will thrash.

## What offline does to your UI

The interesting design work is not the queue. It is telling the truth about state.

You need four states, not two: `saved`, `saving`, `offline (queued, n)`, `failed (n)`. "Saved" is a lie when the op is in a browser database and the server has never seen it. If the user clears site data, that document is gone, and your badge said saved.

Wording that works: "Saved on this device — 3 changes waiting" while offline. It is less reassuring and it is accurate, and accuracy is what makes people trust the tool enough to write in it on a train.

## The honest caveat

Offline-first costs real complexity, and most products do not need it. If your users are on a laptop in an office, a normal autosave with a retry is enough. The complexity is justified when the editing session is long, the network is genuinely unreliable, and losing a paragraph is expensive — which is exactly the case for a document a freelancer is drafting on a train the night before a deadline.

It also does not save you from permissions. An offline client can hold a document the server has since revoked access to. You need a policy for what happens to local data on revocation, and "delete silently" is not it.

## FAQ

**CRDT or op log?**
A CRDT if you need concurrent character-level editing by multiple people in the same paragraph — which is rare in document builders, where blocks are the unit. An op log with per-block last-write-wins is a tenth of the complexity and covers the real cases.

**How big can the outbox get?**
In practice tens of ops, not thousands; a long offline session on a document is a few hundred. Compact by collapsing repeated `setText` ops on the same block before sending.

**Does a service worker make the app work offline?**
It makes the shell load offline. The data layer is a separate problem, and it is the one that actually matters.

## The build I used

Revercue's builder keeps the document and the outbox in one IndexedDB database, syncs operations rather than documents, and shows you a status that distinguishes "on this device" from "on the server". You can try it at [revercue.co.uk](https://revercue.co.uk?utm_source=hashnode&utm_medium=post&utm_campaign=offline-builder).

Turn your wifi off and write for ten minutes. Then close the tab and come back. That is the only test that matters.
