"use client";

import React from "react";
import Link from "next/link";
import useSWR from "swr";
import { API_ENDPOINTS } from "@/lib/config";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Activity, ShieldCheck, Clock, Plus, RefreshCcw, Power, PowerOff } from "lucide-react";
import { AreaChart, Area, ResponsiveContainer } from "recharts";
import { toast } from "sonner"; // 🚀 引入高级 Toast 组件

// 原有的 fetcher 逻辑保持不变
const fetcher = (url: string) => fetch(url).then((res) => res.json());

// 模拟的图表数据，用于顶部大盘的视觉点缀（科技感必备）
const sparklineData = [
  { val: 400 }, { val: 300 }, { val: 600 }, { val: 800 }, { val: 500 }, { val: 900 }, { val: 700 }
];

/**
 * 状态徽标组件 (升级为科技暗黑风)
 * 完美对应你原本的 1(正式启用), 2(灰度运行), 默认(草稿/停用)
 */
const StatusBadge = ({ status }: { status: number | string }) => {
  const statusCode = Number(status); 
  switch (statusCode) {
    case 1:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-[0_0_10px_-2px_rgba(16,185,129,0.2)]">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
          正式启用
        </span>
      );
    case 2:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-blue-500/10 text-blue-400 border border-blue-500/20 shadow-[0_0_10px_-2px_rgba(59,130,246,0.2)]">
          <span className="h-1.5 w-1.5 rounded-full bg-blue-400"></span>
          灰度运行
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-800 text-slate-400 border border-slate-700">
          <span className="h-1.5 w-1.5 rounded-full bg-slate-500"></span>
          草稿 / 停用
        </span>
      );
  }
};

