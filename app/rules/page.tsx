"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { API_ENDPOINTS } from "@/lib/config";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Terminal, ShieldAlert, Cpu, Plus, Save, ChevronLeft, 
  Search, Trash2, CheckSquare, ListFilter
} from "lucide-react";
import { toast } from "sonner"; // 🚀 引入高级 Toast 组件

// 定义 SWR 的通用数据获取函数
const fetcher = (url: string) => fetch(url).then((res) => {
  if (!res.ok) throw new Error("获取字典失败");
  return res.json();
});

// 定义全局常量空数组，避免渲染时频繁产生新引用触发 useMemo
const EMPTY_ARRAY: any[] = [];

export default function NewRulePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  // 获取信号字典 (包含 key, can_type, domain, data_type, desc)
  const { data: signalDict, error: dictError, isLoading: dictLoading } = useSWR(
    API_ENDPOINTS.dictionary, 
    fetcher,
    { revalidateOnFocus: false } // 字典不常变，离开页面再回来没必要重新拉
  );

  const safeSignalDict = Array.isArray(signalDict) ? signalDict : EMPTY_ARRAY;

  // --- 利用 useMemo 派生域分类和过滤逻辑，保证性能 ---
  
  // 1. 提取所有不重复的 Domain (用于渲染 Tab)
  const domains = useMemo(() => {
    const allDomains = safeSignalDict.map(s => s.domain).filter(Boolean);
    return ["全部", ...Array.from(new Set(allDomains))];
  }, [safeSignalDict]);

  // 2. Projection 区域的 UI 状态
  const [activeTab, setActiveTab] = useState("全部");
  const [searchKeyword, setSearchKeyword] = useState("");

  // 3. 根据 Tab 和 搜索词 过滤要在 Checkbox 区域显示的信号
  const filteredSignals = useMemo(() => {
    return safeSignalDict.filter(s => {
      const matchTab = activeTab === "全部" || s.domain === activeTab;
      const matchSearch = s.key.toLowerCase().includes(searchKeyword.toLowerCase()) || 
                          (s.desc && s.desc.toLowerCase().includes(searchKeyword.toLowerCase()));
      return matchTab && matchSearch;
    });
  }, [safeSignalDict, activeTab, searchKeyword]);


  // --- 表单基础状态 ---
  const [ruleName, setRuleName] = useState("");
  const [sinkType, setSinkType] = useState("KAFKA");
  const [ruleStatus, setRuleStatus] = useState("0"); 
  
  const [kafkaTopic, setKafkaTopic] = useState("vehicle_alerts_topic");
  const [bhDatabase, setBhDatabase] = useState("auto_signal");
  const [bhTable, setBhTable] = useState("target_table_name");

  const [globalLogic, setGlobalLogic] = useState("AND");
  
  const [conditions, setConditions] = useState<any[]>([]);
  const [selectedFields, setSelectedFields] = useState<string[]>(["vin", "timestamp"]);

  // --- 处理函数 ---

  const addCondition = () => {
    setConditions([...conditions, { signal: "", operator: ">", value: "" }]);
  };

  const removeCondition = (index: number) => {
    const newConditions = [...conditions];
    newConditions.splice(index, 1);
    setConditions(newConditions);
  };

  const updateCondition = (index: number, field: string, value: string) => {
    const newConditions = [...conditions];
    newConditions[index] = { ...newConditions[index], [field]: value };
    setConditions(newConditions);
  };

  const toggleField = (fieldKey: string) => {
    if (selectedFields.includes(fieldKey)) {
      setSelectedFields(selectedFields.filter(f => f !== fieldKey));
    } else {
      setSelectedFields([...selectedFields, fieldKey]);
    }
  };

  // 全选/取消全选当前过滤出的信号
  const handleSelectAllFiltered = () => {
    const filteredKeys = filteredSignals.map(s => s.key);
    const allSelected = filteredKeys.every(k => selectedFields.includes(k));
    
    if (allSelected) {
      // 取消全选（保留必填项）
      setSelectedFields(selectedFields.filter(f => !filteredKeys.includes(f) || f === "vin" || f === "timestamp"));
    } else {
      // 全选
      const newSelections = new Set([...selectedFields, ...filteredKeys]);
      setSelectedFields(Array.from(newSelections));
    }
  };

  const handleValidate = () => {
    if (conditions.length > 0 && conditions.some(c => !c.signal || !c.value)) {
      // 🚀 替换 alert
      toast.error("逻辑校验未通过", {
        description: "存在未填写的条件行，或信号名称有误，请检查。",
      });
      return false;
    }
    if (selectedFields.length === 0) {
      // 🚀 替换 alert
      toast.error("逻辑校验未通过", {
        description: "请至少选择一个需要提取的信号字段！",
      });
      return false;
    }
    // 🚀 替换 alert
    toast.success("校验通过", {
      description: "逻辑树 AST 语法合法，可安全下发执行。",
    });
    return true;
  };

  const buildPayload = () => {
    const sink_config = sinkType === "KAFKA" 
      ? { topic: kafkaTopic }
      : { database: bhDatabase, table: bhTable, flush_interval_ms: 2000 };

    const logic_ast = {
      trigger_logic: {
        operator: globalLogic,
        conditions: conditions.map(c => ({
          signal: c.signal,
          operator: c.operator,
          value: isNaN(Number(c.value)) ? c.value : Number(c.value) 
        }))
      },
      select_fields: selectedFields
    };

    return {
      rule_name: ruleName,
      sink_type: sinkType,
      sink_config: sink_config,
      logic_ast: logic_ast,
      status: Number(ruleStatus) 
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (conditions.length > 0 && conditions.some(c => !c.signal || !c.value)) {
      // 🚀 替换 alert
      toast.warning("触发条件不完整", {
        description: "您已添加了触发条件，请完整填写信号和阈值，或将其删除后再提交。",
      });
      return;
    }
    
    setLoading(true);
    // 🚀 增加加载提示
    const toastId = toast.loading("正在编译规则并下发至引擎...");

    const payload = buildPayload();
    try {
      const response = await fetch(API_ENDPOINTS.rules, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "提交失败");
      }
      
      // 🚀 替换 alert，并更新 toast 状态
      toast.success("规则创建成功！", {
        id: toastId,
        description: `规则 ${ruleName} 已成功部署。`,
      });
      
      router.push("/"); 
      router.refresh(); 
    } catch (error: any) {
      console.error(error);
      // 🚀 替换 alert，并更新 toast 状态
      toast.error("创建失败", {
        id: toastId,
        description: error.message || "服务器连接异常，请重试。",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#020817] text-slate-50 p-6 md:p-8 relative overflow-hidden font-sans pb-32">
      {/* 科技感背景网格 */}
      <div className="absolute inset-0 z-0 pointer-events-none bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:32px_32px] opacity-30"></div>

      <div className="relative z-10 max-w-[1200px] mx-auto space-y-8">
        
        {/* Header 区域 */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 border-b border-slate-800/60 pb-6">
          <div>
            <Button 
              variant="ghost" 
              onClick={() => router.push("/")}
              className="text-slate-400 hover:text-white hover:bg-slate-800 -ml-4 mb-2"
            >
              <ChevronLeft className="w-4 h-4 mr-1" /> 返回大盘
            </Button>
            <h2 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 via-blue-400 to-purple-400">
              新建动态规则
            </h2>
            <p className="text-sm text-slate-400 mt-2 flex items-center">
              <Cpu className="w-4 h-4 mr-2 text-cyan-500" />
              通过可视化配置生成 Flink 实时过滤与路由规则，支持多版本灰度管理。
            </p>
          </div>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-8">
          
          {/* ================= 基础配置区 ================= */}
          <section className="bg-slate-900/40 border border-slate-800/60 rounded-xl backdrop-blur-md overflow-hidden shadow-xl">
            <div className="bg-slate-950/50 px-6 py-4 border-b border-slate-800/60 flex items-center gap-2">
              <Terminal className="w-5 h-5 text-cyan-400" />
              <h3 className="text-lg font-semibold text-slate-200">基础配置</h3>
            </div>
            <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">规则名称</label>
                <Input 
                  required 
                  placeholder="例如: High_Temp_Alert" 
                  value={ruleName} 
                  onChange={(e) => setRuleName(e.target.value)}
                  className="bg-slate-950/50 border-slate-700 text-slate-200 focus:border-cyan-500 focus:ring-cyan-500/20 placeholder:text-slate-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">发布状态</label>
                <select 
                  className="flex h-10 w-full rounded-md border border-slate-700 bg-slate-950/50 px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
                  value={ruleStatus} onChange={(e) => setRuleStatus(e.target.value)}
                >
                  <option value="0" className="bg-slate-900">草稿 (仅保存，不下发)</option>
                  <option value="2" className="bg-slate-900">灰度试运行 (仅打日志，不真报警)</option>
                  <option value="1" className="bg-slate-900 text-emerald-400">正式启用 (推流至下游)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">输出目标 (Sink)</label>
                <select 
                  className="flex h-10 w-full rounded-md border border-slate-700 bg-slate-950/50 px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
                  value={sinkType} onChange={(e) => setSinkType(e.target.value)}
                >
                  <option value="KAFKA" className="bg-slate-900">写入 Kafka (流转)</option>
                  <option value="BYTEHOUSE" className="bg-slate-900">写入 ByteHouse (落盘分析)</option>
                </select>
              </div>

              {sinkType === "KAFKA" ? (
                <div className="col-span-1 md:col-span-3 pt-2">
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Kafka Topic 名称</label>
                  <Input 
                    required 
                    value={kafkaTopic} 
                    onChange={(e) => setKafkaTopic(e.target.value)}
                    className="bg-slate-950/50 border-slate-700 text-slate-200 focus:border-cyan-500 focus:ring-cyan-500/20"
                  />
                </div>
              ) : (
                <div className="col-span-1 md:col-span-3 grid grid-cols-2 gap-6 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Database</label>
                    <Input 
                      required 
                      value={bhDatabase} 
                      onChange={(e) => setBhDatabase(e.target.value)}
                      className="bg-slate-950/50 border-slate-700 text-slate-200 focus:border-cyan-500 focus:ring-cyan-500/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Table</label>
                    <Input 
                      required 
                      value={bhTable} 
                      onChange={(e) => setBhTable(e.target.value)}
                      className="bg-slate-950/50 border-slate-700 text-slate-200 focus:border-cyan-500 focus:ring-cyan-500/20"
                    />
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* ================= 1. 触发条件 ================= */}
          <section className="bg-slate-900/40 border border-slate-800/60 rounded-xl backdrop-blur-md shadow-xl">
            <div className="bg-slate-950/50 px-6 py-4 border-b border-slate-800/60 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-purple-400" />
                <h3 className="text-lg font-semibold text-slate-200">1. 触发条件 (Trigger)</h3>
              </div>
              <div className="flex items-center gap-2 bg-slate-900/80 px-3 py-1.5 rounded-lg border border-slate-700">
                <span className="text-sm text-slate-400">满足以下</span>
                <select 
                  className="h-7 rounded border border-slate-600 text-xs px-2 font-medium bg-slate-800 text-slate-200 disabled:opacity-50 focus:border-cyan-500 outline-none"
                  value={globalLogic} onChange={(e) => setGlobalLogic(e.target.value)}
                  disabled={conditions.length === 0}
                >
                  <option value="AND">所有 (AND)</option>
                  <option value="OR">任一 (OR)</option>
                </select>
                <span className="text-sm text-slate-400">条件时触发</span>
              </div>
            </div>
            
            <div className="p-6 space-y-3">
              {conditions.length === 0 ? (
                <div className="p-10 border border-dashed border-slate-700 bg-slate-900/30 rounded-xl flex flex-col items-center justify-center relative overflow-hidden group">
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-cyan-900/10 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000"></div>
                  <div className="w-12 h-12 rounded-full bg-slate-800/50 flex items-center justify-center mb-4 border border-slate-700">
                    <ListFilter className="w-6 h-6 text-slate-500" />
                  </div>
                  <p className="text-sm font-medium text-slate-300">当前处于「全量透传 / 持续采样」模式</p>
                  <p className="text-xs text-slate-500 mt-2 text-center max-w-lg leading-relaxed">
                    未设置任何触发条件。规则生效后，车辆上报的所有数据包只要包含您在下方选中的信号，就会被实时无条件路由至目标 Sink。
                  </p>
                </div>
              ) : (
                conditions.map((condition, index) => (
                  <div key={index} className="flex flex-col md:flex-row md:items-center gap-3 bg-slate-950/40 p-3 border border-slate-800 rounded-lg group hover:border-slate-600 transition-colors">
                    <span className="text-sm font-mono text-cyan-600 w-6 font-bold hidden md:block">{index + 1}.</span>
                    
                    <div className="flex-1 relative">
                      <Input 
                        required 
                        list={`signal-options-${index}`}
                        placeholder={dictLoading ? "加载字典中..." : "搜索或选择车载信号..."}
                        className="h-10 w-full rounded-md border-slate-700 bg-slate-900 text-slate-200 focus:border-cyan-500 focus:ring-cyan-500/20 font-mono text-sm"
                        value={condition.signal}
                        onChange={(e) => updateCondition(index, "signal", e.target.value)}
                        disabled={dictLoading || !!dictError} 
                      />
                      <datalist id={`signal-options-${index}`}>
                        {safeSignalDict.map((s: any) => (
                          <option key={`${s.key}-${s.can_type}`} value={s.key}>
                            [{s.can_type}] {s.desc || s.domain}
                          </option>
                        ))}
                      </datalist>
                    </div>

                    <select 
                      className="h-10 w-full md:w-24 rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-mono text-cyan-400 focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 text-center"
                      value={condition.operator} onChange={(e) => updateCondition(index, "operator", e.target.value)}
                    >
                      <option value=">">&gt;</option>
                      <option value="<">&lt;</option>
                      <option value=">=">&gt;=</option>
                      <option value="<=">&lt;=</option>
                      <option value="==">==</option>
                      <option value="!=">!=</option>
                    </select>

                    <Input 
                      required 
                      className="w-full md:w-48 font-mono h-10 border-slate-700 bg-slate-900 text-slate-200 focus:border-cyan-500 focus:ring-cyan-500/20 placeholder:text-slate-600" 
                      placeholder="输入阈值..."
                      value={condition.value} onChange={(e) => updateCondition(index, "value", e.target.value)}
                    />

                    <button 
                      type="button" onClick={() => removeCondition(index)}
                      className="p-2.5 text-slate-500 hover:text-red-400 hover:bg-red-950/50 rounded-md transition-colors self-end md:self-auto"
                      title="移除条件"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
              
              <div className="flex gap-4 mt-6 pt-2 border-t border-slate-800/60">
                <Button type="button" variant="outline" size="sm" onClick={addCondition} className="text-cyan-400 border-cyan-800 bg-cyan-950/30 hover:bg-cyan-900/50 hover:text-cyan-300">
                  <Plus className="w-4 h-4 mr-1.5" /> 添加触发条件
                </Button>
                {conditions.length > 0 && (
                  <Button type="button" variant="outline" size="sm" onClick={handleValidate} className="text-emerald-400 border-emerald-800 bg-emerald-950/30 hover:bg-emerald-900/50 hover:text-emerald-300">
                    <CheckSquare className="w-4 h-4 mr-1.5" /> 验证逻辑
                  </Button>
                )}
              </div>
            </div>
          </section>

          {/* ================= 2. 数据提取 ================= */}
          <section className="bg-slate-900/40 border border-slate-800/60 rounded-xl backdrop-blur-md shadow-xl overflow-hidden">
            <div className="bg-slate-950/50 px-6 py-4 border-b border-slate-800/60 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div className="flex items-center gap-2">
                <CheckSquare className="w-5 h-5 text-emerald-400" />
                <h3 className="text-lg font-semibold text-slate-200">2. 提取信号字段 (Projection)</h3>
                {dictLoading && <span className="ml-2 px-2 py-0.5 rounded bg-slate-800 text-xs text-slate-400 animate-pulse">加载字典中...</span>}
                {dictError && <span className="ml-2 px-2 py-0.5 rounded bg-red-950/50 text-xs text-red-400 border border-red-900/50">无法连接后端加载字典</span>}
              </div>
              
              <div className="w-full md:w-64 relative group">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-cyan-400 transition-colors" />
                <Input 
                  placeholder="在当前列表中搜索..." 
                  value={searchKeyword} 
                  onChange={e => setSearchKeyword(e.target.value)}
                  className="pl-9 h-9 text-sm bg-slate-900/80 border-slate-700 text-slate-200 focus:border-cyan-500 placeholder:text-slate-600"
                />
              </div>
            </div>
            
            <div className="p-4">
              <div className="flex gap-2 mb-4 pb-2 border-b border-slate-800/60 overflow-x-auto scrollbar-hide">
                {domains.map(domain => (
                  <button
                    key={domain}
                    type="button"
                    onClick={() => setActiveTab(domain)}
                    className={`px-4 py-1.5 text-sm font-medium rounded-lg whitespace-nowrap transition-all border ${
                      activeTab === domain 
                        ? "bg-cyan-500/15 text-cyan-400 border-cyan-500/30 shadow-[0_0_10px_-2px_rgba(6,182,212,0.2)]" 
                        : "bg-slate-900/40 text-slate-400 border-transparent hover:bg-slate-800/60 hover:text-slate-200"
                    }`}
                  >
                    {domain}
                  </button>
                ))}
                
                <div className="ml-auto flex items-center shrink-0 pl-4">
                  <button type="button" onClick={handleSelectAllFiltered} className="text-xs text-emerald-400 hover:text-emerald-300 hover:underline px-2 py-1 rounded hover:bg-emerald-950/30 transition-colors">
                    全选/反选当前列表
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 p-2 max-h-96 overflow-y-auto pr-2 custom-scrollbar">
                
                {activeTab === "全部" && searchKeyword === "" && (
                  <>
                    <label className="flex items-start gap-3 p-2.5 rounded-lg bg-slate-900/50 border border-slate-800 cursor-not-allowed opacity-60">
                      <input type="checkbox" checked disabled className="h-4 w-4 mt-0.5 rounded border-slate-700 text-emerald-500 bg-slate-800" />
                      <div className="flex flex-col">
                        <span className="text-sm font-mono text-slate-300">vin</span>
                        <span className="text-xs text-slate-500 mt-0.5">车辆识别码 (必选)</span>
                      </div>
                    </label>
                    <label className="flex items-start gap-3 p-2.5 rounded-lg bg-slate-900/50 border border-slate-800 cursor-not-allowed opacity-60">
                      <input type="checkbox" checked disabled className="h-4 w-4 mt-0.5 rounded border-slate-700 text-emerald-500 bg-slate-800" />
                      <div className="flex flex-col">
                        <span className="text-sm font-mono text-slate-300">timestamp</span>
                        <span className="text-xs text-slate-500 mt-0.5">时间戳 (必选)</span>
                      </div>
                    </label>
                  </>
                )}
                
                {filteredSignals.length > 0 ? (
                  filteredSignals.map((s: any) => {
                    const isSelected = selectedFields.includes(s.key);
                    return (
                      <label 
                        key={`${s.key}-${s.can_type}`} 
                        className={`flex items-start gap-3 p-2.5 rounded-lg border transition-all cursor-pointer group ${
                          isSelected 
                          ? "bg-emerald-500/5 border-emerald-500/30 shadow-[inset_0_0_10px_rgba(16,185,129,0.05)]" 
                          : "bg-slate-950/40 border-slate-800 hover:border-slate-600 hover:bg-slate-900"
                        }`}
                      >
                        <input 
                          type="checkbox" 
                          className="h-4 w-4 mt-0.5 rounded border-slate-600 text-emerald-500 focus:ring-emerald-500/50 focus:ring-offset-0 bg-slate-900 cursor-pointer"
                          checked={isSelected}
                          onChange={() => toggleField(s.key)}
                        />
                        <div className="flex flex-col overflow-hidden">
                          <span className={`text-sm font-mono truncate transition-colors ${isSelected ? 'text-emerald-400 font-semibold' : 'text-slate-300 group-hover:text-slate-200'}`} title={s.key}>
                            {s.key}
                          </span>
                          <span className="text-xs text-slate-500 truncate mt-0.5" title={s.desc}>
                            <span className="text-slate-600 mr-1">[{s.can_type}]</span>{s.desc}
                          </span>
                        </div>
                      </label>
                    );
                  })
                ) : (
                  <div className="col-span-full py-12 text-center flex flex-col items-center justify-center border border-dashed border-slate-800 rounded-lg bg-slate-900/20">
                    <Search className="w-6 h-6 text-slate-600 mb-2" />
                    <span className="text-sm text-slate-500">没有找到符合条件的信号记录</span>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* ================= 提交控制区 (吸底) ================= */}
          <div className="fixed bottom-0 md:left-64 left-0 right-0 p-4 md:p-5 bg-[#020817]/80 backdrop-blur-xl border-t border-slate-800/60 shadow-[0_-10px_40px_-10px_rgba(0,0,0,0.5)] flex justify-end gap-4 px-6 md:px-12 z-50 transition-all">
            <Button 
              variant="outline" 
              type="button" 
              onClick={() => router.push("/")}
              className="border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              取消返回
            </Button>
            <Button 
              type="submit" 
              disabled={loading || dictError} 
              className="min-w-[160px] bg-cyan-600 hover:bg-cyan-500 text-white border-none shadow-[0_0_15px_-3px_rgba(6,182,212,0.5)] disabled:opacity-50 disabled:shadow-none"
            >
              {loading ? (
                <>
                  <span className="w-4 h-4 mr-2 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                  正在编译下发...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2" />
                  保存并下发 Flink
                </>
              )}
            </Button>
          </div>
        </form>
      </div>

      {/* 添加一段自定义滚动条的 CSS，让 Checkbox 区域的滚动条更好看 */}
      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background-color: #334155; /* slate-700 */
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background-color: #475569; /* slate-600 */
        }
      `}</style>
    </div>
  );
}