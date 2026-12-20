import { describe, expect, it } from "vitest";
import { checkImportFile, decodeText, markdownToDoc, textToDoc } from "@/lib/import/convert";
import { extractText, validateContent } from "@/lib/documents/content";

describe("checkImportFile", () => {
  it("accepts .txt and .md and derives a title", () => {
    expect(checkImportFile("meeting_notes.txt", 10)).toEqual({ ok: true, kind: "text", title: "meeting notes" });
    expect(checkImportFile("README.MD", 10)).toMatchObject({ ok: true, kind: "markdown", title: "README" });
    expect(checkImportFile("spec.markdown", 10)).toMatchObject({ ok: true, kind: "markdown" });
  });
  it("rejects unsupported, empty and oversized files", () => {
    expect(checkImportFile("report.docx", 10).ok).toBe(false);
    expect(checkImportFile("image.png", 10).ok).toBe(false);
    expect(checkImportFile("notes.txt", 0).ok).toBe(false);
    expect(checkImportFile("notes.txt", 2 * 1024 * 1024).ok).toBe(false);
  });
});

describe("decodeText", () => {
  it("rejects binary and invalid UTF-8", () => {
    expect(decodeText(new Uint8Array([0xff, 0xfe, 0xfd])).ok).toBe(false);
    expect(decodeText(new TextEncoder().encode("a\u0000b")).ok).toBe(false);
  });
  it("normalizes line endings and strips a BOM", () => {
    expect(decodeText(new TextEncoder().encode("\uFEFFa\r\nb"))).toEqual({ ok: true, text: "a\nb" });
  });
});

describe("textToDoc", () => {
  it("splits paragraphs on blank lines and keeps single line breaks", () => {
    const doc = textToDoc("Line one\nLine two\n\nSecond para");
    expect(doc.content).toHaveLength(2);
    expect(doc.content[0].content?.map((n) => n.type)).toEqual(["text", "hardBreak", "text"]);
    expect(validateContent(doc).ok).toBe(true);
  });
  it("produces a valid empty doc for whitespace", () => {
    expect(textToDoc("   \n\n ").content).toEqual([{ type: "paragraph" }]);
  });
});

describe("markdownToDoc", () => {
  const md = `# Title

Some **bold**, *italic*, ~~gone~~ and \`code\` with a [link](https://example.com) and [bad](javascript:alert(1)).

## Lists

- one
- two
  - nested

3. three
4. four

> quoted

\`\`\`ts
const x = 1;
\`\`\`

---
`;
  const doc = markdownToDoc(md);

  it("maps block structure", () => {
    expect(doc.content.map((n) => n.type)).toEqual([
      "heading",
      "paragraph",
      "heading",
      "bulletList",
      "orderedList",
      "blockquote",
      "codeBlock",
      "horizontalRule",
    ]);
    expect(doc.content[0].attrs).toEqual({ level: 1 });
    expect(doc.content[2].attrs).toEqual({ level: 2 });
    expect(doc.content[4].attrs).toEqual({ start: 3 });
  });

  it("maps inline marks and sanitizes links", () => {
    const para = doc.content[1].content!;
    const markOf = (text: string) => para.find((n) => n.text === text)?.marks?.map((m) => m.type);
    expect(markOf("bold")).toEqual(["bold"]);
    expect(markOf("italic")).toEqual(["italic"]);
    expect(markOf("gone")).toEqual(["strike"]);
    expect(markOf("code")).toEqual(["code"]);
    expect(para.find((n) => n.text === "link")?.marks).toEqual([{ type: "link", attrs: { href: "https://example.com/" } }]);
    expect(para.find((n) => n.text === "bad")?.marks).toBeUndefined();
  });

  it("handles nested lists and passes server validation", () => {
    const firstList = doc.content[3];
    const nested = firstList.content![1].content!;
    expect(nested.map((n) => n.type)).toEqual(["paragraph", "bulletList"]);
    expect(validateContent(doc).ok).toBe(true);
    expect(extractText(doc)).toContain("const x = 1;");
  });
});

describe("validateContent", () => {
  it("rejects non-doc roots, unknown nodes and marks", () => {
    expect(validateContent({ type: "paragraph" }).ok).toBe(false);
    expect(validateContent({ type: "doc", content: [{ type: "iframe" }] }).ok).toBe(false);
    expect(
      validateContent({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x", marks: [{ type: "evil" }] }] }] }).ok,
    ).toBe(false);
    expect(validateContent(null).ok).toBe(false);
  });
  it("rejects oversized content", () => {
    const big = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "a".repeat(1_100_000) }] }] };
    expect(validateContent(big).ok).toBe(false);
  });
});

describe("splitPgUrl", () => {
  it("moves libpq-only params out of the URL and keeps sslmode", async () => {
    const { splitPgUrl } = await import("@/db/client");
    const res = splitPgUrl("postgresql://u:p@host.example/db?sslmode=require&channel_binding=require");
    expect(res.options).toEqual({ channel_binding: "require" });
    expect(res.url).toBe("postgresql://u:p@host.example/db?sslmode=require");
  });
});
