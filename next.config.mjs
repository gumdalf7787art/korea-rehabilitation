import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
if (process.env.NODE_ENV === "development") initOpenNextCloudflareForDev();
export default {
  poweredByHeader: false,
  devIndicators: false,
  transpilePackages: ["@gumdalf7787art/website-writing-module"],
  experimental: { serverActions: { bodySizeLimit: "12mb" } },
  images: { unoptimized: true },
  async redirects() {
    return [
      ...["/education", "/education/workshops", "/education/archive"].map((source) => ({
        source, destination: "/education/calendar", permanent: true,
      })),
      { source: "/education/archive/8075", destination: "/education/archive/8076", permanent: true },
      { source: "/education/archive/3675", destination: "/education/archive/3674", permanent: true },
      { source: "/education/archive/legacy-:id(\\d+)", destination: "/education/archive/:id", permanent: true },
    ];
  },
};
