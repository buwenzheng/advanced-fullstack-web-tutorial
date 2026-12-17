import { useState } from 'react';
import type { SimulatorProps } from '@fullstack-lab/shared';

interface HandshakeStep {
  phase: 'DNS' | 'TCP' | 'TLS' | 'APP';
  label: string;
  detail: string;
  compromised?: boolean;
}

export default function NetworkHandshakeSim({
  presetId,
  initialFailureMode,
  onSnapshotToNote,
}: SimulatorProps) {
  const startMitm = Boolean(initialFailureMode || presetId === 'net-mitm-failure');
  const [tlsVerify, setTlsVerify] = useState(!startMitm);
  const [spoofedCert, setSpoofedCert] = useState(startMitm);
  const [dnsHijacked, setDnsHijacked] = useState(false);

  const resolvedIp = dnsHijacked ? '203.0.113.66 (攻击者代理节点)' : '93.184.216.34 (真实源站)';
  const blockedByTlsCheck = spoofedCert && tlsVerify;
  const interceptedInPlaintext = spoofedCert && !tlsVerify;

  const timeline: HandshakeStep[] = [
    {
      phase: 'DNS',
      label: `DNS 解析 api.example.com -> ${resolvedIp}`,
      detail: dnsHijacked
        ? '未开启 DNSSEC/HTTPS 校验：客户端被引导连向中间人 IP。'
        : '递归解析返回权威 A 记录。',
      compromised: dnsHijacked,
    },
    {
      phase: 'TCP',
      label: 'TCP 三次握手 (SYN → SYN-ACK → ACK)',
      detail: '建立可靠字节流连接，注意此时链路仍是明文。',
    },
    {
      phase: 'TLS',
      label: spoofedCert ? '服务端出示【伪造自签名证书】' : '服务端出示 CA 签发合法证书',
      detail: tlsVerify
        ? spoofedCert
          ? 'TLS 客户端严格校验信任链与主机名 -> 发现域名/签名不符，立即中止握手！'
          : '验证 CA 链 + 主机名 + OCSP 均合法，通过 ECDHE 协商会话密钥。'
        : '危险：客户端设了 rejectUnauthorized=false，闭眼信任假证书完成密钥协商！',
      compromised: interceptedInPlaintext,
    },
    {
      phase: 'APP',
      label: interceptedInPlaintext
        ? 'HTTPS 请求发往中间人：Cookie 与 Bearer Token 被明文解密截获！'
        : blockedByTlsCheck
          ? '连接被安全阻断（ERR_TLS_CERT_ALTNAME_INVALID），零凭据泄露。'
          : 'HTTPS 加密隧道建立：请求头与 JSON 载荷在网络传输中全程密文。',
      detail: interceptedInPlaintext
        ? '仅靠 HTTPS 协议不够，跳过证书校验等于向中间人奉上加密钥匙。'
        : '安全终止或端到端加密传输完成。',
      compromised: interceptedInPlaintext,
    },
  ];

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-elevated p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-xs text-accent">SIMULATOR · network-handshake</span>
          <h4 className="text-sm font-bold text-ink">DNS / TCP / TLS 1.3 握手与中间人攻击模拟器</h4>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              setTlsVerify(true);
              setSpoofedCert(false);
              setDnsHijacked(false);
            }}
            aria-pressed={tlsVerify && !spoofedCert}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              tlsVerify && !spoofedCert
                ? 'border-success bg-success-soft font-semibold text-success'
                : 'border-line bg-surface text-muted'
            }`}
          >
            常态 HTTPS 1.3 校验
          </button>
          <button
            type="button"
            onClick={() => {
              setTlsVerify(false);
              setSpoofedCert(true);
              setDnsHijacked(true);
            }}
            aria-pressed={!tlsVerify && spoofedCert}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              !tlsVerify && spoofedCert
                ? 'border-danger bg-danger-soft font-semibold text-danger'
                : 'border-line bg-surface text-muted'
            }`}
          >
            攻击：伪造证书 + 禁用校验
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 rounded-lg border border-line bg-canvas p-3 text-xs">
        <label className="flex cursor-pointer items-center gap-1.5 text-ink">
          <input
            type="checkbox"
            checked={dnsHijacked}
            onChange={(e) => setDnsHijacked(e.target.checked)}
          />
          <span>模拟局部网络 DNS 劫持</span>
        </label>
        <label className="flex cursor-pointer items-center gap-1.5 text-ink">
          <input
            type="checkbox"
            checked={spoofedCert}
            onChange={(e) => setSpoofedCert(e.target.checked)}
          />
          <span>接入中间人伪造证书</span>
        </label>
        <label className="flex cursor-pointer items-center gap-1.5 text-ink">
          <input
            type="checkbox"
            checked={tlsVerify}
            onChange={(e) => setTlsVerify(e.target.checked)}
          />
          <span>启用严格证书链校验 (rejectUnauthorized=true)</span>
        </label>
      </div>

      <div className="space-y-2">
        {timeline.map((step) => (
          <div
            key={step.phase}
            className={`rounded-lg border p-3 text-xs ${
              step.compromised
                ? 'border-danger/60 bg-danger-soft text-danger'
                : step.phase === 'APP' && blockedByTlsCheck
                  ? 'border-success/60 bg-success-soft text-success'
                  : 'border-line bg-canvas text-ink'
            }`}
          >
            <div className="font-mono font-bold">
              [{step.phase}] {step.label}
            </div>
            <p className="mt-1 text-ink">{step.detail}</p>
          </div>
        ))}
      </div>

      {onSnapshotToNote && (
        <button
          type="button"
          onClick={() =>
            onSnapshotToNote(
              [
                '- 模拟器：`network-handshake`',
                `- 证书校验=${String(tlsVerify)}，伪造证书=${String(spoofedCert)}，DNS劫持=${String(dnsHijacked)}`,
                `- 结果：${interceptedInPlaintext ? '中间人成功解密窃取会话凭证' : '合法加密建连或安全熔断阻止劫持'}`,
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
