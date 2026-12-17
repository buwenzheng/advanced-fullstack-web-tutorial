import { useState } from 'react';
import type { SimulatorProps } from '@fullstack-lab/shared';

type SecurityLabTopic = 'sqli' | 'bola' | 'xss';

interface PayloadPreset {
  id: string;
  label: string;
  input: string;
  kind: 'benign' | 'attack';
}

const SQLI_PAYLOADS: PayloadPreset[] = [
  { id: 'normal-alice', label: '正常输入: alice', input: 'alice', kind: 'benign' },
  { id: 'auth-bypass', label: "注入: ' OR '1'='1", input: "' OR '1'='1", kind: 'attack' },
  {
    id: 'union-exfil',
    label: "注入: ' UNION SELECT role, secret FROM users--",
    input: "' UNION SELECT role, api_key FROM users--",
    kind: 'attack',
  },
];

const MOCK_USERS = [
  { id: 1, username: 'alice', role: 'member', apiKey: 'sk_live_alice_100' },
  { id: 2, username: 'root_admin', role: 'admin', apiKey: 'sk_live_admin_TOP_SECRET' },
];

export default function SecuritySandboxSim({
  presetId,
  initialFailureMode,
  onSnapshotToNote,
}: SimulatorProps) {
  const startDefense = !(initialFailureMode || presetId === 'sec-exploit-demo');
  const [topic, setTopic] = useState<SecurityLabTopic>('sqli');
  const [defenseEnabled, setDefenseEnabled] = useState<boolean>(startDefense);
  const [usernameInput, setUsernameInput] = useState<string>(
    startDefense ? 'alice' : "' OR '1'='1",
  );
  const [requestedOrderId, setRequestedOrderId] = useState<number>(102);

  const isBypass =
    !defenseEnabled &&
    (usernameInput.includes("'1'='1") || usernameInput.toLowerCase().includes('union select'));

  const sqlText = defenseEnabled
    ? `SELECT id, username, role FROM users WHERE username = ?;  /* bind[0] = ${JSON.stringify(usernameInput)} */`
    : `SELECT id, username, role FROM users WHERE username = '${usernameInput}';`;

  const returnedUsers = defenseEnabled
    ? MOCK_USERS.filter((u) => u.username === usernameInput)
    : isBypass
      ? MOCK_USERS
      : MOCK_USERS.filter((u) => u.username === usernameInput);

  const bolaOrderOwner = requestedOrderId === 101 ? 'alice (当前登录用户)' : 'bob (他人订单！)';
  const bolaAllowed = requestedOrderId === 101 || !defenseEnabled;

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-elevated p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-xs text-accent">SIMULATOR · security-sandbox</span>
          <h4 className="text-sm font-bold text-ink">Web / API 安全攻防交互实验室</h4>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setDefenseEnabled(true)}
            aria-pressed={defenseEnabled}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              defenseEnabled
                ? 'border-success bg-success-soft font-semibold text-success'
                : 'border-line bg-surface text-muted'
            }`}
          >
            常态防御：参数化 / 归属校验
          </button>
          <button
            type="button"
            onClick={() => {
              setDefenseEnabled(false);
              if (usernameInput === 'alice') setUsernameInput("' OR '1'='1");
            }}
            aria-pressed={!defenseEnabled}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              !defenseEnabled
                ? 'border-danger bg-danger-soft font-semibold text-danger'
                : 'border-line bg-surface text-muted'
            }`}
          >
            攻击注入：关闭防护演示失陷
          </button>
        </div>
      </div>

      <div className="flex gap-2 border-b border-line pb-2 text-xs">
        {(
          [
            ['sqli', 'SQL 注入与参数化'],
            ['bola', 'BOLA / IDOR 越权读取'],
            ['xss', 'XSS 转义边界'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTopic(id)}
            aria-pressed={topic === id}
            className={`rounded-md px-2.5 py-1 ${
              topic === id
                ? 'bg-accent-soft font-semibold text-accent'
                : 'text-muted hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {topic === 'sqli' && (
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-2 rounded-lg border border-line bg-canvas p-3">
            <label htmlFor="sec-username" className="block text-xs font-medium text-muted">
              模拟用户输入 `username`
            </label>
            <input
              id="sec-username"
              type="text"
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              className="w-full rounded border border-line bg-surface px-2.5 py-1.5 font-mono text-xs text-ink"
            />
            <div className="flex flex-wrap gap-1.5">
              {SQLI_PAYLOADS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setUsernameInput(p.input)}
                  className="rounded border border-line bg-surface px-2 py-1 font-mono text-xs text-muted hover:border-accent hover:text-ink"
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="text-xs text-muted">最终提交给数据库引擎的指令：</div>
            <pre
              className={`overflow-x-auto rounded border p-2 font-mono text-xs ${
                isBypass
                  ? 'border-danger/60 bg-danger-soft text-danger'
                  : 'border-line bg-surface text-ink'
              }`}
            >
              {sqlText}
            </pre>
          </div>

          <div className="space-y-2 rounded-lg border border-line bg-canvas p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted">数据库返回结果</span>
              <span className={isBypass ? 'font-bold text-danger' : 'font-semibold text-success'}>
                {isBypass
                  ? '漏洞利用成功：整表用户泄露！'
                  : defenseEnabled
                    ? '安全拦截：输入仅作纯文本字面量比对'
                    : '未命中'}
              </span>
            </div>
            <pre className="overflow-x-auto rounded bg-surface p-2 font-mono text-xs text-ink">
              {JSON.stringify(
                returnedUsers.map((u) =>
                  isBypass && usernameInput.toLowerCase().includes('union')
                    ? u
                    : { id: u.id, username: u.username, role: u.role },
                ),
                null,
                2,
              )}
            </pre>
          </div>
        </div>
      )}

      {topic === 'bola' && (
        <div className="space-y-2 rounded-lg border border-line bg-canvas p-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-muted">当前身份：alice（拥有订单 #101）。请求订单：</span>
            {[101, 102].map((oid) => (
              <button
                key={oid}
                type="button"
                onClick={() => setRequestedOrderId(oid)}
                className={`rounded border px-2 py-1 font-mono ${
                  requestedOrderId === oid
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-line bg-surface text-ink'
                }`}
              >
                GET /api/orders/{oid}
              </button>
            ))}
          </div>
          <div
            className={`rounded border p-2.5 ${
              bolaAllowed && requestedOrderId === 102
                ? 'border-danger/60 bg-danger-soft text-danger'
                : 'border-success/60 bg-success-soft text-success'
            }`}
          >
            {requestedOrderId === 101
              ? '200 OK — 属主 alice 访问本人订单 #101。'
              : defenseEnabled
                ? `403 Forbidden — 服务端执行 WHERE id = ? AND user_id = ?，拦截读取 ${bolaOrderOwner}`
                : `200 OK [BOLA 越权泄密] — 仅按 id=${requestedOrderId} 查询，直接泄露 ${bolaOrderOwner} 的收货地址与金额！`}
          </div>
        </div>
      )}

      {topic === 'xss' && (
        <div className="space-y-2 rounded-lg border border-line bg-canvas p-3 text-xs">
          <p className="text-muted">
            不可信输入包含{' '}
            <code className="font-mono text-ink">&lt;img src=x onerror=alert(1)&gt;</code>：
          </p>
          <div
            className={`rounded border p-2.5 font-mono ${
              defenseEnabled
                ? 'border-success/60 bg-success-soft text-success'
                : 'border-danger/60 bg-danger-soft text-danger'
            }`}
          >
            {defenseEnabled
              ? 'React JSX 文本节点 / textContent 输出：标签被自动转义为纯文本，脚本不会执行。'
              : 'dangerouslySetInnerHTML / innerHTML 直接拼接：浏览器解析 HTML 并立即触发 onerror 脚本窃取状态！'}
          </div>
        </div>
      )}

      {onSnapshotToNote && (
        <button
          type="button"
          onClick={() =>
            onSnapshotToNote(
              [
                '- 模拟器：`security-sandbox`',
                `- 演练专题：${topic}（防御开启=${String(defenseEnabled)}）`,
                `- 载荷/SQL：\`${sqlText}\``,
                `- 判定：${isBypass ? '拼接 SQL 改变语法树导致整库越权返回' : '参数化绑定把输入锁死在数据边界内'}`,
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
