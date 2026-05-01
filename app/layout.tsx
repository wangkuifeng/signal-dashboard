import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Sidebar from "./Sidebar"; // 引入刚才新建的侧边栏组件
import "./globals.css";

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
    <html lang="zh">
      <body className={`${inter.className} flex h-screen overflow-hidden bg-slate-50 text-slate-900`}>
        {/* 左侧侧边栏：使用独立的客户端组件 */}
        <Sidebar />

        {/* 右侧主内容区 */}
        <main className="flex-1 overflow-y-auto p-8">
          <div className="max-w-6xl mx-auto">
            {children}
          </div>
        </main>
      </body>
    </html>
  );
}