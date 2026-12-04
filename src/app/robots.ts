import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/$", "/login"],
        disallow: ["/trip/", "/share/", "/dashboard/", "/api/"],
      },
    ],
  };
}
