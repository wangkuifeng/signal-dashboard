"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, BookOpen, Settings, Zap } from "lucide-react";

export default function Sidebar() {
  const pathname = usePathname();

  // 加入了图标配置
  const navItems = [
    { name: "概览", href: "/", icon: LayoutDashboard },
    { name: "规则管理", href: "/rules", icon: Settings },
    { name: "信号字典", href: "/dictionary", icon: BookOpen },
  ];

  return (
    <aside className="w-64 min-h-screen bg-[#020817] border-r border-slate-800/60 p-6 flex flex-col fixed left-0 top-0 z-40">
      {/* Logo 区域 */}
      <div className="flex items-center gap-3 mb-12 mt-2">
        <div className="w-8 h-8 bg-gradient-to-br from-cyan-400 to-blue-600 rounded-lg flex items-center justify-center shadow-[0_0_15px_rgba(6,182,212,0.4)]">
          <Zap className="w-5 h-5 text-white fill-white" />
        </div>
        <h1 className="text-xl font-bold tracking-tight text-white">Signal Engine</h1>
      </div>

      {/* 导航菜单区域 */}
      <nav className="flex-1 space-y-2">
        {navItems.map((item) => {
          // 🚀 完全保留你的高亮判断逻辑
          // 只有路径正好是 "/" 时，概览才高亮
          const isOverviewActive = item.name === "概览" && pathname === "/";
          // 只要路径以 "/rules" 开头（包含 /rules/new），规则管理就高亮
          const isRulesActive = item.name === "规则管理" && pathname.startsWith("/rules");
          // 只要路径以 "/dictionary" 开头，信号字典就高亮
          const isDictionaryActive = item.name === "信号字典" && pathname.startsWith("/dictionary");

          const isActive = isOverviewActive || isRulesActive || isDictionaryActive;

          return (
            <Link
              key={item.name}
              href={item.href}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group border ${
                isActive
                  ? "bg-cyan-500/10 text-cyan-400 shadow-[inset_0_0_10px_rgba(6,182,212,0.1)] border-cyan-500/20"
                  : "text-slate-400 border-transparent hover:text-slate-200 hover:bg-slate-900/80"
              }`}
            >
              <item.icon 
                className={`w-5 h-5 transition-transform duration-200 ${
                  isActive ? "scale-110" : "group-hover:scale-110"
                }`} 
              />
              <span className="font-medium text-sm">{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* 底部版本信息 */}
      <div className="pt-6 border-t border-slate-800/60">
        <p className="text-[10px] uppercase tracking-widest text-slate-600 font-bold mb-4">
          系统版本 v2.4.0-Nexus
        </p>
      </div>
    </aside>
  );
}