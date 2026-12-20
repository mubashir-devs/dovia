import { marked, type Token, type Tokens } from "marked";
import type { DocContent, DocNode } from "@/lib/documents/content";

export const SUPPORTED_EXTENSIONS = [".txt", ".md", ".markdown"] as const;
export const MAX_IMPORT_BYTES = 1024 * 1024; // 1 MB

export type ImportKind = "text" | "markdown";

export type FileCheck =
  | { ok: true; kind: ImportKind; title: string }
  | { ok: false; error: string };

/** Validates a file's name and size before reading it. Run on both client and server. */
export function checkImportFile(name: string, size: number): FileCheck {
  const lower = name.toLowerCase();
  const ext = SUPPORTED_EXTENSIONS.find((e) => lower.endsWith(e));
  if (!ext) {
    return { ok: false, error: "Unsupported file type. Please choose a .txt or .md file." };
  }
  if (size === 0) return { ok: false, error: "That file is empty." };
  if (size > MAX_IMPORT_BYTES) return { ok: false, error: "File is too large. The limit is 1 MB." };
  const base = name.slice(0, name.length - ext.length).trim();
  const title = (base || "Imported document").replace(/[_-]+/g, " ").slice(0, 200);
  return { ok: true, kind: ext === ".txt" ? "text" : "markdown", title };
}

/** Decodes bytes as UTF-8, rejecting binary or non-UTF-8 data. */
export function decodeText(bytes: Uint8Array): { ok: true; text: string } | { ok: false; error: string } {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return { ok: false, error: "This file isn't valid UTF-8 text." };
  }
  if (text.includes("\u0000")) return { ok: false, error: "This looks like a binary file, not text." };
  return { ok: true, text: text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n") };
}

function textWithBreaks(text: string): DocNode[] {
  const out: DocNode[] = [];
  text.split("\n").forEach((line, i) => {
    if (i > 0) out.push({ type: "hardBreak" });
    if (line) out.push({ type: "text", text: line });
  });
  return out;
}

function paragraph(content: DocNode[]): DocNode {
  return content.length ? { type: "paragraph", content } : { type: "paragraph" };
}

/** Plain text → paragraphs (blank lines) with hard breaks (single newlines). */
export function textToDoc(text: string): DocContent {
  const blocks = text
    .split(/\n{2,}/)
    .map((b) => b.replace(/^\n+|\n+$/g, ""))
    .filter((b) => b.trim().length > 0);
  const content = blocks.map((b) => paragraph(textWithBreaks(b)));
  return { type: "doc", content: content.length ? content : [{ type: "paragraph" }] };
}

type Mark = NonNullable<DocNode["marks"]>[number];

function safeHref(href: string): string | null {
  try {
    const url = new URL(href, "https://placeholder.invalid");
    if (url.hostname === "placeholder.invalid") return null; // relative links don't resolve here
    return ["http:", "https:", "mailto:"].includes(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
}

function decodeEntities(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

function inline(tokens: Token[] | undefined, marks: Mark[] = []): DocNode[] {
  const out: DocNode[] = [];
  const text = (t: string) => {
    if (!t) return;
    out.push(marks.length ? { type: "text", text: t, marks } : { type: "text", text: t });
  };
  for (const tok of tokens ?? []) {
    switch (tok.type) {
      case "strong":
        out.push(...inline((tok as Tokens.Strong).tokens, [...marks, { type: "bold" }]));
        break;
      case "em":
        out.push(...inline((tok as Tokens.Em).tokens, [...marks, { type: "italic" }]));
        break;
      case "del":
        out.push(...inline((tok as Tokens.Del).tokens, [...marks, { type: "strike" }]));
        break;
      case "codespan":
        text(decodeEntities((tok as Tokens.Codespan).text));
        if (out.length) out[out.length - 1].marks = [...marks, { type: "code" }];
        break;
      case "link": {
        const link = tok as Tokens.Link;
        const href = safeHref(link.href);
        out.push(
          ...inline(link.tokens, href ? [...marks, { type: "link", attrs: { href } }] : marks),
        );
        break;
      }
      case "br":
        out.push({ type: "hardBreak" });
        break;
      case "text": {
        const t = tok as Tokens.Text;
        if (t.tokens?.length) out.push(...inline(t.tokens, marks));
        else out.push(...textWithBreaks(decodeEntities(t.text)).map((n) => (n.type === "text" && marks.length ? { ...n, marks } : n)));
        break;
      }
      case "escape":
        text((tok as Tokens.Escape).text);
        break;
      case "image": {
        const img = tok as Tokens.Image;
        text(img.text ? `[image: ${img.text}]` : "[image]");
        break;
      }
      default:
        if ("raw" in tok && typeof tok.raw === "string") text(tok.raw);
    }
  }
  return out;
}

function blocks(tokens: Token[]): DocNode[] {
  const out: DocNode[] = [];
  for (const tok of tokens) {
    switch (tok.type) {
      case "heading": {
        const h = tok as Tokens.Heading;
        out.push({ type: "heading", attrs: { level: Math.min(h.depth, 3) }, content: inline(h.tokens) });
        break;
      }
      case "paragraph":
        out.push(paragraph(inline((tok as Tokens.Paragraph).tokens)));
        break;
      case "text": {
        const t = tok as Tokens.Text;
        out.push(paragraph(t.tokens ? inline(t.tokens) : textWithBreaks(t.text)));
        break;
      }
      case "list": {
        const list = tok as Tokens.List;
        const items = list.items.map((item) => {
          const inner = blocks(item.tokens);
          return { type: "listItem", content: inner.length ? inner : [{ type: "paragraph" }] };
        });
        out.push(
          list.ordered
            ? { type: "orderedList", attrs: { start: typeof list.start === "number" ? list.start : 1 }, content: items }
            : { type: "bulletList", content: items },
        );
        break;
      }
      case "blockquote": {
        const inner = blocks((tok as Tokens.Blockquote).tokens);
        out.push({ type: "blockquote", content: inner.length ? inner : [{ type: "paragraph" }] });
        break;
      }
      case "code": {
        const code = tok as Tokens.Code;
        out.push({
          type: "codeBlock",
          attrs: { language: code.lang || null },
          ...(code.text ? { content: [{ type: "text", text: code.text }] } : {}),
        });
        break;
      }
      case "hr":
        out.push({ type: "horizontalRule" });
        break;
      case "table": {
        // Tables aren't supported by the editor: keep their text as pipe-separated rows.
        const table = tok as Tokens.Table;
        const rows = [table.header, ...table.rows].map((r) => r.map((c) => c.text).join(" | "));
        out.push(paragraph(textWithBreaks(rows.join("\n"))));
        break;
      }
      case "html": {
        const raw = (tok as Tokens.HTML).text.trim();
        if (raw) out.push(paragraph(textWithBreaks(raw)));
        break;
      }
      case "space":
        break;
      default:
        if ("raw" in tok && typeof tok.raw === "string" && tok.raw.trim()) {
          out.push(paragraph(textWithBreaks(tok.raw.trim())));
        }
    }
  }
  return out;
}

/** Markdown → Tiptap JSON (headings, lists, emphasis, links, quotes, code, rules). */
export function markdownToDoc(markdown: string): DocContent {
  const content = blocks(marked.lexer(markdown, { gfm: true }));
  return { type: "doc", content: content.length ? content : [{ type: "paragraph" }] };
}

export function convertImport(kind: ImportKind, text: string): DocContent {
  return kind === "markdown" ? markdownToDoc(text) : textToDoc(text);
}
