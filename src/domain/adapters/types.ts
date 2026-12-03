import type { z } from "zod";
import type { ChannelBinding, Platform } from "@/contracts/ad-creator";
import type { CompiledAdGroup } from "@/domain/compiler";

export type ValidationLevel = "pass" | "warning" | "error";

export interface ValidationMessage {
  level: "warning" | "error";
  code: string;
  message: string;
}

export interface AdapterValidationResult {
  platform: Platform;
  status: ValidationLevel;
  messages: ValidationMessage[];
}

export interface AdapterMediaAssetInfo {
  id: string;
  name: string;
  type: string;
  aspectRatio: string;
  durationSec: number | null;
}

export interface PlatformCapabilities {
  supportsCbo: boolean;
  maxAdTextLengthRecommended: number;
  preferredAspectRatios: string[];
  requiresPixelForConversion: boolean;
}

export interface PlatformTransformedPayload {
  platform: Platform;
  adAccountId: string;
  identityId: string;
  pixelId: string | null;
  placementMode: string;
  adGroupName: string;
  adCount: number;
}

export interface PlatformAdapter {
  readonly platform: Platform;
  readonly displayName: string;
  readonly capabilities: PlatformCapabilities;
  readonly extraFieldsSchema: z.ZodTypeAny;
  validate(
    adGroup: CompiledAdGroup,
    binding: ChannelBinding,
    assetsById: ReadonlyMap<string, AdapterMediaAssetInfo>
  ): AdapterValidationResult;
  transform(
    adGroup: CompiledAdGroup,
    binding: ChannelBinding,
    assetsById: ReadonlyMap<string, AdapterMediaAssetInfo>
  ): PlatformTransformedPayload;
}

export function deriveStatusFromMessages(
  messages: ValidationMessage[]
): ValidationLevel {
  if (messages.some((m) => m.level === "error")) return "error";
  if (messages.some((m) => m.level === "warning")) return "warning";
  return "pass";
}
