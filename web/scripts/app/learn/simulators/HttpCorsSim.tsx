import { useState } from 'react';

export function HttpCorsSim({ onExplore }: { onExplore: () => void }) {
  const [origin, setOrigin] = useState<'same' | 'whitelisted' | 'stranger'>('whitelisted');
  const [method, setMethod] = useState<'GET' | 'DELETE'>('DELETE');
  const [credentials, setCredentials] = useState(true);
  const [allowOriginMode, setAllowOriginMode] = useState<'wildcard' | 'exact'>('wildcard');
  const [cacheMode, setCacheMode] = useState<'max-age' | 'no-cache' | 'no-store'>('no-cache');
  const [etagMatch, setEtagMatch] = useState(true);

  const act = <T,>(setter: (v: T) => void, val: T) => {
    setter(val);
    onExplore();
  };

  const crossOrigin = origin !== 'same';
  const preflight = crossOrigin && method === 'DELETE';
  const corsPass =
    !crossOrigin || (origin === 'whitelisted' && (allowOriginMode === 'exact' || !credentials));

  const corsVerdict = !crossOrigin
    ? '同源请求：不触发 CORS 检查，直接放行。'
    : origin === 'stranger'
      ? '拦截：Origin 不在白名单，浏览器拒绝脚本读取响应。'
      : credentials && allowOriginMode === 'wildcard'
        ? '拦截：携带 Cookie/凭据时 Allow-Origin 不能为 *，必须回显精确 Origin！'
        : '放行：服务器回显精确 Origin（及 Allow-Credentials），浏览器允许读取。';

  const cacheVerdict =
    cacheMode === 'max-age'
      ? '命中本地强缓存（200 from disk/memory cache）：有效期内不发网络请求。'
      : cacheMode === 'no-store'
        ? '禁止一切缓存：每次重新拉取完整 200 响应体。'
        : etagMatch
          ? '发送 If-None-Match 协商校验 → ETag 匹配，返回 304 Not Modified 复用本地缓存。'
          : '发送 If-None-Match 协商校验 → 内容已更新，返回 200 OK 最新响应体。';

  return (
    <div className="sim-box">
      <div className="sim-grid">
        <label className="sim-field">
          <span>请求来源</span>
          <select value={origin} onChange={(e) => act(setOrigin, e.target.value as typeof origin)}>
            <option value="same">同源请求</option>
            <option value="whitelisted">跨源（白名单前端）</option>
            <option value="stranger">跨源（陌生第三方）</option>
          </select>
        </label>
        <label className="sim-field">
          <span>HTTP 方法</span>
          <select value={method} onChange={(e) => act(setMethod, e.target.value as typeof method)}>
            <option value="GET">GET（简单方法）</option>
            <option value="DELETE">DELETE（触发预检）</option>
          </select>
        </label>
        <label className="sim-field">
          <span>Server Allow-Origin</span>
          <select
            value={allowOriginMode}
            onChange={(e) => act(setAllowOriginMode, e.target.value as typeof allowOriginMode)}
          >
            <option value="wildcard">*</option>
            <option value="exact">精确回显 Origin + Vary: Origin</option>
          </select>
        </label>
        <label className="sim-field">
          <span>Cache-Control</span>
          <select
            value={cacheMode}
            onChange={(e) => act(setCacheMode, e.target.value as typeof cacheMode)}
          >
            <option value="max-age">max-age=60</option>
            <option value="no-cache">no-cache（协商）</option>
            <option value="no-store">no-store（不缓存）</option>
          </select>
        </label>
      </div>

      <div className="sim-toggles">
        <label>
          <input
            type="checkbox"
            checked={credentials}
            onChange={(e) => act(setCredentials, e.target.checked)}
          />
          携带凭据（credentials: include）
        </label>
        <label>
          <input
            type="checkbox"
            checked={etagMatch}
            onChange={(e) => act(setEtagMatch, e.target.checked)}
          />
          服务端 ETag 未变化
        </label>
      </div>

      <div className="sim-console">
        <div>
          <strong>预检阶段：</strong>
          {preflight ? '先发 OPTIONS 预检请求（不带业务凭据）' : '无需预检'}
        </div>
        <div className={corsPass ? 'is-ok' : 'is-err'}>
          <strong>CORS 判定：</strong>
          {corsVerdict}
        </div>
        <div>
          <strong>缓存行为：</strong>
          {cacheVerdict}
        </div>
      </div>
    </div>
  );
}
