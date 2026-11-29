#!/usr/bin/env node
/**
 * Cross-post the articles in content/crossposts to Substack, Hashnode and Medium.
 *
 * Usage:
 *   node scripts/crosspost/publish.mjs list
 *   node scripts/crosspost/publish.mjs substack --draft        # create/refresh drafts
 *   node scripts/crosspost/publish.mjs substack --publish      # create draft then publish
 *   node scripts/crosspost/publish.mjs medium --publish
 *   node scripts/crosspost/publish.mjs hashnode --publish
 *
 * Credentials come from the environment and are never printed:
 *   SUBSTACK_VALUE    Substack session cookie for revercue.substack.com
 *   MEDIUM_VALUE2     Medium `sid` cookie (publishing needs a browser, see below)
 *   HASHNODE_SESSION  Hashnode session cookie
 *   HASHNODE_PUBLICATION_ID  target publication id for Hashnode
 *
 * Substack has no public write API; the endpoints used here are the ones the
 * editor calls. Reading works with the cookie, but the publish endpoint answers
 * 403 reauthentication_required unless the account signed in interactively in
 * the last few minutes, so `substack --publish` fails on an old session.
 *
 * Medium (api.medium.com) and Hashnode (GraphQL, Pro-only since May 2026) no
 * longer accept token auth: their posts are published by pasting the converted
 * article into the logged-in editor with the account's `sid` / session cookie.
 * `md-to-html.mjs` produces the rich HTML that paste path needs.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const CONTENT_DIR = path.join(ROOT, "content", "crossposts");
const STATE_FILE = path.join(ROOT, "content", "crossposts", "published.json");

const SUBSTACK_PUB = process.env.SUBSTACK_PUBLICATION || "revercue.substack.com";

// ---------------------------------------------------------------- markdown

function splitFrontMatter(raw) {
  const match = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) throw new Error("missing front matter");
  const meta = {};
  for (const line of match[1].split("\n")) {
    const m = line.match(/^([a-zA-Z]+):\s*(.*)$/);
    if (!m) continue;
    const [, key, value] = m;
    meta[key] = value.startsWith("[")
      ? value
          .slice(1, -1)
          .split(",")
          .map((v) => v.trim().replace(/^"|"$/g, ""))
          .filter(Boolean)
      : value.replace(/^"|"$/g, "");
  }
  return { meta, body: match[2].trim() };
}

function inline(text) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > last) out.push({ type: "text", text: text.slice(last, m.index) });
    const token = m[0];
    if (token.startsWith("**")) {
      out.push({ type: "text", text: token.slice(2, -2), marks: [{ type: "strong" }] });
    } else if (token.startsWith("`")) {
      out.push({ type: "text", text: token.slice(1, -1), marks: [{ type: "code" }] });
    } else if (token.startsWith("[")) {
      const link = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      out.push({
        type: "text",
        text: link[1],
        marks: [{ type: "link", attrs: { href: link[2], target: "_blank", rel: "noopener" } }],
      });
    } else {
      out.push({ type: "text", text: token.slice(1, -1), marks: [{ type: "em" }] });
    }
    last = m.index + token.length;
  }
  if (last < text.length) out.push({ type: "text", text: text.slice(last) });
  return out;
}

const para = (text) => ({ type: "paragraph", content: inline(text) });

function table(rows) {
  const [head, ...rest] = rows;
  const cell = (tag, text) => ({
    type: tag,
    attrs: {},
    content: [{ type: "paragraph", content: inline(text) }],
  });
  return {
    type: "table",
    content: [
      { type: "table_row", content: head.map((c) => cell("table_header", c)) },
      ...rest.map((r) => ({ type: "table_row", content: r.map((c) => cell("table_cell", c)) })),
    ],
  };
}

function markdownToProseMirror(md) {
  const lines = md.split("\n");
  const content = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i++;
      continue;
    }

    if (line.startsWith("```")) {
      const buf = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) buf.push(lines[i++]);
      i++;
      content.push({
        type: "code_block",
        attrs: {},
        content: buf.length ? [{ type: "text", text: buf.join("\n") }] : [],
      });
      continue;
    }

    if (/^#{2,4}\s/.test(line)) {
      const level = line.match(/^#+/)[0].length;
      content.push({
        type: "heading",
        attrs: { level },
        content: inline(line.replace(/^#+\s/, "")),
      });
      i++;
      continue;
    }

    if (line.startsWith("> ")) {
      const buf = [];
      while (i < lines.length && lines[i].startsWith("> ")) buf.push(lines[i++].slice(2));
      content.push({ type: "blockquote", content: [para(buf.join(" "))] });
      continue;
    }

    if (line.startsWith("|")) {
      const rows = [];
      while (i < lines.length && lines[i].startsWith("|")) {
        const cells = lines[i]
          .split("|")
          .slice(1, -1)
          .map((c) => c.trim());
        if (!cells.every((c) => /^-{2,}$/.test(c) || c === "")) rows.push(cells);
        i++;
      }
      if (rows.length) content.push(table(rows));
      continue;
    }

    if (/^[-*]\s/.test(line)) {
      const items = [];
      while (i < lines.length && /^[-*]\s/.test(lines[i])) {
        items.push({ type: "list_item", content: [para(lines[i].replace(/^[-*]\s/, ""))] });
        i++;
      }
      content.push({ type: "bullet_list", content: items });
      continue;
    }

    if (/^\d+\.\s/.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i])) {
        items.push({ type: "list_item", content: [para(lines[i].replace(/^\d+\.\s/, ""))] });
        i++;
      }
      content.push({ type: "ordered_list", attrs: { order: 1 }, content: items });
      continue;
    }

    if (line.trim() === "---") {
      content.push({ type: "horizontal_rule" });
      i++;
      continue;
    }

    const buf = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{2,4}\s|```|>|\||[-*]\s|\d+\.\s|---)/.test(lines[i])
    ) {
      buf.push(lines[i++]);
    }
    content.push(para(buf.join(" ")));
  }

  return { type: "doc", content };
}

// ---------------------------------------------------------------- articles

function loadArticles(platform) {
  return fs
    .readdirSync(CONTENT_DIR)
    .filter((f) => f.endsWith(".md"))
    .map((file) => {
      const { meta, body } = splitFrontMatter(fs.readFileSync(path.join(CONTENT_DIR, file), "utf8"));
      return { file, meta, body };
    })
    .filter((a) => !platform || a.meta.platform === platform);
}

function readState() {
  if (!fs.existsSync(STATE_FILE)) return {};
  return JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
}

function writeState(next) {
  fs.writeFileSync(STATE_FILE, `${JSON.stringify(next, null, 2)}\n`);
}

async function json(res) {
  const text = await res.text();
  try {
    return { status: res.status, data: JSON.parse(text) };
  } catch {
    return { status: res.status, data: text.slice(0, 300) };
  }
}

// ---------------------------------------------------------------- substack

async function substackUserId() {
  const res = await fetch(`https://${SUBSTACK_PUB}/api/v1/subscription`, {
    headers: { cookie: `substack.sid=${process.env.SUBSTACK_VALUE}`, "user-agent": "Mozilla/5.0" },
  });
  const { data } = await json(res);
  if (!data || !data.user_id) throw new Error("could not resolve Substack user id");
  return data.user_id;
}

async function substackCreateDraft(article, userId) {
  const body = {
    draft_title: article.meta.title,
    draft_subtitle: article.meta.subtitle || "",
    draft_body: JSON.stringify(markdownToProseMirror(article.body)),
    draft_bylines: [{ id: userId, is_guest: false }],
    type: "newsletter",
    audience: "everyone",
    should_send_email: false,
  };
  const res = await fetch(`https://${SUBSTACK_PUB}/api/v1/drafts`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: `substack.sid=${process.env.SUBSTACK_VALUE}`,
      "user-agent": "Mozilla/5.0",
    },
    body: JSON.stringify(body),
  });
  const { status, data } = await json(res);
  if (status !== 200) throw new Error(`substack draft failed (${status}): ${JSON.stringify(data)}`);
  return data;
}

async function substackUpdateDraft(draftId, article) {
  const body = {
    draft_title: article.meta.title,
    draft_subtitle: article.meta.subtitle || "",
    draft_body: JSON.stringify(markdownToProseMirror(article.body)),
  };
  const res = await fetch(`https://${SUBSTACK_PUB}/api/v1/drafts/${draftId}`, {
    method: "PUT",
    headers: {
      "content-type": "application/json",
      cookie: `substack.sid=${process.env.SUBSTACK_VALUE}`,
      "user-agent": "Mozilla/5.0",
    },
    body: JSON.stringify(body),
  });
  const { status, data } = await json(res);
  if (status !== 200) throw new Error(`substack update failed (${status})`);
  return data;
}

async function substackPublish(draftId) {
  const res = await fetch(`https://${SUBSTACK_PUB}/api/v1/drafts/${draftId}/publish`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: `substack.sid=${process.env.SUBSTACK_VALUE}`,
      "user-agent": "Mozilla/5.0",
    },
    body: JSON.stringify({ send: false, share: false }),
  });
  return json(res);
}

async function runSubstack({ publish }) {
  const state = readState();
  const userId = await substackUserId();
  for (const article of loadArticles("substack")) {
    const key = `substack:${article.file}`;
    let draftId = state[key]?.draftId;
    if (!draftId) {
      const draft = await substackCreateDraft(article, userId);
      draftId = draft.id;
      state[key] = { draftId, title: article.meta.title, status: "draft" };
      writeState(state);
      console.log(`draft  ${article.meta.title} -> draft ${draftId}`);
    } else if (opts.refresh) {
      await substackUpdateDraft(draftId, article);
      console.log(`update ${article.meta.title} -> draft ${draftId}`);
    } else {
      console.log(`exists ${article.meta.title} -> draft ${draftId}`);
    }
    if (publish) {
      const { status, data } = await substackPublish(draftId);
      if (status === 200 && data?.url) {
        state[key] = { ...state[key], status: "published", url: data.url };
        writeState(state);
        console.log(`live   ${data.url}`);
      } else {
        console.log(`blocked ${article.meta.title}: ${status} ${JSON.stringify(data)}`);
      }
    }
  }
}

// ---------------------------------------------------------------- medium

async function runMedium({ publish }) {
  const token = process.env.MEDIUM_TOKEN;
  if (!token) throw new Error("MEDIUM_TOKEN is not set");
  const me = await json(
    await fetch("https://api.medium.com/v1/me", { headers: { authorization: `Bearer ${token}` } }),
  );
  if (me.status !== 200) throw new Error(`medium auth failed (${me.status})`);
  const authorId = me.data.data.id;
  const state = readState();

  for (const article of loadArticles("medium")) {
    const key = `medium:${article.file}`;
    if (state[key]?.url || !publish) {
      console.log(`${state[key]?.url ? "live  " : "ready "} ${article.meta.title}`);
      continue;
    }
    const res = await fetch(`https://api.medium.com/v1/users/${authorId}/posts`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({
        title: article.meta.title,
        contentFormat: "markdown",
        content: `${article.meta.subtitle ? `${article.meta.subtitle}\n\n` : ""}${article.body}`,
        tags: article.meta.tags || [],
        publishStatus: state[key]?.draftId ? "public" : "draft",
      }),
    });
    const { status, data } = await json(res);
    if (status >= 200 && status < 300) {
      state[key] = { status: "published", url: data.data?.url };
      writeState(state);
      console.log(`live   ${data.data?.url}`);
    } else {
      console.log(`blocked ${article.meta.title}: ${status} ${JSON.stringify(data)}`);
    }
  }
}

// ---------------------------------------------------------------- hashnode

async function runHashnode({ publish }) {
  const token = process.env.HASHNODE_PAT;
  const publicationId = process.env.HASHNODE_PUBLICATION_ID;
  if (!token) throw new Error("HASHNODE_PAT is not set");
  if (!publicationId) throw new Error("HASHNODE_PUBLICATION_ID is not set");

  const endpoint = process.env.HASHNODE_GQL_ENDPOINT || "https://gql-beta.hashnode.com";
  const mutation = `mutation Publish($input: PublishPostInput!) {
    publishPost(input: $input) { post { id url title } }
  }`;
  const state = readState();

  for (const article of loadArticles("hashnode")) {
    const key = `hashnode:${article.file}`;
    if (state[key]?.url) {
      console.log(`live   ${state[key].url}`);
      continue;
    }
    if (!publish) {
      console.log(`ready  ${article.meta.title}`);
      continue;
    }
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { authorization: token, "content-type": "application/json" },
      body: JSON.stringify({
        query: mutation,
        variables: {
          input: {
            title: article.meta.title,
            subtitle: article.meta.subtitle || "",
            publicationId,
            contentMarkdown: article.body,
            tags: (article.meta.tags || []).map((t) => ({ slug: t, name: t })),
          },
        },
      }),
    });
    const { status, data } = await json(res);
    const post = data?.data?.publishPost?.post;
    if (post?.url) {
      state[key] = { status: "published", url: post.url };
      writeState(state);
      console.log(`live   ${post.url}`);
    } else {
      console.log(`blocked ${article.meta.title}: ${status} ${JSON.stringify(data).slice(0, 200)}`);
    }
  }
}

// ---------------------------------------------------------------- cli

const [, , command, ...flags] = process.argv;
const opts = {
  publish: flags.includes("--publish"),
  draft: flags.includes("--draft"),
  refresh: flags.includes("--refresh"),
};

if (!command || command === "list") {
  for (const article of loadArticles()) {
    console.log(`${article.meta.platform.padEnd(9)} ${article.meta.readMinutes}min  ${article.meta.title}`);
  }
} else if (command === "substack") {
  await runSubstack(opts);
} else if (command === "medium") {
  await runMedium(opts);
} else if (command === "hashnode") {
  await runHashnode(opts);
} else {
  console.log("usage: publish.mjs [list|substack|medium|hashnode] [--draft|--publish]");
  process.exit(1);
}
