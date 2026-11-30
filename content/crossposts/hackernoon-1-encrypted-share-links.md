---
title: "Encrypting a Shared Link in the Browser: Keys, Fragments, and the Recovery Problem"
subtitle: "A capability URL is easy to build and hard to get right. Here is the WebCrypto design, and the four places it quietly fails."
platform: hackernoon
tags: ["security", "webdev", "cryptography", "javascript"]
readMinutes: 8
canonical: "https://revercue.co.uk"
---

Every "share a document securely" feature starts the same way: encrypt in the browser with AES-GCM, put the key in the URL fragment, done in an afternoon. The fragment never reaches the server, so the server stores ciphertext it cannot read. It is genuinely a good design and it takes about forty lines of code.

Then you hit production, and the failure modes are not in the crypto. They are in the parts around it: what happens when the link is forwarded, what happens when the recipient opens it in a browser that strips fragments, what the server can still infer, and what you do when the sender loses the key.

This is the design I settled on after shipping shared documents that have to survive all four.

## The shape of the thing

Three pieces:

1. A random 256-bit key, generated with `crypto.getRandomValues`, never sent anywhere.
2. The ciphertext, uploaded to your server and stored against an opaque id.
3. A URL of the form `https://app.example/s/<id>#<base64url-key>`.

The server sees the id and nothing else. The client fetches the ciphertext, derives the key from the fragment, and decrypts locally.

```ts
const key = await crypto.subtle.generateKey(
  { name: "AES-GCM", length: 256 },
  true,
  ["encrypt", "decrypt"]
);

const iv = crypto.getRandomValues(new Uint8Array(12));
const ct = await crypto.subtle.encrypt(
  { name: "AES-GCM", iv },
  key,
  new TextEncoder().encode(JSON.stringify(doc))
);

const raw = new Uint8Array(await crypto.subtle.exportKey("raw", key));
const url = `${base}/s/${id}#${b64url(raw)}`;
```

Two details that matter more than they look. The IV must be unique per encryption with the same key; AES-GCM loses confidentiality and integrity if you reuse one. And the key must be exportable if you want to put it in a URL at all, which means it lives in JavaScript memory, in the clipboard, and in browser history. That is the trade you are making.

## Failure one: the server still knows a lot

"Cannot read" is not "knows nothing". The server knows the id, the creation time, the size of the ciphertext, how many times it was fetched, from which ASN, and when. If each document belongs to a client, and the client is identified elsewhere, you can correlate without ever decrypting a byte.

If that inference is unacceptable, you need padding to fixed sizes, a proxy for fetch counts, and a storage layer that does not join on user id. Most products do not need that. Most products should still write down what they leak, because the first security questionnaire will ask.

## Failure two: fragments get lost

Fragments survive copy-paste and most chat apps. They do not survive:

- link shorteners that only keep the path and query,
- QR code generators that normalise the URL,
- email clients that strip everything after `#` when the message is rendered as plain text,
- "open in app" handoffs that rebuild the URL from a whitelist,
- and any redirect that reconstructs the target from `location.pathname`.

The fix is cheap and boring: put the key in the query string **only** when the user explicitly asks for a "compatible link", and warn that this version appears in server logs. Default to the fragment.

## Failure three: you cannot revoke what you cannot reach

A capability URL is a bearer token. Anyone holding it can read the document, forever, unless the server stops serving the ciphertext. So revocation has to happen server-side, on the id, not on the key. When a link is revoked you delete or tombstone the ciphertext and return 410 to everyone, key or no key.

What you cannot do is revoke a copy that was already downloaded. If the recipient decrypted the document once, it is theirs. Anyone who tells you otherwise is describing DRM, not security.

This is why expiry beats revocation. A link that dies in seven days makes the forwarding problem smaller without pretending you can un-share something.

## Failure four: the sender loses the key

The person who created the document closed the tab. The key was only in that URL. Now the document is unreadable by its own author, and support gets a message that says "the link is broken".

Two options, both honest:

- **Store the key client-side.** IndexedDB, per device. Works until the user clears site data or opens the laptop they used six months ago.
- **Store a wrapped copy on the server** using a key derived from the user's password or a passkey. This is the right answer and it means your server holds something that, combined with a compromised account, decrypts everything. Say so in the docs.

I picked a hybrid: the key is kept in IndexedDB for convenience and re-issued in the URL whenever the owner opens the document. No server-side wrapping, which means the honest line in the UI is "if you lose this device, this document cannot be recovered by us".

## The rest of the checklist

- **Authenticate the ciphertext.** AES-GCM gives you integrity; do not swap to AES-CBC to save bytes.
- **Version the format.** Put `v1` in the payload so a future KDF change does not strand old documents.
- **Rate-limit by id, not by IP.** The attacker is often authenticated.
- **Do not put the key in `Referer`.** Fragments are not sent in `Referer`; query strings are. Another reason to prefer the fragment.
- **Set `Cache-Control: private, no-store` on the ciphertext.** It is encrypted, but serving it from a shared cache is still a leak of access patterns.

## What this buys you

The point of client-side encryption is not to defeat a determined attacker with your database. It is to make a whole class of accidents impossible: a backup that leaks, an analytics tool that captures a payload, a support engineer who can read a client's pricing, a contractor with read access to the bucket.

For a document builder that holds client proposals — pricing, scope, names of people who have not signed anything yet — that is the threat model that actually occurs.

Revercue stores shared proposals as ciphertext with the key in the link, so a forwarded proposal is readable by the person you forwarded it to and by nobody else in between. The trade-offs above are the ones I live with, including the recovery one.

Encrypt the thing. Then write down what you still leak.
