import { notFound } from "next/navigation";
import { ComingSoon } from "@/components/coming-soon";
import { plannedPages } from "@/content/roadmap";
import { pageMetadata } from "@/lib/site-metadata";

type Params = { params: Promise<{ slug: string }> };

// Resolve the configured pages at request time: the current Cloudflare adapter
// does not serve these generateStaticParams routes correctly with dynamicParams=false.
export const dynamic = "force-dynamic";

async function findPage(params: Params["params"]) {
  const { slug } = await params;
  return plannedPages.find(page => page.id === slug) ?? notFound();
}

export async function generateMetadata({ params }: Params) {
  const page = await findPage(params);
  return pageMetadata(page.href, `${page.name} (planned) | NodeDots`, page.text);
}

export default async function PlannedProductPage({ params }: Params) { return <ComingSoon page={await findPage(params)} />; }
