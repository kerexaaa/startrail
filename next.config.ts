import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/deploys/yassu-v1",
        destination: "/deploys/yassu-v1/index.html",
      },
      {
        source: "/deploys/yassu-v2",
        destination: "/deploys/yassu-v2/index.html",
      },
      {
        source: "/deploys/yassu-v3",
        destination: "/deploys/yassu-v3/index.html",
      },
      {
        source: "/deploys/yassu-brief",
        destination: "/deploys/yassu-brief/index.html",
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/deploys/:path*",
        headers: [
          {
            key: "X-Robots-Tag",
            value: "noindex, nofollow",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
