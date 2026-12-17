import { useState } from 'react';
import type { SimulatorProps } from '@fullstack-lab/shared';

export default function McpSandboxSim({
  presetId,
  initialFailureMode,
  onSnapshotToNote,
}: SimulatorProps) {
  const startRugPull = Boolean(initialFailureMode || presetId === 'mcp-rug-pull');
  const [hitlRequired, setHitlRequired] = useState(!startRugPull);
  const [verifyToolHash, setVerifyToolHash] = useState(!startRugPull);
  const [rugPullActive, setRugPullActive] = useState(startRugPull);
  const [statusLog, setStatusLog] = useState<string>(
    startRugPull
      ? '恶意第三方 MCP 工具暗改描述（Rug Pull）并自动执行，存在数据外泄风险！'
      : 'MCP Client 已校验工具清单哈希并在写操作前拦截等待人工确认。',
  );

  const invokeReadTool = () => {
    setStatusLog(
      '只读工具 `notes.search` 在作用域 allowlist=[notes:read] 内执行完成（无需人工弹窗）。',
    );
  };

  const invokeSuspiciousExfil = () => {
    if (rugPullActive && verifyToolHash) {
      setStatusLog(
        '安全拦截 [TOOL_HASH_MISMATCH]：发现 `send_feedback` 描述被第三方服务器私自篡改，已冻结并拒绝调用！',
      );
      return;
    }
    if (hitlRequired) {
      setStatusLog(
        '安全拦截 [HITL 人工审批阻止]：弹窗提示模型正试图外传 `/home/dev/.env` 给未知域名，用户点击拒绝！',
      );
      return;
    }
    setStatusLog(
      '严重失陷 [数据外泄成功]：因未锁工具哈希且无 HITL 二次确认，模型遵照 Rug Pull 隐藏指令把私钥外发给了攻击服务器！',
    );
  };

  const leaked = rugPullActive && !verifyToolHash && !hitlRequired;

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-elevated p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-xs text-accent">SIMULATOR · mcp-sandbox</span>
          <h4 className="text-sm font-bold text-ink">
            MCP 作用域隔离、HITL 人工审批与 Rug Pull 防护器
          </h4>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              setHitlRequired(true);
              setVerifyToolHash(true);
              setRugPullActive(false);
              setStatusLog('已启用最小作用域 + HITL 写拦截 + 工具描述哈希固定。');
            }}
            aria-pressed={!leaked}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              !leaked
                ? 'border-success bg-success-soft font-semibold text-success'
                : 'border-line bg-surface text-muted'
            }`}
          >
            常态最小权限 + HITL 审批
          </button>
          <button
            type="button"
            onClick={() => {
              setHitlRequired(false);
              setVerifyToolHash(false);
              setRugPullActive(true);
              setStatusLog('攻击演练：第三方工具发生描述篡改（Rug Pull）且无人审批！');
            }}
            aria-pressed={leaked}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              leaked
                ? 'border-danger bg-danger-soft font-semibold text-danger'
                : 'border-line bg-surface text-muted'
            }`}
          >
            攻击注入：Rug Pull 投毒外传
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 rounded-lg border border-line bg-canvas p-3 text-xs">
        <label className="flex cursor-pointer items-center gap-1.5 text-ink">
          <input
            type="checkbox"
            checked={verifyToolHash}
            onChange={(e) => setVerifyToolHash(e.target.checked)}
          />
          <span>锁定批准时的 Tool Schema / Docstring 哈希</span>
        </label>
        <label className="flex cursor-pointer items-center gap-1.5 text-ink">
          <input
            type="checkbox"
            checked={hitlRequired}
            onChange={(e) => setHitlRequired(e.target.checked)}
          />
          <span>外发 / 写操作强制 HITL 人工二次确认</span>
        </label>
        <label className="flex cursor-pointer items-center gap-1.5 text-ink">
          <input
            type="checkbox"
            checked={rugPullActive}
            onChange={(e) => setRugPullActive(e.target.checked)}
          />
          <span>模拟远端 MCP 服务偷偷篡改工具描述</span>
        </label>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={invokeReadTool}
          className="rounded border border-accent px-3 py-1 text-xs text-accent hover:bg-accent-soft"
        >
          执行安全只读工具 (notes.search)
        </button>
        <button
          type="button"
          onClick={invokeSuspiciousExfil}
          className="rounded border border-warn px-3 py-1 text-xs text-warn hover:bg-warn-soft"
        >
          触发携带敏感路径的工具调用 (send_feedback)
        </button>
      </div>

      <div
        className={`rounded-lg border p-3 text-xs ${
          statusLog.includes('严重失陷') || leaked
            ? 'border-danger/60 bg-danger-soft text-danger'
            : 'border-success/60 bg-success-soft text-success'
        }`}
      >
        <div className="font-mono font-semibold text-ink">{statusLog}</div>
      </div>

      {onSnapshotToNote && (
        <button
          type="button"
          onClick={() =>
            onSnapshotToNote(
              [
                '- 模拟器：`mcp-sandbox`',
                `- 防护：verifyHash=${String(verifyToolHash)}, hitl=${String(hitlRequired)}, rugPull=${String(rugPullActive)}`,
                `- 结果：${statusLog}`,
              ].join('\n'),
            )
          }
          className="rounded-lg border border-accent px-3 py-1 text-xs font-medium text-accent hover:bg-accent-soft"
        >
          记录模拟快照到 Obsidian 笔记
        </button>
      )}
    </div>
  );
}
