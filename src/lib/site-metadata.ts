import type { Metadata } from "next";

export const siteUrl = "https://nodedots.com";
export const socialProfile = "https://x.com/nodedots";
export const linkedinProfile = "https://www.linkedin.com/company/nodedots/";
export const repositoryUrl = "https://github.com/xukobong/nodedots";
export const npmUrl = "https://www.npmjs.com/package/nodedots";
export const defaultSocialImage = "/brand/social-card.png";

/** Sharing cards (1200 × 630) and the alt text that describes each one. */
export const socialImages = {
  site: { url: defaultSocialImage, alt: "NodeDots: Connect the dots before you act. A changed file, lib/auth.ts, traced to four connected files and what each needs." },
  cli: { url: "/brand/cli-card.png", alt: "NodeDots Pre-flight CLI: Check a change before you push. npx nodedots check --staged." },
  action: { url: "/brand/action-card.png", alt: "NodeDots GitHub Action: Trace every pull request. Findings inline on the lines that changed." },
  roadmap: { url: "/brand/vision-card.png", alt: "NodeDots roadmap: Code first. More to connect." },
} as const;

const altFor = (url: string) => Object.values(socialImages).find(image => image.url === url)?.alt ?? "NodeDots";

export function pageMetadata(path: string, title: string, description: string, image: string = defaultSocialImage, socialTitle = title): Metadata {
  const alt = altFor(image);
  return {
    title: { absolute: title }, description,
    alternates: { canonical: path },
    openGraph: {
      title: socialTitle, description, url: path, siteName: "NodeDots", type: "website", locale: "en_US",
      images: [{ url: image, width: 1200, height: 630, alt, type: "image/png" }],
    },
    twitter: {
      card: "summary_large_image", site: "@nodedots", creator: "@nodedots", title: socialTitle, description,
      images: [{ url: image, alt }],
    },
  };
}
