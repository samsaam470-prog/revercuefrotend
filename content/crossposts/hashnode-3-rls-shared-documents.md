---
title: "Row-level security for shared documents: policies that stop a link becoming a leak"
subtitle: "Multi-tenant documents in Postgres, with clients, collaborators and anonymous share links. The policies are six lines; the mistakes are all in the joins."
platform: hashnode
tags: ["postgres", "security", "row-level-security", "multi-tenancy"]
readMinutes: 8
canonical: "https://revercue.co.uk/guides/shareable-builder-guide"
---

Every document product eventually has the same three kinds of reader: the owner, a collaborator with an account, and a stranger holding a link. Row-level security in Postgres can enforce all three — if you get the execution model right. Get it wrong and you have policies that look correct, pass code review, and leak a client's proposal.

This is the policy set I use, and the four mistakes that made me rewrite it twice.

## Start with the execution model, not the policy

RLS is enforced per statement, against a session variable you set. It is not a middleware. It does not know who the user is unless you tell it, and it does not run your application's permission logic.

```sql
-- once per request, inside the transaction
select set_config('app.user_id', $1, true);
select set_config('app.share_doc_id', $2, true);   -- empty string if none
```

Then every policy refers to `current_setting('app.user_id', true)`. Two consequences that surprise people:

1. **`true` as the third argument is `is_local`.** It scopes the setting to the transaction. Without it, the value survives the connection returning to the pool and the next request inherits someone else's identity. This is the single most common RLS leak.
2. **Your application's connection must not be a superuser.** `BYPASSRLS` and superusers ignore policies entirely. Use a dedicated role.

```sql
create role app_user nologin;
grant usage on schema public to app_user;
grant select, insert, update, delete on documents, doc_members, doc_shares to app_user;
```

## The tables

Three tables carry the whole model.

```sql
create table documents (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references users(id),
  title       text not null,
  body        jsonb not null default '{}'::jsonb,
  version     int  not null default 1,
  is_public   boolean not null default false,
  created_at  timestamptz not null default now()
);

create table doc_members (
  doc_id  uuid not null references documents(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  role    text not null check (role in ('viewer','editor','admin')),
  primary key (doc_id, user_id)
);

create table doc_shares (
  doc_id     uuid not null references documents(id) on delete cascade,
  jti        text not null unique,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_by uuid not null references users(id)
);
```

## The policies

Read access is the union of four conditions. Write is narrower.

```sql
alter table documents enable row level security;

create policy doc_read on documents for select using (
  owner_id = nullif(current_setting('app.user_id', true), '')::uuid
  or exists (
    select 1 from doc_members m
    where m.doc_id = documents.id
      and m.user_id = nullif(current_setting('app.user_id', true), '')::uuid
  )
  or exists (
    select 1 from doc_shares s
    where s.doc_id = documents.id
      and s.revoked_at is null
      and s.expires_at > now()
      and s.jti = nullif(current_setting('app.share_jti', true), '')
  )
);

create policy doc_write on documents for update using (
  owner_id = nullif(current_setting('app.user_id', true), '')::uuid
  or exists (
    select 1 from doc_members m
    where m.doc_id = documents.id
      and m.user_id = nullif(current_setting('app.user_id', true), '')::uuid
      and m.role in ('editor','admin')
  )
) with check (
  owner_id = nullif(current_setting('app.user_id', true), '')::uuid
  or exists (
    select 1 from doc_members m
    where m.doc_id = documents.id
      and m.user_id = nullif(current_setting('app.user_id', true), '')::uuid
      and m.role in ('editor','admin')
  )
);
```

Read that twice and you will spot the important detail: `using` decides which rows you can see, `with check` decides which rows you can leave behind. A policy with only `using` lets someone update a row's `owner_id` to themselves. Always write both for `update`.

## Mistake 1: the subquery that runs as the wrong role

The `exists` subqueries hit `doc_members` and `doc_shares`. If those tables also have RLS enabled, the subquery is filtered by *their* policies, and you get recursion or an empty result.

Two fixes: leave RLS off the membership tables (they are only ever read through a policy or a service function), or add a `security definer` function that does the check with elevated rights.

```sql
create function app_can_read(p_doc uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from doc_members m
    where m.doc_id = p_doc
      and m.user_id = nullif(current_setting('app.user_id', true), '')::uuid
  )
$$;
```

`security definer` functions run with the definer's privileges, so RLS on the inner table does not apply. That is the escape hatch, and it is also a foot-gun: always pin `search_path`.

## Mistake 2: `now()` in a policy you cache

`now()` is stable within a transaction, which is fine. But if you cache rendered documents keyed only by `doc_id`, a share that expires at 11:00 keeps serving from cache at 11:30. Expiry must be checked on every request path that can serve, which in practice means the token's expiry is verified before you touch the cache key.

## Mistake 3: trusting the join's table alias

A query like this looks safe:

