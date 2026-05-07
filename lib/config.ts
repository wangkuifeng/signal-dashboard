// lib/config.ts

// 这里直接写相对路径，不要带域名和 IP
const API_BASE_URL = "/api/v1";

export const API_ENDPOINTS = {
  rules: `${API_BASE_URL}/rules`,
  ruleStatus: (id: number | string) => `${API_BASE_URL}/rules/${id}/status`,
  dictionary: `${API_BASE_URL}/dictionary`,
};