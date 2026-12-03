import type { ChannelBinding, Platform } from "@/contracts/ad-creator";
import type { CompiledAdGroup } from "@/domain/compiler";
import { TikTokAdapter } from "./tiktok";
import { MetaAdapter } from "./meta";
import type {
  AdapterMediaAssetInfo,
  AdapterValidationResult,
  PlatformAdapter,
} from "./types";

const ADAPTER_REGISTRY: Record<Platform, PlatformAdapter> = {
  tiktok: TikTokAdapter,
  meta: MetaAdapter,
};

export function getPlatformAdapter(platform: Platform): PlatformAdapter {
  return ADAPTER_REGISTRY[platform];
}

export function listPlatformAdapters(): PlatformAdapter[] {
  return Object.values(ADAPTER_REGISTRY);
}

export function validateAdGroupAcrossPlatforms(
  adGroup: CompiledAdGroup,
  platforms: Platform[],
  channelBindings: Record<Platform, ChannelBinding>,
  assetsById: ReadonlyMap<string, AdapterMediaAssetInfo>
): Record<Platform, AdapterValidationResult> {
  const results = {} as Record<Platform, AdapterValidationResult>;
  for (const platform of platforms) {
    const adapter = getPlatformAdapter(platform);
    results[platform] = adapter.validate(
      adGroup,
      channelBindings[platform],
      assetsById
    );
  }
  return results;
}

export * from "./types";
export { TikTokAdapter, MetaAdapter };
