/**
 * 本文件由 contracts/openapi/campaign-api.yaml 生成（make gen）。
 * 严禁手工修改！修改接口请先更新 OpenAPI 契约并重新运行 make gen。
 */

export interface ProblemDetail {
  type?: string;
  title: string;
  status: number;
  detail?: string;
  code: string;
  traceId?: string;
  fieldErrors?: Array<{
    field: string;
    message: string;
  }>;
}

export interface HealthResponse {
  status: "UP" | "DOWN";
  service: string;
  database: "UP" | "DOWN";
  databaseMode: string;
  timestamp: string;
}

export interface AuthUserResponse {
  id: string;
  username: string;
  monthlyQuota: number;
  onboardingCompleted: boolean;
  isGuest: boolean;
}

export interface RegionGroupDto {
  id: string;
  name: string;
  countries: string[];
  languages: string[];
  updatedAt: string;
}
