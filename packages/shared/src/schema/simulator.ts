import { z } from 'zod';

export const SIMULATOR_IDS = [
  'cli-shell-sandbox',
  'git-dag',
  'network-handshake',
  'http-anatomy',
  'http-cors',
  'event-loop',
  'ui-state-machine',
  'dsa-visualizer',
  'query-plan',
  'redis-cache',
  'tx-concurrency',
  'security-sandbox',
  'arch-scale',
  'rag-pipeline',
  'agent-trace',
  'mcp-sandbox',
] as const;

export type SimulatorId = (typeof SIMULATOR_IDS)[number];
export const SimulatorIdSchema = z.enum(SIMULATOR_IDS);

const Slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, '只能使用小写字母、数字和连字符');
const Text = z.string().trim().min(1);

export const SimulatorPresetSchema = z.strictObject({
  id: Slug,
  simulator: SimulatorIdSchema,
  title: Text,
  mode: z.enum(['normal', 'failure']),
  description: Text,
  initialParams: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
});

export const SimulatorRegistryEntrySchema = z
  .strictObject({
    id: SimulatorIdSchema,
    title: Text,
    summary: Text,
    presets: z.array(SimulatorPresetSchema).min(2),
  })
  .superRefine((entry, ctx) => {
    const hasNormal = entry.presets.some((p) => p.mode === 'normal');
    const hasFailure = entry.presets.some((p) => p.mode === 'failure');
    if (!hasNormal) {
      ctx.addIssue({
        code: 'custom',
        message: `模拟器 ${entry.id} 必须至少包含 1 个常态（normal）预设`,
      });
    }
    if (!hasFailure) {
      ctx.addIssue({
        code: 'custom',
        message: `模拟器 ${entry.id} 必须至少包含 1 个故障/攻击注入（failure）预设`,
      });
    }
    for (const preset of entry.presets) {
      if (preset.simulator !== entry.id) {
        ctx.addIssue({
          code: 'custom',
          message: `预设 ${preset.id} 的 simulator=${preset.simulator} 与所属模拟器 ${entry.id} 不匹配`,
        });
      }
    }
  });

export type SimulatorPreset = z.infer<typeof SimulatorPresetSchema>;
export type SimulatorRegistryEntry = z.infer<typeof SimulatorRegistryEntrySchema>;

export interface SimulatorProps {
  presetId?: string;
  initialFailureMode?: string;
  onSnapshotToNote?: (markdownSnippet: string) => void;
}
