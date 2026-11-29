#!/usr/bin/env node
/**
 * Convert a cross-post markdown file into rich HTML for editors that accept a
 * pasted text/html clipboard payload (Medium does, and converts it to grafs).
 *
 * Usage:
 *   node scripts/crosspost/md-to-html.mjs content/crossposts/medium-1-*.md > out.html
 *
 * Medium has no table graf, so GFM tables are flattened into a list where the
 * first cell is the label and the remaining cells read "Header: value".
 */
import fs from "node:fs";

const esc = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function inline(text) {
  let out = esc(text);
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
  return out;
}

function splitFrontMatter(raw) {
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error("missing front matter");
  const meta = {};
  for (const line of m[1].split("\n")) {
    const kv = line.match(/^([a-zA-Z]+):\s*(.*)$/);
    if (!kv) continue;
    meta[kv[1]] = kv[2].replace(/^"|"$/g, "");
  }
  return { meta, body: m[2].trim() };
}

function tableToList(rows) {
  const [head, ...rest] = rows;
  const items = rest.map((row) => {
    const pairs = row
      .map((cell, i) => (i === 0 ? `<strong>${inline(cell)}</strong>` : `${inline(head[i] || "")}: ${inline(cell)}`))
      .join(" — ");
    return `<li>${pairs}</li>`;
  });
  return `<ul>${items.join("")}</ul>`;
}

function toHtml(md) {
  const lines = md.split("\n");
  const out = [];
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
      out.push(`<pre><code>${esc(buf.join("\n"))}</code></pre>`);
      continue;
    }
    const h = line.match(/^(#{2,4})\s+(.*)$/);
    if (h) {
      const level = Math.min(h[1].length, 4);
      out.push(`<h${level}>${inline(h[2])}</h${level}>`);
      i++;
      continue;
    }
    if (line.startsWith("> ")) {
      const buf = [];
      while (i < lines.length && lines[i].startsWith("> ")) buf.push(lines[i++].slice(2));
      out.push(`<blockquote>${inline(buf.join(" "))}</blockquote>`);
      continue;
    }
    if (line.startsWith("|")) {
      const rows = [];
      while (i < lines.length && lines[i].startsWith("|")) {
        const cells = lines[i].split("|").slice(1, -1).map((c) => c.trim());
        if (!cells.every((c) => /^:?-{2,}:?$/.test(c) || c === "")) rows.push(cells);
        i++;
      }
      if (rows.length) out.push(tableToList(rows));
      continue;
    }
    if (/^[-*]\s/.test(line)) {
      const items = [];
      while (i < lines.length && /^[-*]\s/.test(lines[i])) items.push(`<li>${inline(lines[i++].replace(/^[-*]\s/, ""))}</li>`);
      out.push(`<ul>${items.join("")}</ul>`);
      continue;
    }
    if (/^\d+\.\s/.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i])) items.push(`<li>${inline(lines[i++].replace(/^\d+\.\s/, ""))}</li>`);
      out.push(`<ol>${items.join("")}</ol>`);
      continue;
    }
    if (line.trim() === "---") {
      i++;
      continue;
    }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(#{2,4}\s|```|>|\||[-*]\s|\d+\.\s|---)/.test(lines[i])) buf.push(lines[i++]);
    out.push(`<p>${inline(buf.join(" "))}</p>`);
  }
  return out.join("\n");
}

const file = process.argv[2];
if (!file) {
  console.error("usage: md-to-html.mjs <file.md>");
  process.exit(1);
}
const { meta, body } = splitFrontMatter(fs.readFileSync(file, "utf8"));
const html = [meta.title ? `<h1>${inline(meta.title)}</h1>` : "", toHtml(body)].filter(Boolean).join("\n");
process.stdout.write(html);
