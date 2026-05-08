import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Sidebar from "./Sidebar";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner"; // 👈 关键：引入 Toaster

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Signal Control Plane",
  description: "Dynamic Rule Engine Dashboard",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh" className="dark">
      {/* 彻底替换为暗黑背景色 #020817 和浅色文字 */}
      <body className={`${inter.className} flex min-h-screen bg-[#020817] text-slate-50 antialiased`}>
        
        {/* 左侧侧边栏：固定定位 */}
        <Sidebar />

        {/* 右侧主内容区：增加 ml-64 (256px) 为侧边栏留出空间 */}
        <main className="flex-1 ml-64 overflow-y-auto">
          {/* 移除之前的 max-w-6xl，让内部 page.tsx 自己控制最大宽度 */}
          <div className="w-full">
            {children}
          </div>
        </main>
        {/* 👈 关键：挂载 Toaster，设置位置和支持丰富颜色 */}
        <Toaster position="top-center" expand={true} richColors />
      </body>
    </html>
  );
}