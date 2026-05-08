"use client";

import { useState, useMemo, useEffect } from "react";
import useSWR from "swr";
import { API_ENDPOINTS } from "@/lib/config";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react"; // 引入搜索图标提升细节
import { toast } from "sonner";

// 定义 SWR 的通用数据获取函数
const fetcher = (url: string) => fetch(url).then((res) => {
  if (!res.ok) throw new Error("获取字典失败");
  return res.json();
});

// 定义全局常量空数组，避免渲染时产生不同的引用地址导致死循环
const EMPTY_ARRAY: any[] = [];

export default function DictionaryPage() {
  // 使用配置文件中的统一路由
  const { data: signalDict, error, isLoading } = useSWR(
    API_ENDPOINTS.dictionary, 
    fetcher,
    { revalidateOnFocus: false }
  );

  const safeSignalDict = Array.isArray(signalDict) ? signalDict : EMPTY_ARRAY;

  // 状态管理
  const [activeTab, setActiveTab] = useState("全部");
  const [searchKeyword, setSearchKeyword] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 50; // 每页显示 50 条数据

  // 当过滤条件（Tab 或 搜索词）改变时，重置页码为 1
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, searchKeyword]);

  // 提取所有不重复的 Domain
  const domains = useMemo(() => {
    const allDomains = safeSignalDict.map(s => s.domain).filter(Boolean);
    return ["全部", ...Array.from(new Set(allDomains))];
  }, [safeSignalDict]);

  // 过滤数据 (分类 + 搜索) - 纯计算逻辑
  const filteredSignals = useMemo(() => {
    return safeSignalDict.filter(s => {
      const matchTab = activeTab === "全部" || s.domain === activeTab;
      const matchSearch = 
        s.key.toLowerCase().includes(searchKeyword.toLowerCase()) || 
        (s.desc && s.desc.toLowerCase().includes(searchKeyword.toLowerCase())) ||
        (s.can_type && s.can_type.toLowerCase().includes(searchKeyword.toLowerCase()));
      return matchTab && matchSearch;
    });
  }, [safeSignalDict, activeTab, searchKeyword]);

  // 计算分页数据
  const totalPages = Math.ceil(filteredSignals.length / pageSize);
  const currentTableData = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return filteredSignals.slice(startIndex, startIndex + pageSize);
  }, [filteredSignals, currentPage]);

  return (
    <div className="min-h-screen bg-[#020817] text-slate-50 p-6 md:p-8 relative overflow-hidden font-sans">
      {/* 科技感背景网格 */}
      <div className="absolute inset-0 z-0 pointer-events-none bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:32px_32px]"></div>

      <div className="relative z-10 max-w-[1400px] mx-auto space-y-6 pb-12">
        
        {/* Header 区域 */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 border-b border-slate-800/60 pb-6">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-cyan-400">
              车载信号字典
            </h2>
            <p className="text-sm text-slate-400 mt-2">
              全局信号元数据中心。当前共维护 <span className="font-mono font-bold text-cyan-400">{safeSignalDict.length}</span> 个车载信号。
            </p>
          </div>
          <div className="w-full md:w-80 relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-cyan-400 transition-colors" />
            <Input 
              placeholder="搜索信号名称、描述或架构(如 T4)..." 
              value={searchKeyword} 
              onChange={e => setSearchKeyword(e.target.value)}
              className="pl-9 bg-slate-900/50 border-slate-700 focus:border-cyan-500/50 focus:ring-cyan-500/20 text-slate-200 transition-all placeholder:text-slate-600"
            />
          </div>
        </div>

        {/* 域分类 Tabs (霓虹发光样式) */}
        <div className="flex gap-2 pb-2 overflow-x-auto scrollbar-hide">
          {domains.map(domain => (
            <button
              key={domain}
              onClick={() => setActiveTab(domain)}
              className={`px-4 py-2 text-sm font-medium rounded-lg whitespace-nowrap transition-all border ${
                activeTab === domain 
                  ? "bg-cyan-500/15 text-cyan-400 border-cyan-500/30 shadow-[0_0_15px_-3px_rgba(6,182,212,0.2)]" 
                  : "bg-slate-900/40 text-slate-400 border-transparent hover:bg-slate-800/60 hover:text-slate-200"
              }`}
            >
              {domain}
            </button>
          ))}
        </div>

        {/* 数据表格区 (毛玻璃质感) */}
        <div className="border border-slate-800/60 bg-slate-900/40 backdrop-blur-md rounded-xl overflow-hidden shadow-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-300">
              <thead className="bg-slate-950/80 text-slate-400 font-semibold border-b border-slate-800/60">
                <tr>
                  <th className="px-6 py-4 w-1/4">信号名称 (Signal Key)</th>
                  <th className="px-6 py-4 w-1/12">架构</th>
                  <th className="px-6 py-4 w-1/6">所属域</th>
                  <th className="px-6 py-4 w-1/12">数据类型</th>
                  <th className="px-6 py-4 w-2/5">信号描述</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40">
                {isLoading ? (
                  <tr><td colSpan={5} className="text-center py-12 text-slate-500">正在加载海量字典数据...</td></tr>
                ) : error ? (
                  <tr><td colSpan={5} className="text-center py-12 text-red-400">数据加载失败，请检查网络或配置</td></tr>
                ) : currentTableData.length === 0 ? (
                  <tr><td colSpan={5} className="text-center py-12 text-slate-500">没有找到匹配的信号记录</td></tr>
                ) : (
                  currentTableData.map((signal, idx) => (
                    <tr key={`${signal.key}-${idx}`} className="hover:bg-slate-800/40 transition-colors group">
                      <td className="px-6 py-3 font-mono font-medium">
                        <button 
                          className="text-cyan-400 hover:text-cyan-300 text-left transition-colors relative"
                          title="点击复制信号名称"
                          onClick={() => {
                            navigator.clipboard.writeText(signal.key);
                            // 实际开发中建议替换为 Toast 组件
                            toast.success("复制成功", {
                              description: `已将信号键 ${signal.key} 复制到剪贴板`,
                            });
                          }}
                        >
                          {signal.key}
                          <span className="absolute -bottom-1 left-0 w-0 h-[1px] bg-cyan-400 transition-all group-hover:w-full opacity-50"></span>
                        </button>
                      </td>
                      <td className="px-6 py-3">
                        <span className="inline-block px-2 py-1 bg-slate-800 text-slate-300 text-xs rounded border border-slate-700 font-mono">
                          {signal.can_type}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-slate-300">{signal.domain}</td>
                      <td className="px-6 py-3 font-mono text-xs text-purple-400">{signal.data_type}</td>
                      <td className="px-6 py-3 text-slate-400">{signal.desc}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* 分页控制区 */}
        {totalPages > 1 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-6 px-2">
            <div className="text-sm text-slate-500">
              显示 <span className="text-slate-300">{(currentPage - 1) * pageSize + 1}</span> 到 <span className="text-slate-300">{Math.min(currentPage * pageSize, filteredSignals.length)}</span> 条，共 <span className="text-slate-300">{filteredSignals.length}</span> 条过滤结果
            </div>
            <div className="flex items-center gap-2">
              <button 
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-4 py-2 border border-slate-700 bg-slate-900/50 rounded-lg text-sm text-slate-300 disabled:opacity-30 disabled:hover:bg-slate-900/50 hover:bg-slate-800 transition-colors"
              >
                上一页
              </button>
              <div className="px-4 py-2 text-sm font-medium bg-slate-900/80 border border-slate-700 text-cyan-400 rounded-lg">
                {currentPage} <span className="text-slate-500 mx-1">/</span> {totalPages}
              </div>
              <button 
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="px-4 py-2 border border-slate-700 bg-slate-900/50 rounded-lg text-sm text-slate-300 disabled:opacity-30 disabled:hover:bg-slate-900/50 hover:bg-slate-800 transition-colors"
              >
                下一页
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}