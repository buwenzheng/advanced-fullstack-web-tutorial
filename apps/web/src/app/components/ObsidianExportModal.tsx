import { useEffect, useRef, useState } from 'react';
import { exportArchive, importArchive } from '@/storage/db';
import {
  downloadObsidianVaultZip,
  supportsVaultDirectorySync,
  syncObsidianVaultDirectory,
} from '@/storage/obsidian-vault';
import { useToast } from './toast-context';

export function ObsidianExportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { pushToast } = useToast();
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => !el.hasAttribute('disabled') && el.tabIndex !== -1);
      if (focusable.length === 0) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      previouslyFocusedRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleZipExport = async () => {
    setBusy(true);
    try {
      const count = await downloadObsidianVaultZip();
      pushToast(`已打包导出 ${count} 份 Obsidian Markdown 笔记（ZIP）`, 'success');
    } catch (err) {
      pushToast(`导出失败：${err instanceof Error ? err.message : String(err)}`, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDirSync = async () => {
    setBusy(true);
    try {
      const res = await syncObsidianVaultDirectory();
      if (!res.supported) {
        pushToast('当前浏览器不支持目录直写，已改用全库 ZIP 下载', 'info');
        const count = await downloadObsidianVaultZip();
        pushToast(`已导出 ${count} 份笔记（ZIP）`, 'success');
      } else {
        pushToast(
          `已同步写入 ${res.writtenCount} 个文件到本地 Vault「${res.vaultName}」`,
          'success',
        );
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      pushToast(`目录同步失败：${err instanceof Error ? err.message : String(err)}`, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleJsonBackup = async () => {
    setBusy(true);
    try {
      const archive = await exportArchive();
      const blob = new Blob([JSON.stringify(archive, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fullstack-lab-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      pushToast('已导出全量学习档案 JSON 备份', 'success');
    } finally {
      setBusy(false);
    }
  };

  const handleJsonRestore = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const text = await file.text();
      const restored = await importArchive(text);
      pushToast(
        `恢复成功：${restored.progress.length} 课进度、${restored.notes.length} 份笔记、${restored.adrs.length} 份 ADR`,
        'success',
      );
      onClose();
    } catch (err) {
      pushToast(`档案格式无效：${err instanceof Error ? err.message : String(err)}`, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="关闭备份面板"
        className="absolute inset-0 bg-canvas/80 backdrop-blur-xs"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="obsidian-modal-title"
        className="relative z-10 w-full max-w-lg rounded-2xl border border-line bg-surface p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="obsidian-modal-title" className="text-lg font-bold text-ink">
              Obsidian 笔记同步与档案备份
            </h2>
            <p className="mt-1 text-sm text-muted">
              自动生成带 YAML Frontmatter、双向链接 <code>[[wikilinks]]</code> 与 Callouts 的
              Markdown 知识图谱。
            </p>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="rounded-lg border border-line px-2.5 py-1 text-xs text-muted hover:text-ink"
          >
            关闭
          </button>
        </div>

        <div className="mt-5 space-y-3">
          <div className="rounded-xl border border-line bg-surface-elevated p-4">
            <div className="text-sm font-semibold text-ink">1. 全库 Obsidian Vault 打包下载</div>
            <p className="mt-1 text-xs text-muted">
              包含 <code>00-MOC-课程总览.md</code>、13 阶段目录笔记、<code>90-毕业项目-ADR/</code>{' '}
              与 <code>99-Review-错题复盘.md</code>。
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleZipExport()}
              className="mt-3 rounded-lg bg-accent px-3.5 py-1.5 text-sm font-medium text-canvas hover:bg-accent-hover disabled:opacity-50"
            >
              下载全库 .zip
            </button>
          </div>

          <div className="rounded-xl border border-line bg-surface-elevated p-4">
            <div className="text-sm font-semibold text-ink">2. 直写本地 Obsidian Vault 文件夹</div>
            <p className="mt-1 text-xs text-muted">
              {supportsVaultDirectorySync()
                ? '使用浏览器 File System Access API 授权一次本地库目录后，可随时增量覆盖更新。'
                : '当前浏览器暂不支持目录直写，点击将自动切换为 ZIP 导出。'}
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDirSync()}
              className="mt-3 rounded-lg border border-accent px-3.5 py-1.5 text-sm font-medium text-accent hover:bg-accent-soft disabled:opacity-50"
            >
              选择目录并同步 Vault
            </button>
          </div>

          <div className="rounded-xl border border-line bg-surface-elevated p-4">
            <div className="text-sm font-semibold text-ink">3. IndexedDB 档案 JSON 容灾备份</div>
            <p className="mt-1 text-xs text-muted">
              防清缓存或跨电脑使用：可完整导出学习进度、代码草稿、复习队列、笔记与 ADR。
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleJsonBackup()}
                className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:border-accent"
              >
                导出 JSON 备份
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:border-accent"
              >
                从 JSON 恢复档案
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  void handleJsonRestore(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
