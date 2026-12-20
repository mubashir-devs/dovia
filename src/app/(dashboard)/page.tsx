import { DocumentBrowser } from "./document-browser";

export default async function RecentPage({ searchParams }: PageProps<"/">) {
  const { q } = await searchParams;
  return <DocumentBrowser view="all" query={typeof q === "string" ? q : undefined} />;
}