```sql
select d.* from documents d
join doc_members m on m.doc_id = d.id
where m.user_id = '...';
```

It is safe *and* redundant — RLS already restricted `documents`. Worse, it teaches the team that the `where` clause is the security boundary, so someone eventually writes a query without it and assumes it is fine, or writes one with the wrong alias and assumes it is broken. Pick one boundary. Mine is RLS, and the application never filters by user id.

## Mistake 4: anonymous share sessions sharing a connection

The share path sets `app.share_jti` instead of `app.user_id`. If both are set for one request — a logged-in owner opening someone else's share link — the read policy is a union, which is correct, but the write policy will use the owner branch. That is usually fine and occasionally not: an admin of document A who holds a share link to document B can write to B if the share's jti matches a row with `role` unset. Test that exact case.

## Performance: what the policies actually cost

Every read of `documents` now carries up to two `exists` subqueries. On a toy database that is free; on a real one it is the difference between 3ms and 300ms if you have not indexed the join columns.

```sql
create index doc_members_user_idx on doc_members (user_id, doc_id) include (role);
create index doc_shares_lookup_idx on doc_shares (jti) where revoked_at is null;
create index documents_owner_idx on documents (owner_id);
```

The partial index on `doc_shares` matters more than it looks: the `where revoked_at is null` predicate matches the policy exactly, so Postgres can use it for the `exists` without scanning revoked rows. The `include (role)` on memberships keeps the write policy's role check index-only.

Two measurement habits:

1. `explain (analyze, buffers)` a representative query **with** the session settings applied. A plan taken without `app.user_id` set can look completely different, because the planner knows the `exists` will return false.
2. Test at a realistic row count. RLS costs are dominated by the membership lookups; a ten-row test database proves nothing.

If the numbers disappoint, the usual culprit is a policy that calls a `security definer` function per row rather than per statement. Mark the function `stable` and let the planner cache it — a `volatile` function cannot be hoisted and will run once per candidate row.

## Changing policies without a maintenance window

Policies are schema, and schema changes in production are where multi-tenant apps break.

The safe order for adding a restriction is: create the new policy under a temporary name, verify with the test suite against a copy, then `drop policy` the old one and rename. Do it inside a transaction — `create policy` takes an `ACCESS EXCLUSIVE` lock on the table for the duration, which is short, but the drop-then-create gap outside a transaction is a window where the table is unfiltered.

```sql
begin;
create policy doc_read_v2 on documents for select using ( app_can_read(id) );
drop policy doc_read on documents;
alter policy doc_read_v2 rename to doc_read;
commit;
```

The dangerous change is loosening a policy, because it is invisible: no query starts failing, so nothing alerts you, and the leak only surfaces when someone reads a document they should not have. Pair any loosening change with a negative test that asserts a stranger reads zero rows, and run it before and after.

## Testing it

Policy bugs are invisible in code review. Test at the database level, with two roles and a transaction per case.

```sql
begin;
select set_config('app.user_id', '00000000-0000-0000-0000-000000000001', true);
select count(*) from documents;  -- expect 2
rollback;

begin;
select set_config('app.user_id', '00000000-0000-0000-0000-000000000002', true);
select count(*) from documents;  -- expect 0
rollback;
```

Write the four cases every time: owner reads own, stranger reads nothing, member reads, expired share reads nothing. Then add the evil ones: update someone else's `owner_id`, insert a `doc_members` row for a document you cannot see, and read through a `security definer` function with an empty setting.

## The honest caveat

RLS is a strong second line of defence, not a substitute for an authorization layer. It cannot express "editors may change body but not title", it cannot rate-limit, and it cannot tell you why a request was denied. Treat policies as the thing that stops a bug becoming a breach, not as the feature.

It also costs performance. Every query carries an `exists` against membership. On a documents table with a few million rows and an index on `doc_members(user_id)`, the overhead is negligible; on a badly indexed one it is not. Measure before you assume.

## FAQ

**Should share links use RLS at all?**
Yes, for the read path, with the jti in the session setting. It means a compromised query cannot enumerate documents even if the application logic is wrong.

**Postgres or application-level checks?**
Both. Application checks give you good error messages; RLS gives you a floor that holds when a new query forgets.

**What about `is_public`?**
Keep it out of the read policy unless you truly want unauthenticated reads. A boolean on the row plus a link token is two mechanisms for one job; pick the token.

## The build I used

Revercue stores documents with owner, member and share-token access in Postgres, with RLS on the documents table and a share token that carries its own expiry and revocation. If you want the model without writing the policies, start at [revercue.co.uk](https://revercue.co.uk?utm_source=hashnode&utm_medium=post&utm_campaign=rls-shared-docs).

Six policies. Two settings. One transaction-scoped identity. The rest is testing.

And test it the way an attacker would: not by checking that the right user can read, but by checking that the wrong one cannot — with the session variable set, unset, empty, and set to someone who exists but has no membership. Those four cases have caught every policy bug I have shipped.