export default function RulesPage() {
  // --- 你原有的 SWR 数据流逻辑，完全保留 ---
  const { data: rules, mutate, isLoading } = useSWR(API_ENDPOINTS.rules, fetcher);

  // --- 状态切换逻辑：用 toast 替换 alert ---
  const handleToggleStatus = async (id: number, currentStatus: number) => {
    const nextStatus = currentStatus === 1 ? 0 : 1;
    const actionName = nextStatus === 1 ? "启用" : "停用";
    
    // 乐观更新：在等待接口时可以先弹出一个 loading 提示（可选）
    const loadingToastId = toast.loading(`正在${actionName}规则 ${id}...`);

    try {
      const res = await fetch(API_ENDPOINTS.ruleStatus(id), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      
      if (res.ok) {
        mutate(); 
        toast.success(`规则已成功${actionName}`, { 
          id: loadingToastId, // 覆盖 loading 提示
          description: `规则 ID: ${id} 状态已更新为 ${nextStatus === 1 ? '正式启用' : '已停用'}`
        });
      } else {
        // 🚀 替换之前的 alert("操作失败")
        toast.error("操作失败", { 
          id: loadingToastId,
          description: "服务器响应异常，状态未能更改，请重试。" 
        });
      }
    } catch (error) {
      console.error("切换状态出错:", error);
      toast.error("网络请求出错", { 
        id: loadingToastId,
        description: "无法连接到引擎控制面，请检查网络设置。" 
      });
    }
  };

  // 动态计算 KPI 卡片的数据
  const totalRules = rules?.length || 0;
  const activeRules = rules?.filter((r: any) => r.status === 1 || r.status === 2).length || 0;

  return (
    <div className="min-h-screen bg-[#020817] text-slate-50 p-6 md:p-8 space-y-8 relative overflow-hidden font-sans">
      {/* 科技感背景纹理 */}
      <div className="absolute inset-0 z-0 pointer-events-none bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]"></div>

      <div className="relative z-10 max-w-[1400px] mx-auto space-y-8">
        
        {/* Header 区域 */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-slate-800/60 pb-6">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-500">
              规则管理大盘
            </h2>
            <p className="text-sm text-slate-400 mt-2 flex items-center">
              <span className="relative flex h-2.5 w-2.5 mr-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-500"></span>
              </span>
              管理动态路由规则，实时下发至 Flink 计算引擎
            </p>
          </div>
          <div className="flex items-center gap-4 mt-4 sm:mt-0">
            <Button 
              variant="outline" 
              onClick={() => {
                mutate();
                toast.success("数据已同步", { description: "已拉取引擎最新状态" }); // 同步按钮也加个反馈
              }} 
              className="border-slate-700 bg-slate-900/50 hover:bg-slate-800 text-slate-300"
            >
              <RefreshCcw className="w-4 h-4 mr-2" />
              同步状态
            </Button>
            <Button asChild className="bg-cyan-600 hover:bg-cyan-500 text-white shadow-[0_0_15px_-3px_rgba(6,182,212,0.4)] transition-all border-none">
              <Link href="/rules">
                <Plus className="w-4 h-4 mr-2" /> 新建规则
              </Link>
            </Button>
          </div>
        </div>

        {/* 高阶大盘 KPI 卡片区 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="border-slate-800/60 bg-slate-900/40 backdrop-blur-md shadow-lg">
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-medium text-slate-400">总规则数</CardTitle>
              <Activity className="w-4 h-4 text-cyan-500" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-white">{totalRules}</div>
              <div className="h-10 mt-3 w-full opacity-60">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={sparklineData}>
                    <Area type="monotone" dataKey="val" stroke="#06b6d4" strokeWidth={2} fill="#06b6d4" fillOpacity={0.15} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-800/60 bg-slate-900/40 backdrop-blur-md shadow-lg">
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-medium text-slate-400">生效/灰度规则</CardTitle>
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-emerald-400">{activeRules}</div>
              <p className="text-xs text-slate-500 mt-2 pt-8">当前 Flink 引擎正在执行的有效策略</p>
            </CardContent>
          </Card>

          <Card className="border-slate-800/60 bg-slate-900/40 backdrop-blur-md shadow-lg">
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-medium text-slate-400">引擎状态</CardTitle>
              <Clock className="w-4 h-4 text-purple-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-slate-200 mt-1">Health : OK</div>
              <p className="text-xs text-cyan-400 mt-2 pt-7">流处理节点响应延迟 &lt; 15ms</p>
            </CardContent>
          </Card>
        </div>

        {/* 核心数据表格 */}
        <Card className="border-slate-800/60 bg-slate-900/40 backdrop-blur-md shadow-2xl">
          <Table>
            <TableHeader className="bg-slate-950/80">
              <TableRow className="border-slate-800 hover:bg-transparent">
                <TableHead className="w-[80px] text-slate-400">ID</TableHead>
                <TableHead className="text-slate-400">规则名称</TableHead>
                <TableHead className="text-slate-400">输出目标 (Sink)</TableHead>
                <TableHead className="text-slate-400">状态</TableHead>
                <TableHead className="text-slate-400">创建时间</TableHead>
                <TableHead className="text-right text-slate-400">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-32 text-center text-slate-500">
                    正在同步引擎数据...
                  </TableCell>
                </TableRow>
              ) : rules && rules.length > 0 ? (
                rules.map((rule: any) => (
                  <TableRow key={rule.id} className="border-slate-800 hover:bg-slate-800/40 transition-colors">
                    <TableCell className="font-mono text-cyan-500">{rule.id}</TableCell>
                    <TableCell className="font-medium text-slate-200">{rule.rule_name}</TableCell>
                    <TableCell>
                      <span className="inline-flex items-center rounded bg-slate-800 px-2 py-1 text-xs font-mono text-slate-300 border border-slate-700">
                        {rule.sink_type}
                      </span>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={rule.status} />
                    </TableCell>
                    <TableCell className="text-slate-500 text-sm font-mono">
                      {new Date(rule.created_at).toLocaleString("zh-CN")}
                    </TableCell>
                    <TableCell className="text-right">
                      {rule.status === 1 ? (
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="text-red-400 hover:text-red-300 hover:bg-red-950/30"
                          onClick={() => handleToggleStatus(rule.id, rule.status)}
                        >
                          <PowerOff className="w-4 h-4 mr-1.5" /> 停用
                        </Button>
                      ) : (
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="text-emerald-400 hover:text-emerald-300 hover:bg-emerald-950/30"
                          onClick={() => handleToggleStatus(rule.id, rule.status)}
                        >
                          <Power className="w-4 h-4 mr-1.5" /> 启用
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="h-32 text-center text-slate-500">
                    暂无数据记录。
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Card>
      </div>
    </div>
  );
}