// lib/config.ts

// 读取环境变量，如果不存在则 fallback 到本地默认地址
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080/api/v1";

export const API_ENDPOINTS = {
  // 规则管理
  rules: `${API_BASE_URL}/rules`,
  // 动态路由：更新规则状态
  ruleStatus: (id: number | string) => `${API_BASE_URL}/rules/${id}/status`,
  // 信号字典
  dictionary: `${API_BASE_URL}/dictionary`,
};