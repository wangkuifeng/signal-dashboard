"use client";

import { useState, useMemo, useEffect } from "react";
import useSWR from "swr";
import { API_ENDPOINTS } from "@/lib/config"; // 🚀 引入提取好的 API 配置文件
import { Input } from "@/components/ui/input";

// 定义 SWR 的通用数据获取函数
const fetcher = (url: string) => fetch(url).then((res) => {
  if (!res.ok) throw new Error("获取字典失败");
  return res.json();
});

// 定义全局常量空数组，避免渲染时产生不同的引用地址导致死循环
const EMPTY_ARRAY: any[] = [];

export default function DictionaryPage() {
  // 🚀 使用配置文件中的统一路由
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

  // 🚀 修复逻辑：当过滤条件（Tab 或 搜索词）改变时，重置页码为 1
  // 这必须放在 useEffect 中，不能放在渲染逻辑或 useMemo 中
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
    <div className="max-w-7xl mx-auto bg-white p-8 rounded-md shadow-sm border border-slate-200 mt-6 pb-12">
      <div className="mb-8 border-b border-slate-100 pb-4 flex justify-between items-end">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">车载信号字典</h2>
          <p className="text-sm text-slate-500 mt-1">
            全局信号元数据中心。当前共维护 <span className="font-mono font-bold text-slate-800">{safeSignalDict.length}</span> 个车载信号。
          </p>
        </div>
        <div className="w-72">
          <Input 
            placeholder="搜索信号名称、描述或架构(如 T4)..." 
            value={searchKeyword} 
            onChange={e => setSearchKeyword(e.target.value)}
            className="bg-slate-50"
          />
        </div>
      </div>

      {/* 域分类 Tabs */}
      <div className="flex gap-2 mb-6 border-b border-slate-200 pb-2 overflow-x-auto">
        {domains.map(domain => (
          <button
            key={domain}
            onClick={() => setActiveTab(domain)}
            className={`px-4 py-2 text-sm font-medium rounded-md whitespace-nowrap transition-colors ${
              activeTab === domain 
                ? "bg-slate-900 text-white shadow-sm" 
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {domain}
          </button>
        ))}
      </div>

      {/* 数据表格 */}
      <div className="border border-slate-200 rounded-md overflow-hidden">
        <table className="w-full text-left text-sm text-slate-600">
          <thead className="bg-slate-50 text-slate-800 font-semibold border-b border-slate-200">
            <tr>
              <th className="px-6 py-3 w-1/4">信号名称 (Signal Key)</th>
              <th className="px-6 py-3 w-1/12">架构</th>
              <th className="px-6 py-3 w-1/6">所属域</th>
              <th className="px-6 py-3 w-1/12">数据类型</th>
              <th className="px-6 py-3 w-2/5">信号描述</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr><td colSpan={5} className="text-center py-8 text-slate-400">正在加载海量字典数据...</td></tr>
            ) : error ? (
              <tr><td colSpan={5} className="text-center py-8 text-red-500">数据加载失败</td></tr>
            ) : currentTableData.length === 0 ? (
              <tr><td colSpan={5} className="text-center py-8 text-slate-400">没有找到匹配的信号记录</td></tr>
            ) : (
              currentTableData.map((signal, idx) => (
                <tr key={`${signal.key}-${idx}`} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-3 font-mono font-medium text-slate-900">
                    <button 
                      className="hover:text-blue-600 text-left transition-colors"
                      title="点击复制信号名称"
                      onClick={() => {
                        navigator.clipboard.writeText(signal.key);
                        alert(`已复制: ${signal.key}`);
                      }}
                    >
                      {signal.key}
                    </button>
                  </td>
                  <td className="px-6 py-3">
                    <span className="inline-block px-2 py-1 bg-slate-100 text-slate-600 text-xs rounded border border-slate-200">
                      {signal.can_type}
                    </span>
                  </td>
                  <td className="px-6 py-3">{signal.domain}</td>
                  <td className="px-6 py-3 font-mono text-xs">{signal.data_type}</td>
                  <td className="px-6 py-3 text-slate-500">{signal.desc}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* 分页控制区 */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-6 px-2">
          <div className="text-sm text-slate-500">
            显示 {(currentPage - 1) * pageSize + 1} 到 {Math.min(currentPage * pageSize, filteredSignals.length)} 条，共 {filteredSignals.length} 条过滤结果
          </div>
          <div className="flex gap-2">
            <button 
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-3 py-1 border border-slate-200 rounded text-sm disabled:opacity-30 hover:bg-slate-50 transition-colors"
            >
              上一页
            </button>
            <div className="px-4 py-1 text-sm font-medium bg-slate-50 border border-slate-200 rounded">
              {currentPage} / {totalPages}
            </div>
            <button 
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="px-3 py-1 border border-slate-200 rounded text-sm disabled:opacity-30 hover:bg-slate-50 transition-colors"
            >
              下一页
            </button>
          </div>
        </div>
      )}
    </div>
  );
}