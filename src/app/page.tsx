import { ConnectLanding } from "@/components/connect-landing";
import { clarityDescription, clarityTitle } from "@/lib/marketing-copy";
import { pageMetadata } from "@/lib/site-metadata";
import { SiteStructuredData } from "@/components/site-structured-data";
import "./home.css";

export const metadata = pageMetadata("/", clarityTitle, clarityDescription, undefined, "NodeDots — Connect the dots before you act.");

export default function Home() {
  return (
    <>
      <SiteStructuredData faq />
      <ConnectLanding />
    </>
  );
}
