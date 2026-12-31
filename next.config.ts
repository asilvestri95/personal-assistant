import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  // Packing Lists became Trips
  async redirects() {
    return [
      { source: "/packing", destination: "/trips", permanent: true },
      { source: "/packing/defaults", destination: "/trips/defaults", permanent: true },
      { source: "/packing/:id", destination: "/trips/:id/packing", permanent: true },
    ];
  },
};

export default nextConfig;
