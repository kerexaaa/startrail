import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: "/deploys/",
    },
    sitemap: "https://startrail.codes/sitemap.xml",
  };
}
