import type { MetadataRoute } from "next";

const privatePaths = ["/api/", "/reports", "/onboarding", "/workspace"];

/**
 * Public pages are open to search engines and to AI search and answer engines.
 * The named agents get the same rules as everyone else; they are listed so the
 * policy is explicit. A crawler that matches a named group ignores the `*` group,
 * which is why the private paths are repeated.
 */
const answerEngines = [
  "OAI-SearchBot", "ChatGPT-User", "GPTBot",
  "Claude-SearchBot", "Claude-User", "ClaudeBot",
  "PerplexityBot", "Perplexity-User",
  "Google-Extended", "Applebot-Extended", "Bingbot", "DuckAssistBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: privatePaths },
      { userAgent: answerEngines, allow: "/", disallow: privatePaths },
    ],
    sitemap: "https://nodedots.com/sitemap.xml",
    host: "https://nodedots.com",
  };
}
