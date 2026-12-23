import type { Metadata } from "next";
import { NextSteps } from "@/components/next-steps";
import { PageHero, PageShell } from "@/components/page-kit";

export const metadata: Metadata = { title: { absolute: "Page not found | NodeDots" }, description: "This page doesn’t exist or has moved." };

export default function NotFound() {
  return (
    <PageShell>
      <PageHero title="Page not found" lead="This page doesn’t exist, or it has moved. Here is where most people are headed." />
      <NextSteps />
    </PageShell>
  );
}
