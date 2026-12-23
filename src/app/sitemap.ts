import type {MetadataRoute} from "next";
import {guides} from "@/content/docs";
import {legalPages} from "@/content/legal";
export default function sitemap():MetadataRoute.Sitemap{return ["","/vision","/example","/waitlist","/pricing","/about","/contact","/resources/changelog","/doc","/doc/rules","/legal",...legalPages.map(p=>p.href),...guides.map(g=>`/doc/${g.slug}`)].map(path=>({url:`https://nodedots.com${path}`,changeFrequency:path===""||path==="/doc"?"weekly":"monthly",priority:path===""?1:path==="/doc"||path==="/doc/pre-flight-cli"||path==="/doc/rules"?.9:path.startsWith("/doc")?.7:.3}));}
