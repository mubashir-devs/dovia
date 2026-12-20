import type { Metadata } from "next";
import { DocumentBrowser } from "../document-browser";

export const metadata: Metadata = { title: "Shared with me" };

export default async function SharedPage({ searchParams }: PageProps<"/shared">) {
  const { q } = await searchParams;
  return <DocumentBrowser view="shared" query={typeof q === "string" ? q : undefined} />;
}
