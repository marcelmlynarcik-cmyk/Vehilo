import { calculators } from "@/lib/calculators";
import type { MetadataRoute } from "next";
import { seoPages } from "@/lib/seo-pages";
import { publicSiteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const homeUrl = `${publicSiteUrl}/`;

  return [
    { url: homeUrl, changeFrequency: "weekly", priority: 1 },
    ...calculators.map(({ slug }) => ({ url: `${publicSiteUrl}/kalkulacky/${slug}` })),
    ...seoPages.map((page) => ({
      url: `${publicSiteUrl}/${page.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.75,
    })),
    { url: `${publicSiteUrl}/ochrana-osobnich-udaju`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${publicSiteUrl}/podminky-pouzivani`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${publicSiteUrl}/kontakt`, changeFrequency: "monthly", priority: 0.5 },
  ];
}
