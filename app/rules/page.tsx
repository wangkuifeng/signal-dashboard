"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// 模拟从 signal_dictionary 表拉取的信号字典数据
// 真实场景下，你应该在 useEffect 中调用 GET /api/v1/dictionary 获取
const SIGNAL_DICT = [
  { key: "Cell_Max_Temp", desc: "电池最高温度" },
  { key: "Vehicle_Speed", desc: "车速 (km/h)" },
  { key: "Battery_SOC", desc: "电池剩余电量 (%)" },
  { key: "Motor_RPM", desc: "电机转速" },
  { key: "Brake_Pedal_Status", desc: "刹车踏板状态" }
];

export default function NewRulePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  // --- 表单基础状态 ---
  const [ruleName, setRuleName] = useState("");
  const [sinkType, setSinkType] = useState("KAFKA");
  
  // 3. Sink 动态配置状态
  const [kafkaTopic, setKafkaTopic] = useState("vehicle_alerts_topic");
  const [bhDatabase, setBhDatabase] = useState("auto_signal");
  const [bhTable, setBhTable] = useState("target_table_name");

  // 1. 触发条件 (Trigger Logic) 状态
  const [globalLogic, setGlobalLogic] = useState("AND");
  const [conditions, setConditions] = useState([
    { signal: "", operator: ">", value: "" } // 默认给一行空条件
  ]);

  // 2. 数据提取 (Select Fields) 状态
  // 默认勾选必填基础字段
  const [selectedFields, setSelectedFields] = useState<string[]>(["vin", "timestamp"]);

  // --- 处理函数 ---

  // 添加新条件行
  const addCondition = () => {
    setConditions([...conditions, { signal: "", operator: ">", value: "" }]);
  };

  // 删除条件行
  const removeCondition = (index: number) => {
    const newConditions = [...conditions];
    newConditions.splice(index, 1);
    setConditions(newConditions);
  };

  // 更新某一行条件的值
  const updateCondition = (index: number, field: string, value: string) => {
    const newConditions = [...conditions];
    newConditions[index] = { ...newConditions[index], [field]: value };
    setConditions(newConditions);
  };

  // 处理提取字段的勾选切换
  const toggleField = (fieldKey: string) => {
    if (selectedFields.includes(fieldKey)) {
      setSelectedFields(selectedFields.filter(f => f !== fieldKey));
    } else {
      setSelectedFields([...selectedFields, fieldKey]);
    }
  };

  // 🚀 核心逻辑：将前端可视化 UI 状态，翻译成后端需要的 AST JSON
  const buildPayload = () => {
    // 组装 Sink Config
    const sink_config = sinkType === "KAFKA" 
      ? { topic: kafkaTopic }
      : { database: bhDatabase, table: bhTable, flush_interval_ms: 2000 };

    // 组装 AST
    const logic_ast = {
      trigger_logic: {
        operator: globalLogic,
        conditions: conditions.map(c => ({
          signal: c.signal,
          operator: c.operator,
          // 确保数值型转换，如果是字符串可以直接传 c.value
          value: isNaN(Number(c.value)) ? c.value : Number(c.value) 
        }))
      },
      select_fields: selectedFields
    };

    return {
      rule_name: ruleName,
      sink_type: sinkType,
      sink_config: sink_config,
      logic_ast: logic_ast
    };
  };

  // 提交表单
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // 基础校验
    if (conditions.some(c => !c.signal || !c.value)) {
      alert("请完整填写所有触发条件！");
      return;
    }
    if (selectedFields.length === 0) {
      alert("请至少选择一个需要提取的字段！");
      return;
    }

    setLoading(true);
    const payload = buildPayload();
    console.log("即将发送给后端的 Payload:", payload); // 可以在浏览器控制台查看生成的优雅 JSON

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
      router.push("/"); // 跳转回列表页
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
        <p className="text-sm text-slate-500 mt-1">通过可视化配置生成 Flink 实时过滤与路由规则。</p>
      </div>
      
      <form onSubmit={handleSubmit} className="space-y-10">
        
        {/* ================= 基础信息与输出目标 ================= */}
        <section>
          <h3 className="text-lg font-semibold mb-4 border-l-4 border-slate-800 pl-3">基础配置</h3>
          <div className="grid grid-cols-2 gap-6 bg-slate-50 p-6 rounded-lg border border-slate-100">
            <div>
              <label className="block text-sm font-medium mb-2">规则名称</label>
              <Input 
                required 
                placeholder="例如: High_Temp_Alert"
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">输出目标 (Sink)</label>
              <select 
                className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
                value={sinkType}
                onChange={(e) => setSinkType(e.target.value)}
              >
                <option value="KAFKA">写入 Kafka (流转)</option>
                <option value="BYTEHOUSE">写入 ByteHouse (落盘分析)</option>
              </select>
            </div>

            {/* 动态 Sink 配置区 */}
            {sinkType === "KAFKA" ? (
              <div className="col-span-2">
                <label className="block text-sm font-medium mb-2">Kafka Topic 名称</label>
                <Input 
                  required 
                  value={kafkaTopic}
                  onChange={(e) => setKafkaTopic(e.target.value)}
                />
              </div>
            ) : (
              <div className="col-span-2 grid grid-cols-2 gap-4">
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
                className="h-8 rounded border border-slate-200 text-sm px-2 font-medium bg-slate-50"
                value={globalLogic}
                onChange={(e) => setGlobalLogic(e.target.value)}
              >
                <option value="AND">所有 (AND)</option>
                <option value="OR">任一 (OR)</option>
              </select>
              <span className="text-sm text-slate-500">条件时触发：</span>
            </div>
          </div>
          
          <div className="space-y-3">
            {conditions.map((condition, index) => (
              <div key={index} className="flex items-center gap-3 bg-white p-3 border border-slate-200 rounded-md shadow-sm">
                <span className="text-sm font-mono text-slate-400 w-6">{index + 1}.</span>
                
                {/* 信号选择下拉框 */}
                <select 
                  required
                  className="flex h-10 w-1/3 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                  value={condition.signal}
                  onChange={(e) => updateCondition(index, "signal", e.target.value)}
                >
                  <option value="" disabled>-- 选择车载信号 --</option>
                  {SIGNAL_DICT.map(s => (
                    <option key={s.key} value={s.key}>{s.key} ({s.desc})</option>
                  ))}
                </select>

                {/* 运算符 */}
                <select 
                  className="flex h-10 w-24 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
                  value={condition.operator}
                  onChange={(e) => updateCondition(index, "operator", e.target.value)}
                >
                  <option value=">">&gt;</option>
                  <option value="<">&lt;</option>
                  <option value=">=">&gt;=</option>
                  <option value="<=">&lt;=</option>
                  <option value="==">==</option>
                  <option value="!=">!=</option>
                </select>

                {/* 阈值输入 */}
                <Input 
                  required 
                  className="flex-1 font-mono"
                  placeholder="输入阈值..."
                  value={condition.value}
                  onChange={(e) => updateCondition(index, "value", e.target.value)}
                />

                {/* 删除按钮 */}
                <button 
                  type="button" 
                  onClick={() => removeCondition(index)}
                  disabled={conditions.length === 1}
                  className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors disabled:opacity-30"
                >
                  ✕
                </button>
              </div>
            ))}
            
            <Button type="button" variant="outline" size="sm" onClick={addCondition} className="mt-2 text-blue-600 border-blue-200 hover:bg-blue-50">
              + 添加条件
            </Button>
          </div>
        </section>

        {/* ================= 2. 数据提取 (Select Fields) ================= */}
        <section>
          <h3 className="text-lg font-semibold mb-4 border-l-4 border-emerald-500 pl-3">2. 提取信号字段 (Projection)</h3>
          <p className="text-sm text-slate-500 mb-4">当规则触发时，你想提取哪些信号打包发送到目标 Sink？</p>
          
          <div className="grid grid-cols-3 gap-3 p-4 bg-slate-50 border border-slate-100 rounded-lg">
            {/* 默认必填项不可取消 */}
            <label className="flex items-center gap-2 cursor-not-allowed opacity-70">
              <input type="checkbox" checked disabled className="h-4 w-4 rounded text-emerald-600" />
              <span className="text-sm font-mono">vin (车辆识别码)</span>
            </label>
            <label className="flex items-center gap-2 cursor-not-allowed opacity-70">
              <input type="checkbox" checked disabled className="h-4 w-4 rounded text-emerald-600" />
              <span className="text-sm font-mono">timestamp (时间戳)</span>
            </label>
            
            {/* 动态渲染信号字典的选项 */}
            {SIGNAL_DICT.map(s => (
              <label key={s.key} className="flex items-center gap-2 cursor-pointer hover:bg-white p-1 rounded transition-colors">
                <input 
                  type="checkbox" 
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                  checked={selectedFields.includes(s.key)}
                  onChange={() => toggleField(s.key)}
                />
                <span className="text-sm font-mono text-slate-700" title={s.desc}>{s.key}</span>
              </label>
            ))}
          </div>
        </section>

        {/* ================= 提交控制区 ================= */}
        <div className="fixed bottom-0 left-64 right-0 p-4 bg-white border-t border-slate-200 shadow-sm flex justify-end gap-4 px-12 z-10">
          <Button variant="outline" type="button" onClick={() => router.push("/")}>取消返回</Button>
          <Button type="submit" disabled={loading} className="min-w-[120px] bg-slate-900 hover:bg-slate-800">
            {loading ? "提交入库中..." : "保存并下发 Flink"}
          </Button>
        </div>
      </form>
    </div>
  );
}