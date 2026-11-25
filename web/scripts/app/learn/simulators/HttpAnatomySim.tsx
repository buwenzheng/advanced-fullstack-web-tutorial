import { useState } from 'react';

type Scenario = 'list' | 'create' | 'unauth' | 'forbidden' | 'not-found' | 'crash';

const CASES: Record<
  Scenario,
  {
    label: string;
    method: string;
    path: string;
    headers: string;
    body: string;
    status: string;
    meaning: string;
    ok: boolean;
  }
> = {
  list: {
    label: '打开首页看文章列表',
    method: 'GET',
    path: '/api/posts?page=1',
    headers: 'Accept: application/json',
    body: '（GET 请求只读数据，没有请求体）',
    status: '200 OK',
    meaning: '快递成功送到：服务器找到了第 1 页文章并装成 JSON 返回。',
    ok: true,
  },
  create: {
    label: '提交表单发布新文章',
    method: 'POST',
    path: '/api/posts',
    headers: 'Content-Type: application/json',
    body: '{ "title": "第一篇笔记", "content": "你好后端" }',
    status: '201 Created',
    meaning: '创建成功：POST 把新数据交给后端存进数据库，返回 201 和新生成的 ID。',
    ok: true,
  },
  unauth: {
    label: '没登录就想发文章',
    method: 'POST',
    path: '/api/posts',
    headers: 'Content-Type: application/json（缺少 Cookie / Token）',
    body: '{ "title": "偷发一篇" }',
    status: '401 Unauthorized',
    meaning: '“你是谁？”——你还没登录（没带门票），请先去登录页。',
    ok: false,
  },
  forbidden: {
    label: '已登录但去删别人的文章',
    method: 'DELETE',
    path: '/api/posts/99',
    headers: 'Authorization: Bearer user_A_token',
    body: '（无请求体）',
    status: '403 Forbidden',
    meaning:
      '“我知道你是 A，但 99 号文章是 B 写的，不准你删！”——区分 401（没登录）和 403（没权限）。',
    ok: false,
  },
  'not-found': {
    label: '请求了一个拼错的接口路径',
    method: 'GET',
    path: '/api/postsss/1',
    headers: 'Accept: application/json',
    body: '（无）',
    status: '404 Not Found',
    meaning: '地址不对：后端路由表里根本没有 /api/postsss 这个路径。',
    ok: false,
  },
  crash: {
    label: '后端代码自己空指针报错了',
    method: 'POST',
    path: '/api/orders',
    headers: 'Content-Type: application/json',
    body: '{ "itemId": 5 }',
    status: '500 Internal Server Error',
    meaning: '锅在后端：4xx 是客户端传错了，5xx 一定是服务端代码或数据库出了异常！',
    ok: false,
  },
};

export function HttpAnatomySim({ onExplore }: { onExplore: () => void }) {
  const [scenario, setScenario] = useState<Scenario>('list');
  const item = CASES[scenario];

  return (
    <div className="sim-box">
      <label className="sim-field">
        <span>选一个前端操作场景，看浏览器发出去什么、后端回什么：</span>
        <select
          value={scenario}
          onChange={(e) => {
            setScenario(e.target.value as Scenario);
            onExplore();
          }}
        >
          {(Object.keys(CASES) as Scenario[]).map((key) => (
            <option key={key} value={key}>
              {CASES[key].label}
            </option>
          ))}
        </select>
      </label>

      <div className="sim-lanes">
        <div className="sim-lane">
          <h3>请求行（方法 + 路径）</h3>
          <code>
            {item.method} {item.path}
          </code>
        </div>
        <div className="sim-lane">
          <h3>请求头（信封说明）</h3>
          <code>{item.headers}</code>
        </div>
        <div className="sim-lane">
          <h3>请求体（包裹内容）</h3>
          <code>{item.body}</code>
        </div>
      </div>

      <div className="sim-console">
        <div className={item.ok ? 'is-ok' : 'is-err'}>
          <strong>服务端返回状态码：</strong>
          <code>{item.status}</code>
        </div>
        <div>
          <strong>大白话翻译：</strong>
          {item.meaning}
        </div>
      </div>
    </div>
  );
}
