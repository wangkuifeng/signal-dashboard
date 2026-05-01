import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";

// 强制 Next.js 每次请求都去后端拉取最新数据，不要缓存
export const dynamic = 'force-dynamic';

// 服务端获取数据
async function getRules() {
  try {
    const res = await fetch("http://localhost:8080/api/v1/rules", {
      cache: "no-store", 
    });
    
    if (!res.ok) {
      console.error("后端返回错误:", res.status);
      return [];
    }
    return res.json();
  } catch (error) {
    console.error("无法连接到 Go 后端，请确认 8080 端口服务已启动:", error);
    return [];
  }
}

export default async function RulesPage() {
  const rules = await getRules();

  return (
    <div className="space-y-6">
      {/* 页面头部 */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">规则管理</h2>
          <p className="text-sm text-slate-500 mt-1">
            管理动态路由规则，实时下发至 Flink 计算引擎。
          </p>
        </div>
        
        {/* 指向新建规则表单 */}
        <Button asChild>
          <Link href="/rules">新建规则</Link>
        </Button>
      </div>

      {/* 数据表格区 */}
      <div className="border border-slate-200 rounded-md bg-white shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50/50 hover:bg-slate-50/50">
              <TableHead className="w-[80px]">ID</TableHead>
              <TableHead>规则名称</TableHead>
              <TableHead>输出目标 (Sink)</TableHead>
              <TableHead>状态</TableHead>
              <TableHead className="text-right">创建时间</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rules && rules.length > 0 ? (
              rules.map((rule: any) => (
                <TableRow key={rule.id}>
                  <TableCell className="font-medium">{rule.id}</TableCell>
                  <TableCell>{rule.rule_name}</TableCell>
                  <TableCell>
                    <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
                      {rule.sink_type}
                    </span>
                  </TableCell>
                  <TableCell>
                    {rule.status === 1 ? (
                      <span className="inline-flex items-center gap-1.5 text-sm text-emerald-600">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                        运行中
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-sm text-slate-500">
                        <span className="h-1.5 w-1.5 rounded-full bg-slate-400"></span>
                        已停用
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right text-slate-500">
                    {new Date(rule.created_at).toLocaleString("zh-CN")}
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={5} className="h-32 text-center text-slate-500">
                  暂无规则数据。<br/>请点击右上角【新建规则】，或者检查 Go 后端 (localhost:8080) 是否正在运行。
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}