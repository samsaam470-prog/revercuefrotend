---
title: "Signed, expiring share links: HMAC tokens, revocation, and what to log"
subtitle: "A shareable document link is an authorization decision you make once and live with forever. Here is the token, the revocation list, and the log entries that settle arguments."
platform: hashnode
tags: ["security", "hmac", "api-design", "nodejs"]
readMinutes: 9
canonical: "https://revercue.co.uk/guides/shareable-builder-guide"
---

A share link looks like a small feature: generate a URL, send it to a client. It is really an authorization system with three hard constraints — it must work without the recipient having an account, it must stop working on a date you chose, and it must be revocable in seconds when something goes wrong.

Get one of the three wrong and you have either a leak or a support problem. Here is a design that covers all three without a session table per recipient.

## The shape of the token

A share link is `https://revercue.co.uk/s/<token>`. The token carries three facts and a signature:

```
docId . version . expiresAt . keyId . signature
```

Signed with HMAC-SHA256 over the first four fields, using a server-side key:

```ts
import { createHmac, timingSafeEqual } from "node:crypto";

type SharePayload = { docId: string; v: number; exp: number; kid: string };

export function signShare(p: SharePayload, key: string) {
  const body = `${p.docId}.${p.v}.${p.exp}.${p.kid}`;
  const sig = createHmac("sha256", key).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyShare(token: string, keys: Record<string, string>) {
  const parts = token.split(".");
  if (parts.length !== 5) return { ok: false as const, reason: "malformed" };

  const [docId, v, exp, kid, sig] = parts;
  const key = keys[kid];
  if (!key) return { ok: false as const, reason: "unknown-key" };

  const expected = createHmac("sha256", key)
    .update(`${docId}.${v}.${exp}.${kid}`)
    .digest("base64url");

  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false as const, reason: "bad-signature" };
  }
  if (Number(exp) * 1000 < Date.now()) return { ok: false as const, reason: "expired" };

  return { ok: true as const, docId, version: Number(v), expiresAt: Number(exp) };
}
```

Four decisions in that snippet are load-bearing, and every one of them is easy to get wrong.

**`exp` is in the signature.** If expiry is a database column the client can read but not alter, you still need a row per share. Putting it in the token means verification is stateless: no query, no session, no cookie. The trade is that revocation has to be handled separately, which is the next section.

**`v` is in the signature.** A document version pinned at link creation means the link renders what you sent, not whatever someone edited afterwards. Without it, a link sent on Monday can show different pricing on Friday.

**`kid` allows rotation.** One key id means you can introduce a new key, sign new links with it, and keep verifying old ones until they expire. Rotating a single key without a `kid` invalidates every live link — which is sometimes what you want, and never what you want by accident.

**Compare in constant time.** `timingSafeEqual` with a length check first. String comparison leaks length and prefix timing; it is a small leak, and it is free to avoid.

## Revocation without a session table

Stateless tokens cannot be un-issued. You need a second, tiny structure: a revocation list keyed by something stable.

The cheap version is a per-document `revokedAfter` timestamp. Every token carries `iat` (issued at, inside the signature); a token is dead if `iat < doc.revokedAfter`. Revoking "all links for this document" is one column update, and you keep the ability to verify with a single indexed read.

The precise version is a `share_revocations` table keyed by the token's `jti` — a random id inside the signature. One row per revoked link, cleaned up after `exp`. Use this when a specific link leaks and you do not want to kill the others.

```sql
create table share_revocations (
  jti         text primary key,
  doc_id      uuid not null,
  revoked_at  timestamptz not null default now(),
  reason      text not null,
  revoked_by  uuid not null
);
create index on share_revocations (doc_id, revoked_at);
```

Either way, the verification path is: signature → expiry → revocation check. Three steps, in that order, because the first two are free and the third costs a read.

## What to log, and why it will save you

A share link dispute is almost always the same sentence: "I never received it" or "that is not what it said". The log is the only thing that answers either.

Log six fields per access, and nothing else:

| Field | Why |
| --- | --- |
| `token_jti` or `doc_id + version` | Which link was used |
| `at` (server time, UTC) | When, unambiguously |
| `ip_hash` | Repeat-visitor detection without storing raw IPs |
| `user_agent` (parsed, stored coarse) | "Phone" vs "desktop" is enough |
| `result` | `ok`, `expired`, `revoked`, `bad_signature` |
| `version_rendered` | Proves which content was shown |

The `result` field is the one people omit and the one you need. "The client says the link did not work" — with a `result` column you can answer in ten seconds whether it was expired, revoked, or mistyped. Without it, you are guessing from a screenshot.

Hash the IP rather than storing it: `sha256(ip + serverPepper)`. You keep the ability to say "same visitor as yesterday" without holding personal data you would have to justify.

## Caching, expiry and the clock

Two traps worth naming.

**CDN caching defeats revocation.** If you cache the rendered document at the edge with a long TTL, a revoked link keeps serving. Either cache on the token with a short TTL, or do the authorization check at the edge (a Worker or middleware) and cache only the document body.

**Expiry is server time, always.** Never trust a client clock, and never render "expires in 3 hours" from `Date.now()` in the browser without a server timestamp to anchor it. A laptop with a wrong clock produces a page that says a dead link is live.

