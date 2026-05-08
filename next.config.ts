import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lift the upload size limit (default 4MB). Actual cap is enforced in the API at 2GB.
  serverExternalPackages: ["sharp"],
  experimental: {
    serverActions: {
      bodySizeLimit: "2gb",
    },
  },
};

export default nextConfig;
