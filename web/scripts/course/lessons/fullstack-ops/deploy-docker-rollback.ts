import type { LessonBody } from '../../schema.js';

const lesson: LessonBody = {
  id: 'deploy-docker-rollback',
  scenario:
    '你在本机 Mac 上写好了前端和后端，一切完美。一部署到 Linux 云服务器就报错：Node 版本不对、缺了个环境变量，好不容易跑起来一发新版本还发现结账页白屏了，却因为直接覆盖了旧文件，退都退不回去！',
  objectives: [
    {
      text: '看懂上线三件套的通俗分工：Docker 容器（打包整个运行环境）、反向代理 Nginx（门卫与转发）、健康检查与回滚',
      evidence: '通过线上发布事故分析找出缺失健康检查与回滚机制的根因',
    },
    {
      text: '设计安全的发布顺序：先构建校验与健康探针（/health），发现报错立刻一键切回旧版本',
      evidence: '写出带健康探针校验与自动回滚逻辑的部署切换器代码',
    },
  ],
  activities: [
    {
      id: 'predict',
      kind: 'predict',
      title: '先猜一猜',
      prompt:
        '发布新版本时，运维直接把老进程杀掉再起新进程（就地覆盖）。结果新版本缺少一个 `.env` 变量，启动 2 秒就崩溃退出。这时线上用户看到什么？',
      options: [
        {
          id: '502-outage',
          label:
            '因为老版本已经被杀掉、新版本又起不来，整个网站瞬间全挂（502 Bad Gateway），恢复还得重头再部署老代码',
          feedback: '猜得一点不差！这叫“不可逆覆盖发布”，也是线上最容易造成长时间停机的坏习惯。',
        },
        {
          id: 'auto-keep-old',
          label: '服务器会自动感知报错，继续保留刚才杀掉的老进程',
          feedback: '既然你手动把它 `kill` 掉还覆盖了目录，它不可能自己变回来。',
        },
      ],
      answer: '502-outage',
    },
    {
      id: 'model',
      kind: 'explain',
      title: '外卖厨房搬家箱比喻：Docker 打包环境 + 门卫切换流量',
      blocks: [
        {
          type: 'text',
          text: '把项目搬上公网服务器，最怕两件事：“我电脑上能跑怎么线上不行？”以及“新版挂了怎么 30 秒救回来？”全栈上线用三块积木解决它们：',
        },
        {
          type: 'flow',
          caption: '生产部署与安全切换链路',
          nodes: [
            '1. Docker 镜像打包固定版本运行环境',
            '2. 启动新容器并探测 GET /health 返回 200',
            '3. 反向代理 Nginx 把域名流量切给新容器',
            '4. 保留旧容器待命，异常随时秒级切回',
          ],
        },
        {
          type: 'compare',
          left: {
            title: '反向代理（Nginx / Caddy）干嘛用？',
            items: [
              '对外统一收 80/443 HTTPS 加密流量并自动续证书',
              '把 `/api/*` 转发给后端容器，把静态页面直接喂给浏览器',
              '新版挂掉前不切流量，或者异常时秒切回老端口',
            ],
          },
          right: {
            title: '为什么别直接覆盖文件发布？',
            items: [
              '把不可变产物打成带版本号的 Docker 镜像（如 `v1.0.2`）',
              '必须提供 `GET /health` 顺便检查数据库连得上再返回 200',
              '数据库改表结构也要向后兼容（先加可空列，别直接删旧列）',
            ],
          },
        },
        {
          type: 'callout',
          tone: 'warning',
          text: '回滚大忌：如果新版一上线就把数据库里的某张旧表或字段直接 `DROP` 删了，哪怕代码回滚回 v1，老代码找不到那个字段照样全挂！',
        },
      ],
    },
    {
      id: 'incident',
      kind: 'incident',
      title: '线上停机事故：为什么一次小改动让整站瘫痪 15 分钟？',
      prompt:
        '某团队在没有预览和健康检查的情况下，直接把刚合并的 PR 覆盖部署到唯一一台生产机器，请结合部署流水线指标与日志判断关键失误：',
      service: 'deploy-runner',
      metrics: [
        { label: '网关状态码', value: '100% 502', tone: 'error' },
        { label: '回滚耗时', value: '无旧包可回滚', tone: 'error' },
      ],
      logs: [
        {
          time: '02:10:01',
          level: 'INFO',
          message: 'stop running container v1.4.0 and rm container',
        },
        {
          time: '02:10:05',
          level: 'ERROR',
          message: 'v1.4.1 crashed on boot: Missing env STRIPE_KEY',
        },
        {
          time: '02:10:06',
          level: 'WARN',
          message: 'nginx upstream 127.0.0.1:4000 connection refused',
        },
      ],
      options: [
        {
          id: 'blind-cutover',
          label:
            '先杀旧容器再启新容器且没有在切流量前跑启动校验/健康检查，导致新包崩溃时直接全站 502 且无法瞬间切回！',
          feedback:
            '抓得非常准！应该先起新版本、等 `/health` 绿灯后再让 Nginx 切换流量，且至少保留上一版稳定容器镜像以便回滚。',
        },
        {
          id: 'stripe-too-slow',
          label: 'Nginx 不支持监听 4000 端口导致的。',
          feedback: '日志写得很明白：新版本缺环境变量启动崩溃退出，而老版本已被提前删掉了。',
        },
      ],
      answer: 'blind-cutover',
    },
    {
      id: 'code',
      kind: 'code',
      runtime: 'js',
      title: '动手实现：带健康探针检查与失败自动回滚的发布切换器',
      prompt:
        '实现 `rolloutRelease(currentVersion, nextVersion, probeHealth)`：1）保留 `currentVersion` 不动，先探测 `probeHealth(nextVersion)`；2）若返回 `true`，把流量切到 `{ activeVersion: nextVersion, rolledBack: false }`；3）若返回 `false` 或抛出异常，保持老版本继续服务并返回 `{ activeVersion: currentVersion, rolledBack: true }`。',
      starter:
        'function rolloutRelease(currentVersion, nextVersion, probeHealth) {\n  // 先测新版健康度，不健康绝不切流量\n  return { activeVersion: currentVersion, rolledBack: true };\n}',
      tests:
        "__run('健康探针返回 true 时安全切到新版', () => {\n  const res = rolloutRelease('v1.0', 'v1.1', (v) => v === 'v1.1');\n  assert.equal(res.activeVersion, 'v1.1');\n  assert.equal(res.rolledBack, false);\n});\n__run('健康探针返回 false 或抛错时自动保留旧版并标记回滚', () => {\n  const r1 = rolloutRelease('v1.0', 'v1.2', () => false);\n  assert.equal(r1.activeVersion, 'v1.0');\n  assert.equal(r1.rolledBack, true);\n  const r2 = rolloutRelease('v1.0', 'v1.3', () => { throw new Error('boot fail'); });\n  assert.equal(r2.activeVersion, 'v1.0');\n  assert.equal(r2.rolledBack, true);\n});",
      hints: [
        '用 `try { const healthy = probeHealth(nextVersion); ... } catch { ... }` 包裹探测调用。',
        '只有 `healthy === true` 才返回 `{ activeVersion: nextVersion, rolledBack: false }`。',
        '其余任何情况都返回 `{ activeVersion: currentVersion, rolledBack: true }`。',
      ],
      solution:
        'function rolloutRelease(currentVersion, nextVersion, probeHealth) {\n  try {\n    if (probeHealth(nextVersion) === true) {\n      return { activeVersion: nextVersion, rolledBack: false };\n    }\n  } catch {\n    // 探针报错按不健康处理，保留老版本继续服务\n  }\n  return { activeVersion: currentVersion, rolledBack: true };\n}',
      python: {
        starter:
          'def rollout_release(current_version, next_version, probe_health):\n    # 先探测新版健康度，不健康或抛错则保持旧版并标记 rolledBack=True\n    return {"activeVersion": current_version, "rolledBack": True}',
        tests:
          "def _boom(_v):\n    raise RuntimeError('boot fail')\n\n__run('健康探针返回 True 时安全切到新版', lambda: assert_eq(rollout_release('v1.0', 'v1.1', lambda v: v == 'v1.1'), {'activeVersion': 'v1.1', 'rolledBack': False}))\n__run('健康探针返回 False 或抛错时保留旧版并标记回滚', lambda: (\n    assert_eq(rollout_release('v1.0', 'v1.2', lambda _v: False), {'activeVersion': 'v1.0', 'rolledBack': True}),\n    assert_eq(rollout_release('v1.0', 'v1.3', _boom), {'activeVersion': 'v1.0', 'rolledBack': True}),\n))",
        solution:
          "def rollout_release(current_version, next_version, probe_health):\n    try:\n        if probe_health(next_version) is True:\n            return {'activeVersion': next_version, 'rolledBack': False}\n    except Exception:\n        pass\n    return {'activeVersion': current_version, 'rolledBack': True}",
      },
    },
    {
      id: 'recall',
      kind: 'recall',
      title: '无提示回忆',
      prompt:
        '不看笔记说清楚：1）为什么“先起新容器测过 `/health` 再切 Nginx 流量”叫零停机发布？2）为什么数据库改表结构必须向后兼容旧版代码？',
      checklist: [
        '旧容器在整个验证期间继续接客，只有新容器通过健康检查后才无缝切换网关流量',
        '若新版本上线半小时后发现业务 Bug 需要回滚，如果数据库已删掉旧字段，老版本代码回退后也会直接报错瘫痪',
      ],
    },
    {
      id: 'transfer',
      kind: 'transfer',
      title: '换个场景考考你',
      scenario:
        '你要把全栈项目从原来把用户头像直接存在服务器本地 `./uploads/` 目录，改造成用 Docker 容器自动扩缩容部署。',
      prompt: '继续把头像存在容器本地目录会出什么问题，应该放哪？',
      options: [
        {
          id: 'object-storage',
          label:
            '容器重启或替换新版时里面的本地文件会全部清零消失！头像/文件必须存到独立的对象存储（如 S3/OSS）或持久化外挂卷中',
          feedback:
            '非常关键的容器意识！记住：容器是随时可以丢掉重建的“无状态快餐盒”，持久文件必须放外面。',
        },
        {
          id: 'keep-inside-docker',
          label: '没关系，Docker 会自动把每台容器里新上传的头像同步给所有其他容器',
          feedback:
            '容器之间磁盘是隔离的，重新部署一个新镜像容器后，旧容器里写入的本地文件全没了。',
        },
      ],
      answer: 'object-storage',
    },
  ],
  review: {
    prompt: '核对你即将发布到公网的应用是否做好了防翻车准备。',
    checklist: [
      'Docker 固化运行环境且容器无本地状态依赖',
      '配置 `/health` 探针校验依赖连通性',
      '保留上一版本镜像支持秒级回滚',
    ],
    questions: [
      {
        id: 'q1',
        prompt:
          '你把前端静态产物和后端 API 部署在同一域名下对外开放时，前端用 `/api/orders` 访问后端最干净的架构是？',
        options: [
          {
            id: 'nginx-proxy',
            label:
              '用 Nginx 反向代理在同域下分流：静态路径给前端产物，`/api/*` 内部转发给后端容器端口',
            feedback: '没错！同域下不仅省去了浏览器 CORS 跨域麻烦，HTTPS 证书也统一在门口处理。',
          },
          {
            id: 'expose-db-port',
            label: '把后端端口和数据库 5432 端口全部直接裸露给公网浏览器直连',
            feedback: '数据库绝对不能暴露在公网让浏览器直连！',
          },
        ],
        answer: 'nginx-proxy',
      },
    ],
  },
  evidence: {
    task: '写一份你自己项目的 4 步发布与回滚检查表（含构建前自检、健康探针路径、失败怎么退回）。',
    checklist: ['覆盖了构建前检查与环境变量确认', '写明了失败时如何回滚以及对数据库兼容性的要求'],
  },
  sources: ['mdn-http', 'otel-concepts'],
  updatedAt: '2026-11-25',
};

export default lesson;
