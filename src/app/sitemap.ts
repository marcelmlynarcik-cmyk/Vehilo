import { calculators } from "@/lib/calculators";
import type { MetadataRoute } from "next";
import { seoPages } from "@/lib/seo-pages";
import { publicSiteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const homeUrl = `${publicSiteUrl}/`;

  // Update only for substantive edits to the corresponding pages.
  const calculatorLinks = "2026-12-30";
  return [
    { url: homeUrl, lastModified: calculatorLinks, changeFrequency: "weekly", priority: 1 },
    { url: `${publicSiteUrl}/kalkulacky`, lastModified: calculatorLinks },
    ...calculators.map(({ slug }) => ({ url: `${publicSiteUrl}/kalkulacky/${slug}`, lastModified: calculatorLinks })),
    ...seoPages.map((page) => ({
      url: `${publicSiteUrl}/${page.slug}`,
      lastModified: calculatorLinks,
      changeFrequency: "monthly" as const,
      priority: 0.75,
    })),
    { url: `${publicSiteUrl}/ochrana-osobnich-udaju`, lastModified: "2026-12-21" },
    { url: `${publicSiteUrl}/podminky-pouzivani`, lastModified: "2026-12-21" },
    { url: `${publicSiteUrl}/kontakt`, lastModified: "2026-12-15" },
  ];
}
