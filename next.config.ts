import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cho phép mở dev server qua đường hầm công khai (cloudflared/ngrok) để người khác test
  allowedDevOrigins: ["*.trycloudflare.com", "*.ngrok-free.dev", "*.ngrok-free.app"],
  compress: true,
  // Chỉ nạp các icon/hàm thực sự dùng thay vì cả thư viện → bundle nhỏ, biên dịch dev nhanh hơn
  experimental: {
    optimizePackageImports: ["lucide-react", "recharts", "date-fns", "@tanstack/react-table"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