## Rotating keys without breaking live links

A key rotation is the moment a share system either earns trust or loses it. Done naively, every link you ever sent dies at once, including the contract a client is supposed to sign tomorrow.

With `kid` in the payload, the procedure is boring and safe:

1. Generate `kid2` and add it to the key map. Nothing is signed with it yet.
2. Deploy. Old links verify with `kid1`, new links still sign with `kid1`.
3. Flip the signing key to `kid2`. New links carry `kid2`; the key map still holds both.
4. Wait until the longest link lifetime has passed — 90 days if that is your contract window.
5. Remove `kid1` from the map. Every token that used it has expired on its own.

The step people skip is 4, and skipping it is how a rotation becomes an outage. The map must keep the old key for as long as any signed token can still be valid, which is exactly the maximum `exp` you hand out.

Keep the keys in a secret store and load them by `kid`, not as a single environment variable. If you must use one variable, use a JSON map — `{"k1":"...","k2":"..."}` — so rotation does not require a code change.

## Verifying at the edge

If the share page is served through a CDN, verification belongs in front of the cache. A Worker (or any edge function) can check the signature and expiry in microseconds, then serve the cached document only on success.

```js
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const token = url.pathname.split("/").pop();
    const check = await verify(token, env.SHARE_KEYS);

    if (!check.ok) {
      return new Response(closedPage(check.reason), {
        status: check.reason === "expired" ? 410 : 403,
        headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
      });
    }

    const cacheKey = new Request(`${url.origin}/render/${check.docId}/${check.version}`);
    const cached = await caches.default.match(cacheKey);
    if (cached) return cached;

    const res = await fetch(cacheKey);
    const out = new Response(res.body, res);
    out.headers.set("cache-control", "public, max-age=300");
    ctx.waitUntil(caches.default.put(cacheKey, out.clone()));
    return out;
  },
};
```

Two properties fall out of this shape. The cache key contains no token, so a revoked link cannot be served from cache. And the closed page is generated at the edge with a 410 for expired links — a status code that says "this existed and ended", which is both more accurate and friendlier to crawlers than a generic 404.

If you cannot run edge code, keep the cache TTL shorter than your willingness to wait for revocation — five minutes is a reasonable ceiling for a document link.

## Rendering safely

A share page is untrusted input rendered to an anonymous visitor. Two rules:

1. Escape everything. The document is user content; if it supports rich text, sanitize on the server with an allowlist, not with a regex.
2. Set headers: `Content-Security-Policy` with no inline scripts beyond your nonce, `Referrer-Policy: no-referrer`, and `X-Robots-Tag: noindex` unless you specifically want the document indexed.

That last one is a real decision, not a default. A proposal you want a client to read is not a page you want in search results.

## Two failures you will hit in week one

**The trailing slash.** Your link is `/s/<token>`; someone pastes it into a chat app that appends `/`, and your router gives you an empty token, which verifies as `malformed`. Return the same closed page for malformed as for expired — you do not want to teach anyone the difference between a bad signature and a stale one.

**The email client that rewrites URLs.** Some corporate mail gateways wrap every link in a redirector, which is fine, but a few truncate long URLs at a fixed length. A 180-character token becomes a 120-character token and a `bad-signature` in your logs. Keep tokens short: encrypt nothing, sign a compact payload, and prefer a 22-character random `jti` plus a signature over a long JSON blob. If your token exceeds roughly 120 characters, assume some percentage of recipients will get a broken link and provide the document by another route.

A third, quieter one: the link works, the document renders, and the client emails you a screenshot with a question about a paragraph that has since changed. That is not a bug in the token — it is a `v` you forgot to include — and it is the reason the version belongs inside the signature rather than in a database column the renderer reads separately.

## The honest caveat

HMAC tokens are bearer credentials. Anyone with the URL is the recipient, as far as your server is concerned. That is the point — it is why the link works for a client's accountant without an account — but it means a forwarded link is a legitimate access, and your logs should be honest about that rather than treating it as an attack.

If you need per-person access control, you need accounts, and the share link becomes a short-lived handoff into an authenticated session. Do not try to bolt identity onto a bearer token with heuristics.

## FAQ

**How long should a share link live?**
Long enough for procurement, short enough to matter: 30 days for proposals, 90 for contracts, and always with the document stating its own validity window separately.

**Should the token be a UUID in the database instead?**
You can, and it is simpler to revoke. The HMAC version wins when you want zero-lookup verification and no row per share. Pick based on whether you would rather pay a read or manage a key.

**What about password-protected links?**
Add a required secret in the payload — `sha256(password)` inside the signature — and verify on form submit. Do not store the password in the token.

## The build I used

Revercue's share links carry the document version and the expiry inside an HMAC token, revoke per document or per link, and log the six fields above so a dispute has an answer. Try it at [revercue.co.uk](https://revercue.co.uk?utm_source=hashnode&utm_medium=post&utm_campaign=signed-share-links).

Sign, expire, revoke, log. Four verbs, and the last one is the one that keeps you out of an argument.

The part worth internalising: every one of those four is a decision you make once, in code, and then live with. A link system that gets them right is invisible for years. One that gets them wrong is a very long email thread with a client who trusted you with their part numbers.
