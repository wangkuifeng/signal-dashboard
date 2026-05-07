import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 1. 务必删掉 output: 'export'，否则转发不生效
  async rewrites() {
    return [
      {
        // 凡是 /api 开头的请求，都转发给服务器本地的 Go 后端
        source: '/api/:path*',
        destination: 'http://localhost:8080/api/:path*', 
      },
    ];
  },
};

export default nextConfig;