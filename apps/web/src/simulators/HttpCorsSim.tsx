import { useState } from 'react';
import type { SimulatorProps } from '@fullstack-lab/shared';

export default function HttpCorsSim({
  presetId,
  initialFailureMode,
  onSnapshotToNote,
}: SimulatorProps) {
  const startWildcard = Boolean(initialFailureMode || presetId === 'cors-wildcard-cred');
  const [requestOrigin, setRequestOrigin] = useState('https://app.github.io');
  const [wildcard, setWildcard] = useState(startWildcard);
  const [allowCredentials, setAllowCredentials] = useState(true);
  const [varyOrigin, setVaryOrigin] = useState(!startWildcard);

  const allowOriginHeader = wildcard ? '*' : 'https://app.github.io';
  const wildcardCredentialCrash = wildcard && allowCredentials;
  const originMismatch = !wildcard && requestOrigin !== allowOriginHeader;
  const blockedByBrowser = wildcardCredentialCrash || originMismatch;

  const diagnostic = wildcardCredentialCrash
    ? '浏览器硬拦截：CORS 规范严禁 Access-Control-Allow-Origin: * 与 Access-Control-Allow-Credentials: true 混用！任何第三方网页都能带 Cookie 读你的私有数据是灾难级安全漏洞。'
    : originMismatch
      ? `浏览器拒绝：请求来源 ${requestOrigin} 不在白名单 Allow-Origin=${allowOriginHeader} 中。`
      : '跨源凭证放行成功：精准匹配请求源白名单，且 Vary: Origin 防止 CDN 错误缓存污染。';

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-elevated p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-xs text-accent">SIMULATOR · http-cors</span>
          <h4 className="text-sm font-bold text-ink">浏览器 CORS 同源策略与凭证白名单调参器</h4>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              setWildcard(false);
              setAllowCredentials(true);
              setVaryOrigin(true);
              setRequestOrigin('https://app.github.io');
            }}
            aria-pressed={!wildcard}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              !wildcard
                ? 'border-success bg-success-soft font-semibold text-success'
                : 'border-line bg-surface text-muted'
            }`}
          >
            常态：精准白名单 + Vary: Origin
          </button>
          <button
            type="button"
            onClick={() => {
              setWildcard(true);
              setAllowCredentials(true);
            }}
            aria-pressed={wildcardCredentialCrash}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              wildcardCredentialCrash
                ? 'border-danger bg-danger-soft font-semibold text-danger'
                : 'border-line bg-surface text-muted'
            }`}
          >
            故障：* 与 Credentials 冲突
          </button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-2 rounded-lg border border-line bg-canvas p-3 text-xs">
          <label className="block text-muted">
            浏览器请求 Origin：
            <select
              value={requestOrigin}
              onChange={(e) => setRequestOrigin(e.target.value)}
              className="mt-1 w-full rounded border border-line bg-surface px-2 py-1 font-mono text-ink"
            >
              <option value="https://app.github.io">https://app.github.io (合法前端)</option>
              <option value="https://evil.phishing.test">
                https://evil.phishing.test (恶意站)
              </option>
            </select>
          </label>
          <label className="flex cursor-pointer items-center gap-1.5 text-ink">
            <input
              type="checkbox"
              checked={wildcard}
              onChange={(e) => setWildcard(e.target.checked)}
            />
            <span>配置 Access-Control-Allow-Origin: * (通配符偷懒)</span>
          </label>
          <label className="flex cursor-pointer items-center gap-1.5 text-ink">
            <input
              type="checkbox"
              checked={allowCredentials}
              onChange={(e) => setAllowCredentials(e.target.checked)}
            />
            <span>前端携带 HttpOnly Cookie (credentials: include)</span>
          </label>
          <label className="flex cursor-pointer items-center gap-1.5 text-ink">
            <input
              type="checkbox"
              checked={varyOrigin}
              onChange={(e) => setVaryOrigin(e.target.checked)}
            />
            <span>响应附带 Vary: Origin（防 CDN 缓存投毒）</span>
          </label>
        </div>

        <div className="space-y-2 rounded-lg border border-line bg-canvas p-3 text-xs">
          <pre className="overflow-x-auto rounded bg-surface p-2 font-mono text-xs text-ink">
            {[
              `Access-Control-Allow-Origin: ${allowOriginHeader}`,
              allowCredentials ? 'Access-Control-Allow-Credentials: true' : null,
              varyOrigin ? 'Vary: Origin' : null,
            ]
              .filter(Boolean)
              .join('\n')}
          </pre>
          <div
            className={`rounded border p-2.5 ${
              blockedByBrowser
                ? 'border-danger/60 bg-danger-soft text-danger'
                : 'border-success/60 bg-success-soft text-success'
            }`}
          >
            <div className="font-bold">{blockedByBrowser ? 'CORS BLOCKED' : 'CORS ALLOWED'}</div>
            <p className="mt-1 text-ink">{diagnostic}</p>
          </div>
        </div>
      </div>

      {onSnapshotToNote && (
        <button
          type="button"
          onClick={() =>
            onSnapshotToNote(
              [
                '- 模拟器：`http-cors`',
                `- 配置：Allow-Origin=\`${allowOriginHeader}\`, Credentials=${String(allowCredentials)}, Vary=${String(varyOrigin)}`,
                `- 判定：${diagnostic}`,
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
