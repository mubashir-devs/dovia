import { z } from "zod";

/** A ProseMirror/Tiptap JSON node. */
export interface DocNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: DocNode[];
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  text?: string;
}

export interface DocContent extends DocNode {
  type: "doc";
  content: DocNode[];
}

/** Node and mark types the editor understands. Anything else is rejected server-side. */
export const ALLOWED_NODES = new Set([
  "doc",
  "paragraph",
  "heading",
  "bulletList",
  "orderedList",
  "listItem",
  "blockquote",
  "codeBlock",
  "horizontalRule",
  "hardBreak",
  "text",
]);
export const ALLOWED_MARKS = new Set(["bold", "italic", "underline", "strike", "code", "link"]);

/** Max serialized size of a document's JSON content (bytes). */
export const MAX_CONTENT_BYTES = 1_000_000;
const MAX_DEPTH = 40;

export const TITLE_MAX = 200;
export const titleSchema = z
  .string()
  .trim()
  .min(1, "Title can't be empty")
  .max(TITLE_MAX, `Title must be ${TITLE_MAX} characters or fewer`);

const markSchema = z.object({
  type: z.string().refine((t) => ALLOWED_MARKS.has(t), "Unsupported mark"),
  attrs: z.record(z.string(), z.unknown()).optional(),
});

const nodeSchema: z.ZodType<DocNode> = z.lazy(() =>
  z.object({
    type: z.string().refine((t) => ALLOWED_NODES.has(t), "Unsupported node type"),
    attrs: z.record(z.string(), z.unknown()).optional(),
    content: z.array(nodeSchema).optional(),
    marks: z.array(markSchema).optional(),
    text: z.string().optional(),
  }),
);

function depth(node: DocNode): number {
  if (!node.content?.length) return 1;
  return 1 + Math.max(...node.content.map(depth));
}

export type ContentValidation =
  | { ok: true; content: DocContent }
  | { ok: false; error: string };

/** Validates untrusted editor JSON coming from the client. */
export function validateContent(input: unknown): ContentValidation {
  let size: number;
  try {
    size = new TextEncoder().encode(JSON.stringify(input)).length;
  } catch {
    return { ok: false, error: "Content is not serializable" };
  }
  if (size > MAX_CONTENT_BYTES) {
    return { ok: false, error: "Document is too large to save (limit is 1 MB)" };
  }
  const parsed = nodeSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    console.warn(`[dovia] rejected document content at ${issue?.path.join(".")}: ${issue?.message}`);
    return { ok: false, error: "Invalid document content" };
  }
  if (parsed.data.type !== "doc") return { ok: false, error: "Content root must be a doc node" };
  if (depth(parsed.data) > MAX_DEPTH) return { ok: false, error: "Document is nested too deeply" };
  return { ok: true, content: { ...parsed.data, type: "doc", content: parsed.data.content ?? [] } };
}

export function emptyDoc(): DocContent {
  return { type: "doc", content: [{ type: "paragraph" }] };
}

const BLOCK_NODES = new Set([
  "paragraph",
  "heading",
  "listItem",
  "blockquote",
  "codeBlock",
  "horizontalRule",
]);

/** Flattens rich content to plain text (used for search and dashboard previews). */
export function extractText(node: DocNode): string {
  const parts: string[] = [];
  const walk = (n: DocNode) => {
    if (n.type === "text" && n.text) parts.push(n.text);
    else if (n.type === "hardBreak") parts.push("\n");
    n.content?.forEach(walk);
    if (BLOCK_NODES.has(n.type)) parts.push("\n");
  };
  walk(node);
  return parts
    .join("")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
