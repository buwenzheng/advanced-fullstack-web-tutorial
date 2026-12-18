import { strToU8, zipSync } from 'fflate';
import {
  lessonObsidianFileName,
  renderLessonObsidianMd,
  renderVaultFiles,
} from '@fullstack-lab/shared/obsidian';
import type { LessonBody } from '@fullstack-lab/shared';
import { CONCEPTS, LESSON_MAP, LESSONS, loadLessonBody, STAGE_MAP, STAGES } from '@/course/catalog';
import { CAPSTONE } from '@/course/catalog-extras';
import { getSyncMeta, loadLearningSnapshot, setSyncMeta } from './db';

export interface VaultDirectoryHandle {
  name: string;
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<VaultDirectoryHandle>;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<VaultFileHandle>;
  queryPermission?(descriptor?: { mode?: 'read' | 'readwrite' }): Promise<PermissionState>;
  requestPermission?(descriptor?: { mode?: 'read' | 'readwrite' }): Promise<PermissionState>;
}

export interface VaultFileHandle {
  createWritable(): Promise<{
    write(data: string | Uint8Array): Promise<void>;
    close(): Promise<void>;
  }>;
}

type WindowWithPicker = Window & {
  showDirectoryPicker?: (options?: {
    mode?: 'read' | 'readwrite';
  }) => Promise<VaultDirectoryHandle>;
};

export function supportsVaultDirectorySync(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

function triggerDownload(filename: string, data: BlobPart, mime: string): void {
  const blob = new Blob([data], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function buildSingleLessonMarkdown(lessonId: string): Promise<{
  filename: string;
  markdown: string;
}> {
  const summary = LESSON_MAP.get(lessonId);
  if (!summary) throw new Error(`未知课程 ID: ${lessonId}`);
  const stage = STAGE_MAP.get(summary.stage);
  if (!stage) throw new Error(`未知阶段 ID: ${summary.stage}`);

  const [snapshot, body] = await Promise.all([loadLearningSnapshot(), loadLessonBody(lessonId)]);
  const progress = snapshot.progress.find((p) => p.lessonId === lessonId);
  const note = snapshot.notes.find((n) => n.targetType === 'lesson' && n.targetId === lessonId);
  const drafts = snapshot.drafts.filter((d) => d.lessonId === lessonId);

  const markdown = renderLessonObsidianMd({
    summary,
    stage,
    body: body ?? undefined,
    progress,
    note,
    drafts,
    concepts: CONCEPTS,
    allLessons: LESSONS,
    milestones: CAPSTONE.milestones,
    now: Date.now(),
  });

  return { filename: lessonObsidianFileName(summary), markdown };
}

export async function copyLessonObsidianNote(lessonId: string): Promise<void> {
  const { markdown } = await buildSingleLessonMarkdown(lessonId);
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    await navigator.clipboard.writeText(markdown);
    return;
  }
  throw new Error('当前环境不支持剪贴板写入，请使用下载 .md 功能');
}

export async function downloadLessonObsidianNote(lessonId: string): Promise<string> {
  const { filename, markdown } = await buildSingleLessonMarkdown(lessonId);
  triggerDownload(filename, markdown, 'text/markdown;charset=utf-8');
  return filename;
}

export async function buildAllVaultFileMap(): Promise<Record<string, string>> {
  const snapshot = await loadLearningSnapshot();
  const bodiesMap = new Map<string, LessonBody>();

  // 按需并行加载已有随堂记录、进展或草稿的课程正文以丰富反模式与回忆提取
  const interestingIds = new Set<string>([
    ...snapshot.progress.map((p) => p.lessonId),
    ...snapshot.notes.filter((n) => n.targetType === 'lesson').map((n) => n.targetId),
    ...snapshot.drafts.map((d) => d.lessonId),
  ]);
  await Promise.all(
    Array.from(interestingIds).map(async (id) => {
      const body = await loadLessonBody(id);
      if (body) bodiesMap.set(id, body);
    }),
  );

  return renderVaultFiles({
    stages: STAGES,
    lessons: LESSONS,
    concepts: CONCEPTS,
    milestones: CAPSTONE.milestones,
    bodiesMap,
    progress: snapshot.progress,
    drafts: snapshot.drafts,
    notes: snapshot.notes,
    adrs: snapshot.adrs,
    attempts: snapshot.attempts,
    now: Date.now(),
  });
}

export async function downloadObsidianVaultZip(): Promise<number> {
  const fileMap = await buildAllVaultFileMap();
  const zipInput: Record<string, Uint8Array> = {};
  const entries = Object.entries(fileMap);
  for (const [relPath, content] of entries) {
    zipInput[`fullstack-lab-vault/${relPath}`] = strToU8(content);
  }
  const zipped = zipSync(zipInput, { level: 6 });
  const copy = new Uint8Array(zipped.byteLength);
  copy.set(zipped);
  const stamp = new Date().toISOString().slice(0, 10);
  triggerDownload(`fullstack-lab-obsidian-${stamp}.zip`, copy.buffer, 'application/zip');
  return entries.length;
}

export async function writeFilesToVaultDirectory(
  rootHandle: VaultDirectoryHandle,
  fileMap: Record<string, string>,
): Promise<number> {
  let count = 0;
  for (const [relPath, content] of Object.entries(fileMap)) {
    const parts = relPath.split('/').filter(Boolean);
    const fileName = parts.pop();
    if (!fileName) continue;
    let dir = rootHandle;
    for (const folder of parts) {
      dir = await dir.getDirectoryHandle(folder, { create: true });
    }
    const fileHandle = await dir.getFileHandle(fileName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(content);
    await writable.close();
    count += 1;
  }
  return count;
}

export async function syncObsidianVaultDirectory(): Promise<{
  supported: boolean;
  writtenCount: number;
  vaultName?: string;
}> {
  if (!supportsVaultDirectorySync()) {
    return { supported: false, writtenCount: 0 };
  }
  const picker = (window as WindowWithPicker).showDirectoryPicker;
  if (!picker) {
    return { supported: false, writtenCount: 0 };
  }

  let handle = await getSyncMeta<VaultDirectoryHandle>('vault_dir_handle');
  if (handle && handle.queryPermission) {
    const perm = await handle.queryPermission({ mode: 'readwrite' });
    if (perm !== 'granted' && handle.requestPermission) {
      const req = await handle.requestPermission({ mode: 'readwrite' });
      if (req !== 'granted') handle = null;
    }
  }
  if (!handle) {
    handle = await picker({ mode: 'readwrite' });
    await setSyncMeta('vault_dir_handle', handle);
  }

  const fileMap = await buildAllVaultFileMap();
  const writtenCount = await writeFilesToVaultDirectory(handle, fileMap);
  await setSyncMeta('last_vault_sync_at', Date.now());
  return { supported: true, writtenCount, vaultName: handle.name };
}
