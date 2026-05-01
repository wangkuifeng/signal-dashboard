"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// 定义 SWR 的通用数据获取函数
const fetcher = (url: string) => fetch(url).then((res) => {
  if (!res.ok) throw new Error("获取字典失败");
  return res.json();
});

export default function NewRulePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  // 获取信号字典 (包含 key, can_type, domain, data_type, desc)
  const { data: signalDict, error: dictError, isLoading: dictLoading } = useSWR(
    "http://localhost:8080/api/v1/dictionary", 
    fetcher,
    { revalidateOnFocus: false } // 字典不常变，离开页面再回来没必要重新拉
  );

  const safeSignalDict = Array.isArray(signalDict) ? signalDict : [];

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
  
  // 🚀 修改 1：初始状态为空数组，代表“无触发条件 / 持续采样透传”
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

  // 🚀 修改 3 (验证逻辑)：允许 conditions 为空；如果有则必须填完
  const handleValidate = () => {
    if (conditions.length > 0 && conditions.some(c => !c.signal || !c.value)) {
      alert("⚠️ 校验失败：存在未填写的条件行，或信号名称有误。");
      return false;
    }
    if (selectedFields.length === 0) {
      alert("⚠️ 校验失败：请至少选择一个需要提取的字段！");
      return false;
    }
    alert("✅ 逻辑校验通过！AST 语法合法，可安全下发。");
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
    
    // 🚀 修改 3 (提交逻辑)：允许 conditions 为空；如果有则必须填完
    if (conditions.length > 0 && conditions.some(c => !c.signal || !c.value)) {
      alert("您已添加了触发条件，请完整填写信号和阈值，或将其删除后再提交。");
      return;
    }
    
    setLoading(true);
    const payload = buildPayload();
    try {
      const response = await fetch("http://localhost:8080/api/v1/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "提交失败");
      }
      alert("规则创建成功！");
      router.push("/"); 
      router.refresh(); 
    } catch (error: any) {
      alert(`创建失败: ${error.message}`);
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto bg-white p-8 rounded-md shadow-sm border border-slate-200 mt-6 pb-24">
      <div className="mb-8 border-b border-slate-100 pb-4">
        <h2 className="text-2xl font-bold tracking-tight">新建动态规则</h2>
        <p className="text-sm text-slate-500 mt-1">通过可视化配置生成 Flink 实时过滤与路由规则，支持多版本灰度管理。</p>
      </div>
      
      <form onSubmit={handleSubmit} className="space-y-10">
        
        {/* ================= 基础信息与输出目标 ================= */}
        <section>
          <h3 className="text-lg font-semibold mb-4 border-l-4 border-slate-800 pl-3">基础配置</h3>
          <div className="grid grid-cols-3 gap-6 bg-slate-50 p-6 rounded-lg border border-slate-100">
            <div>
              <label className="block text-sm font-medium mb-2">规则名称</label>
              <Input required placeholder="例如: High_Temp_Alert" value={ruleName} onChange={(e) => setRuleName(e.target.value)} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">发布状态</label>
              <select 
                className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                value={ruleStatus} onChange={(e) => setRuleStatus(e.target.value)}
              >
                <option value="0">草稿 (仅保存，不下发)</option>
                <option value="2">灰度试运行 (仅打日志，不真报警)</option>
                <option value="1">正式启用 (推流至下游)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">输出目标 (Sink)</label>
              <select 
                className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                value={sinkType} onChange={(e) => setSinkType(e.target.value)}
              >
                <option value="KAFKA">写入 Kafka (流转)</option>
                <option value="BYTEHOUSE">写入 ByteHouse (落盘分析)</option>
              </select>
            </div>

            {sinkType === "KAFKA" ? (
              <div className="col-span-3">
                <label className="block text-sm font-medium mb-2">Kafka Topic 名称</label>
                <Input required value={kafkaTopic} onChange={(e) => setKafkaTopic(e.target.value)} />
              </div>
            ) : (
              <div className="col-span-3 grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Database</label>
                  <Input required value={bhDatabase} onChange={(e) => setBhDatabase(e.target.value)} />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Table</label>
                  <Input required value={bhTable} onChange={(e) => setBhTable(e.target.value)} />
                </div>
              </div>
            )}
          </div>
        </section>

        {/* ================= 1. 触发条件 (Trigger Logic) ================= */}
        <section>
          <div className="flex justify-between items-end mb-4">
            <h3 className="text-lg font-semibold border-l-4 border-blue-600 pl-3">1. 触发条件 (Trigger)</h3>
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-500">满足以下</span>
              <select 
                className="h-8 rounded border border-slate-200 text-sm px-2 font-medium bg-slate-50 disabled:opacity-50"
                value={globalLogic} onChange={(e) => setGlobalLogic(e.target.value)}
                disabled={conditions.length === 0} // 无条件时禁用
              >
                <option value="AND">所有 (AND)</option>
                <option value="OR">任一 (OR)</option>
              </select>
              <span className="text-sm text-slate-500">条件时触发：</span>
            </div>
          </div>
          
          <div className="space-y-3">
            {/* 🚀 修改 2：空条件时的友好 UI 提示 */}
            {conditions.length === 0 ? (
              <div className="p-8 bg-slate-50 border border-dashed border-slate-300 rounded-md flex flex-col items-center justify-center">
                <p className="text-sm font-medium text-slate-700">当前处于「全量透传 / 持续采样」模式</p>
                <p className="text-xs text-slate-500 mt-2 text-center max-w-lg">
                  未设置任何触发条件。规则生效后，车辆上报的所有数据包只要包含您在下方选中的信号，就会被实时路由至目标 Sink。
                </p>
              </div>
            ) : (
              conditions.map((condition, index) => (
                <div key={index} className="flex items-center gap-3 bg-white p-3 border border-slate-200 rounded-md shadow-sm">
                  <span className="text-sm font-mono text-slate-400 w-6">{index + 1}.</span>
                  
                  <div className="w-[45%] relative">
                    <Input 
                      required 
                      list={`signal-options-${index}`}
                      placeholder={dictLoading ? "加载字典中..." : "搜索或选择车载信号..."}
                      className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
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
                    className="flex h-10 w-24 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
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
                    required className="flex-1 font-mono" placeholder="输入阈值..."
                    value={condition.value} onChange={(e) => updateCondition(index, "value", e.target.value)}
                  />

                  <button 
                    type="button" onClick={() => removeCondition(index)}
                    className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors"
                  >
                    ✕
                  </button>
                </div>
              ))
            )}
            
            <div className="flex gap-4 mt-4">
              <Button type="button" variant="outline" size="sm" onClick={addCondition} className="text-blue-600 border-blue-200 hover:bg-blue-50">
                + 添加触发条件
              </Button>
              {conditions.length > 0 && (
                <Button type="button" variant="outline" size="sm" onClick={handleValidate} className="text-emerald-600 border-emerald-200 hover:bg-emerald-50">
                  ✓ 验证逻辑
                </Button>
              )}
            </div>
          </div>
        </section>

        {/* ================= 2. 数据提取 (Select Fields) ================= */}
        <section>
          <div className="flex justify-between items-end mb-4">
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-semibold border-l-4 border-emerald-500 pl-3">2. 提取信号字段 (Projection)</h3>
              {dictLoading && <span className="text-xs text-slate-400">加载字典中...</span>}
              {dictError && <span className="text-xs text-red-500">无法连接后端加载字典</span>}
            </div>
            
            <div className="w-64">
              <Input 
                placeholder="在当前列表中搜索..." 
                value={searchKeyword} 
                onChange={e => setSearchKeyword(e.target.value)}
                className="h-8 text-sm"
              />
            </div>
          </div>
          
          <div className="bg-slate-50 border border-slate-100 rounded-lg p-1">
            <div className="flex gap-1 mb-2 p-2 border-b border-slate-200 overflow-x-auto">
              {domains.map(domain => (
                <button
                  key={domain}
                  type="button"
                  onClick={() => setActiveTab(domain)}
                  className={`px-3 py-1.5 text-sm font-medium rounded-md whitespace-nowrap transition-colors ${
                    activeTab === domain 
                      ? "bg-white text-slate-900 shadow-sm border border-slate-200" 
                      : "text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                  }`}
                >
                  {domain}
                </button>
              ))}
              
              <div className="ml-auto flex items-center">
                <button type="button" onClick={handleSelectAllFiltered} className="text-xs text-emerald-600 hover:underline px-2">
                  全选/反选当前列表
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 p-3 max-h-72 overflow-y-auto">
              
              {activeTab === "全部" && searchKeyword === "" && (
                <>
                  <label className="flex items-start gap-2 cursor-not-allowed opacity-70 p-1">
                    <input type="checkbox" checked disabled className="h-4 w-4 mt-0.5 rounded text-emerald-600" />
                    <div className="flex flex-col">
                      <span className="text-sm font-mono text-slate-700">vin</span>
                      <span className="text-xs text-slate-500">车辆识别码</span>
                    </div>
                  </label>
                  <label className="flex items-start gap-2 cursor-not-allowed opacity-70 p-1">
                    <input type="checkbox" checked disabled className="h-4 w-4 mt-0.5 rounded text-emerald-600" />
                    <div className="flex flex-col">
                      <span className="text-sm font-mono text-slate-700">timestamp</span>
                      <span className="text-xs text-slate-500">时间戳</span>
                    </div>
                  </label>
                </>
              )}
              
              {filteredSignals.length > 0 ? (
                filteredSignals.map((s: any) => (
                  <label key={`${s.key}-${s.can_type}`} className="flex items-start gap-2 cursor-pointer hover:bg-white p-1 rounded transition-colors group">
                    <input 
                      type="checkbox" 
                      className="h-4 w-4 mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                      checked={selectedFields.includes(s.key)}
                      onChange={() => toggleField(s.key)}
                    />
                    <div className="flex flex-col overflow-hidden">
                      <span className="text-sm font-mono text-slate-700 truncate group-hover:text-emerald-700" title={s.key}>
                        {s.key}
                      </span>
                      <span className="text-xs text-slate-500 truncate" title={s.desc}>
                        [{s.can_type}] {s.desc}
                      </span>
                    </div>
                  </label>
                ))
              ) : (
                <div className="col-span-full py-8 text-center text-sm text-slate-400">
                  没有找到符合条件的信号
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ================= 提交控制区 ================= */}
        <div className="fixed bottom-0 left-64 right-0 p-4 bg-white border-t border-slate-200 shadow-sm flex justify-end gap-4 px-12 z-10">
          <Button variant="outline" type="button" onClick={() => router.push("/")}>取消返回</Button>
          <Button type="submit" disabled={loading || dictError} className="min-w-[120px] bg-slate-900 hover:bg-slate-800 disabled:opacity-50">
            {loading ? "提交入库中..." : "保存并下发 Flink"}
          </Button>
        </div>
      </form>
    </div>
  );
}