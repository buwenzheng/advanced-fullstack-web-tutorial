import { useState } from 'react';
import type { SimulatorProps } from '@fullstack-lab/shared';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

export default function HttpAnatomySim({
  presetId,
  initialFailureMode,
  onSnapshotToNote,
}: SimulatorProps) {
  const startFail = Boolean(initialFailureMode || presetId === 'http-bad-payload');
  const [method, setMethod] = useState<HttpMethod>('POST');
  const [contentType, setContentType] = useState<string>('application/json');
  const [amount, setAmount] = useState<number>(startFail ? -50 : 120);
  const [idempotencyKey, setIdempotencyKey] = useState<string>('req-abc-001');

  const evaluateResponse = () => {
    if (method === 'POST' && contentType !== 'application/json') {
      return {
        status: 415,
        tone: 'warn' as const,
        reason: 'Unsupported Media Type：服务端拒绝非 application/json 的未解析结构。',
      };
    }
    if ((method === 'POST' || method === 'PUT') && (!Number.isFinite(amount) || amount <= 0)) {
      return {
        status: 400,
        tone: 'danger' as const,
        reason:
          'Bad Request：即便前端表单拦截了负数，攻击者用 curl 照样直发 amount=-50，后端 Zod 契约守门拦截成功！',
      };
    }
    if (method === 'GET') {
      return {
        status: 200,
        tone: 'success' as const,
        reason: 'GET 幂等且安全：只读返回资源列表，不得带有扣款或写库副作用。',
      };
    }
    return {
      status: method === 'POST' ? 201 : 200,
      tone: 'success' as const,
      reason:
        method === 'POST'
          ? `201 Created：创建金额 ${amount} 订单（携带 Idempotency-Key=${idempotencyKey} 防网络重试重复扣款）。`
          : `${method} 语义幂等：多次重放相同请求不会产生额外副作用。`,
    };
  };

  const res = evaluateResponse();

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-elevated p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-xs text-accent">SIMULATOR · http-anatomy</span>
          <h4 className="text-sm font-bold text-ink">HTTP 请求报文、幂等语义与状态码解剖器</h4>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              setMethod('POST');
              setContentType('application/json');
              setAmount(120);
            }}
            aria-pressed={amount > 0}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              amount > 0
                ? 'border-success bg-success-soft font-semibold text-success'
                : 'border-line bg-surface text-muted'
            }`}
          >
            常态合法 POST (201)
          </button>
          <button
            type="button"
            onClick={() => {
              setMethod('POST');
              setContentType('application/json');
              setAmount(-50);
            }}
            aria-pressed={amount <= 0}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              amount <= 0
                ? 'border-danger bg-danger-soft font-semibold text-danger'
                : 'border-line bg-surface text-muted'
            }`}
          >
            故障：绕过前端发负数金额 (400)
          </button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-2 rounded-lg border border-line bg-canvas p-3 text-xs">
          <div className="flex flex-wrap gap-2">
            <label htmlFor="http-method" className="sr-only">
              HTTP 方法
            </label>
            <select
              id="http-method"
              value={method}
              onChange={(e) => setMethod(e.target.value as HttpMethod)}
              className="rounded border border-line bg-surface px-2 py-1 font-mono text-ink"
            >
              <option value="GET">GET</option>
              <option value="POST">POST</option>
              <option value="PUT">PUT</option>
              <option value="DELETE">DELETE</option>
            </select>
            <label htmlFor="http-ctype" className="sr-only">
              Content-Type
            </label>
            <select
              id="http-ctype"
              value={contentType}
              onChange={(e) => setContentType(e.target.value)}
              className="rounded border border-line bg-surface px-2 py-1 font-mono text-ink"
            >
              <option value="application/json">application/json</option>
              <option value="text/plain">text/plain</option>
            </select>
            <label htmlFor="http-amount" className="flex items-center gap-1 text-muted">
              金额:
              <input
                id="http-amount"
                type="number"
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="w-20 rounded border border-line bg-surface px-2 py-1 font-mono text-ink"
              />
            </label>
          </div>
          <label className="block text-muted">
            Idempotency-Key:
            <input
              type="text"
              value={idempotencyKey}
              onChange={(e) => setIdempotencyKey(e.target.value)}
              className="mt-1 w-full rounded border border-line bg-surface px-2 py-1 font-mono text-ink"
            />
          </label>
          <pre className="overflow-x-auto rounded bg-surface p-2 font-mono text-xs text-ink">
            {`${method} /api/orders HTTP/1.1\nHost: api.example.com\nContent-Type: ${contentType}\nIdempotency-Key: ${idempotencyKey}\n\n${method === 'GET' ? '(no body)' : JSON.stringify({ amount }, null, 2)}`}
          </pre>
        </div>

        <div className="space-y-2 rounded-lg border border-line bg-canvas p-3 text-xs">
          <div className="text-muted">服务端契约检验与响应状态</div>
          <div
            className={`rounded border p-3 font-mono font-bold ${
              res.tone === 'success'
                ? 'border-success/60 bg-success-soft text-success'
                : res.tone === 'warn'
                  ? 'border-warn/60 bg-warn-soft text-warn'
                  : 'border-danger/60 bg-danger-soft text-danger'
            }`}
          >
            HTTP/1.1 {res.status}
          </div>
          <p className="leading-relaxed text-ink">{res.reason}</p>
        </div>
      </div>

      {onSnapshotToNote && (
        <button
          type="button"
          onClick={() =>
            onSnapshotToNote(
              [
                '- 模拟器：`http-anatomy`',
                `- 请求：\`${method} /api/orders\` (Content-Type=\`${contentType}\`, amount=${amount}) -> HTTP ${res.status}`,
                `- 结论：${res.reason}`,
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
