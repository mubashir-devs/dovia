import type { Metadata } from "next";
import { DocumentBrowser } from "../document-browser";

export const metadata: Metadata = { title: "My documents" };

export default async function MinePage({ searchParams }: PageProps<"/mine">) {
  const { q } = await searchParams;
  return <DocumentBrowser view="mine" query={typeof q === "string" ? q : undefined} />;
}
