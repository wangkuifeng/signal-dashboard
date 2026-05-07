"use client";

import Link from "next/link";
import useSWR from "swr";
import { API_ENDPOINTS } from "@/lib/config"; // 引入统一的 API 配置文件
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";

const fetcher = (url: string) => fetch(url).then((res) => res.json());

/**
 * 状态徽标组件
 * 用于根据规则状态码显示不同的 UI 样式
 */
const StatusBadge = ({ status }: { status: number | string }) => {
  const statusCode = Number(status); 
  switch (statusCode) {
    case 1:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
          正式启用
        </span>
      );
    case 2:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
          <span className="h-1.5 w-1.5 rounded-full bg-blue-500"></span>
          灰度运行
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-50 text-slate-600 border border-slate-200">
          <span className="h-1.5 w-1.5 rounded-full bg-slate-400"></span>
          草稿 / 停用
        </span>
      );
  }
};

export default function RulesPage() {
  /**
   * 使用 SWR 管理数据流
   * API 地址已替换为配置文件中的 rules 路径
   */
  const { data: rules, mutate } = useSWR(API_ENDPOINTS.rules, fetcher);

  /**
   * 处理状态切换逻辑
   * 通过 PATCH 请求更新规则的启用/停用状态
   */
  const handleToggleStatus = async (id: number, currentStatus: number) => {
    // 切换逻辑：启用(1) -> 停用(0)；其他 -> 启用(1)
    const nextStatus = currentStatus === 1 ? 0 : 1;

    try {
      // 使用配置文件中的动态 URL 函数
      const res = await fetch(API_ENDPOINTS.ruleStatus(id), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      if (res.ok) {
        // 成功后通知 SWR 重新获取数据以刷新 UI
        mutate(); 
      } else {
        alert("操作失败");
      }
    } catch (error) {
      console.error("切换状态出错:", error);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">规则管理</h2>
          <p className="text-sm text-slate-500 mt-1">管理动态路由规则，实时下发至 Flink 计算引擎。</p>
        </div>
        <Button asChild>
          <Link href="/rules">新建规则</Link>
        </Button>
      </div>

      <div className="border border-slate-200 rounded-md bg-white shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50/50">
              <TableHead className="w-[80px]">ID</TableHead>
              <TableHead>规则名称</TableHead>
              <TableHead>输出目标 (Sink)</TableHead>
              <TableHead>状态</TableHead>
              <TableHead>创建时间</TableHead>
              <TableHead className="text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rules && rules.length > 0 ? (
              rules.map((rule: any) => (
                <TableRow key={rule.id}>
                  <TableCell className="font-medium">{rule.id}</TableCell>
                  <TableCell className="font-medium text-slate-900">{rule.rule_name}</TableCell>
                  <TableCell>
                    <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
                      {rule.sink_type}
                    </span>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={rule.status} />
                  </TableCell>
                  <TableCell className="text-slate-500 text-sm">
                    {new Date(rule.created_at).toLocaleString("zh-CN")}
                  </TableCell>
                  <TableCell className="text-right">
                    {/* 根据状态动态显示操作按钮 */}
                    {rule.status === 1 ? (
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="text-red-600 border-red-100 hover:bg-red-50"
                        onClick={() => handleToggleStatus(rule.id, rule.status)}
                      >
                        停用
                      </Button>
                    ) : (
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="text-emerald-600 border-emerald-100 hover:bg-emerald-50"
                        onClick={() => handleToggleStatus(rule.id, rule.status)}
                      >
                        启用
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
      </div>
    </div>
  );
}