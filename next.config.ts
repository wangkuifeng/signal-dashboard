import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'export', // 👈 加上这行，告诉 Next.js 纯静态导出
  // ... 其他配置保持不变
};

export default nextConfig;