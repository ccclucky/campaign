export interface DemoImportSummary {
  regionGroups: number;
  targetingPackages: number;
  biddingTabs: number;
  creativeGroups: number;
  estimatedAdGroups: number;
  presetConfig: {
    dimensions: {
      regions: number;
      targetings: number;
      biddings: number;
      creatives: number;
    };
  };
}

/**
 * 为新登录用户或「一键体验」访客导入 2×2×1×2 演示数据。
 * 工单 01 阶段提供基础返回契约，工单 03 落地常用包与活跃草稿表后会同步写入数据库。
 */
export async function importDemoDataForUser(
  _userId: string
): Promise<DemoImportSummary> {
  void _userId;
  return {
    regionGroups: 2,
    targetingPackages: 2,
    biddingTabs: 1,
    creativeGroups: 2,
    estimatedAdGroups: 8,
    presetConfig: {
      dimensions: {
        regions: 2,
        targetings: 2,
        biddings: 1,
        creatives: 2,
      },
    },
  };
}
