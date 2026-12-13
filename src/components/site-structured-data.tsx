import cliPackage from "../../packages/cli/package.json";
import { clarityDescription, clarityTitle } from "@/lib/marketing-copy";
import { marketingFaq } from "@/lib/marketing-faq";
import { defaultSocialImage, linkedinProfile, npmUrl, repositoryUrl, siteUrl, socialProfile } from "@/lib/site-metadata";

type Crumb = { name: string; path: string };
type Props = {
  path?: string;
  title?: string;
  description?: string;
  image?: string;
  faq?: boolean;
  /** Marks the page as a technical guide (TechArticle) instead of a plain web page. */
  article?: boolean;
  breadcrumbs?: Crumb[];
};

const license = "https://www.apache.org/licenses/LICENSE-2.0";

/**
 * JSON-LD for search engines and AI answer engines. Every statement here is
 * also visible on the site: no ratings, reviews, prices other than free, or dates.
 */
export function SiteStructuredData({ path = "/", title = clarityTitle, description = clarityDescription, image = defaultSocialImage, faq = false, article = false, breadcrumbs }: Props) {
  const organizationId = `${siteUrl}/#organization`;
  const websiteId = `${siteUrl}/#website`;
  const cliId = `${siteUrl}/#cli`;
  const actionId = `${siteUrl}/#github-action`;
  const sourceId = `${siteUrl}/#source`;
  const url = new URL(path, siteUrl).href;
  const free = { "@type": "Offer", price: "0", priceCurrency: "USD", availability: "https://schema.org/InStock" };
  const graph = [
    { "@type": "Organization", "@id": organizationId, name: "NodeDots", url: siteUrl, logo: { "@type": "ImageObject", url: `${siteUrl}/brand/icon-512.png`, width: 512, height: 512 }, sameAs: [socialProfile, linkedinProfile, repositoryUrl, npmUrl], slogan: "Connect the dots before you act." },
    { "@type": "WebSite", "@id": websiteId, name: "NodeDots", url: siteUrl, inLanguage: "en", publisher: { "@id": organizationId } },
    {
      "@type": "SoftwareApplication", "@id": cliId, name: "NodeDots Pre-flight CLI", alternateName: "nodedots",
      description: "Command-line tool that traces a TypeScript or JavaScript change through the imports, path aliases, environment variables, and tests it reaches, and reports what has to change with it, citing file and line.",
      url: `${siteUrl}/doc/pre-flight-cli`, downloadUrl: npmUrl, installUrl: npmUrl, softwareVersion: cliPackage.version,
      applicationCategory: "DeveloperApplication", applicationSubCategory: "Change-impact analysis", operatingSystem: "Linux, macOS, Windows",
      softwareRequirements: "Node.js 22 or later; Git", license, isAccessibleForFree: true, offers: free, publisher: { "@id": organizationId },
    },
    {
      "@type": "SoftwareApplication", "@id": actionId, name: "NodeDots GitHub Action",
      description: "GitHub Action that runs the NodeDots check on every pull request, annotates findings on the changed lines, and writes a report to the job summary. No token or account is needed.",
      url: `${siteUrl}/doc/github-action`, applicationCategory: "DeveloperApplication", operatingSystem: "GitHub Actions",
      license, isAccessibleForFree: true, offers: free, publisher: { "@id": organizationId },
    },
    { "@type": "SoftwareSourceCode", "@id": sourceId, name: "NodeDots", codeRepository: repositoryUrl, programmingLanguage: "TypeScript", license, targetProduct: [{ "@id": cliId }, { "@id": actionId }], publisher: { "@id": organizationId } },
    {
      "@type": article ? "TechArticle" : "WebPage", "@id": `${url}#webpage`, url, name: title, description, inLanguage: "en",
      ...(article ? { headline: title, author: { "@id": organizationId }, publisher: { "@id": organizationId }, mainEntityOfPage: url } : {}),
      isPartOf: { "@id": websiteId }, about: [{ "@id": cliId }, { "@id": actionId }],
      primaryImageOfPage: { "@type": "ImageObject", url: new URL(image, siteUrl).href },
      ...(breadcrumbs ? { breadcrumb: { "@id": `${url}#breadcrumb` } } : {}),
    },
    ...(breadcrumbs ? [{ "@type": "BreadcrumbList", "@id": `${url}#breadcrumb`, itemListElement: [{ name: "NodeDots", path: "/" }, ...breadcrumbs].map((crumb, index) => ({ "@type": "ListItem", position: index + 1, name: crumb.name, item: new URL(crumb.path, siteUrl).href })) }] : []),
    ...(faq ? [{ "@type": "FAQPage", "@id": `${url}#faq`, isPartOf: { "@id": `${url}#webpage` }, mainEntity: marketingFaq.map(([question, answer]) => ({ "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer } })) }] : []),
  ];
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c") }} />;
}
