import type { Metadata } from "next";

export function publicMetadata(path: string, title: string, description: string): Metadata {
  const images = ["/pozadie/vehilo-hero-background.png"];
  const fullTitle = `${title} | Vehilo`;

  return {
    title: { absolute: fullTitle },
    description,
    alternates: { canonical: path },
    openGraph: {
      title: fullTitle,
      description,
      url: path,
      siteName: "Vehilo",
      locale: "cs_CZ",
      type: "website",
      images,
    },
    twitter: { card: "summary_large_image", title: fullTitle, description, images },
  };
}
