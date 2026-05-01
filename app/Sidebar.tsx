"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Sidebar() {
  const pathname = usePathname();

  const navItems = [
    { name: "概览", href: "/" },
    { name: "规则管理", href: "/rules" },
    { name: "信号字典", href: "/dictionary" },
  ];

  return (
    <aside className="w-64 bg-white border-r border-slate-200 shadow-sm flex flex-col">
      <div className="h-16 flex items-center px-6 border-b border-slate-100">
        <h1 className="text-lg font-bold tracking-tight">Signal Engine</h1>
      </div>
      <nav className="flex-1 px-4 py-6 space-y-2">
        {navItems.map((item) => {
          // 只有路径正好是 "/" 时，概览才高亮
          const isOverviewActive = item.name === "概览" && pathname === "/";
          // 只要路径以 "/rules" 开头（包含 /rules/new），规则管理就高亮
          const isRulesActive = item.name === "规则管理" && pathname.startsWith("/rules");
          const isDictionaryActive = item.name === "信号字典" && pathname.startsWith("/dictionary"); // ⬅️ 这里也改成 /dictionary

          const isActive = isOverviewActive || isRulesActive || isDictionaryActive;

          return (
            <Link
              key={item.name}
              href={item.href}
              className={`block px-4 py-2 text-sm rounded-md transition-colors ${
                isActive
                  ? "bg-slate-100 text-slate-900 font-medium"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              {item.name}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}