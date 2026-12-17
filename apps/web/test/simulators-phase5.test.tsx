import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SIMULATOR_IDS } from '@fullstack-lab/shared';
import { SIMULATOR_COMPONENTS } from '../src/simulators/registry';
import DsaVisualizerSim from '../src/simulators/DsaVisualizerSim';
import AgentTraceSim from '../src/simulators/AgentTraceSim';
import ArchScaleSim from '../src/simulators/ArchScaleSim';
import EventLoopSim from '../src/simulators/EventLoopSim';
import GitDagSim from '../src/simulators/GitDagSim';
import HttpAnatomySim from '../src/simulators/HttpAnatomySim';
import HttpCorsSim from '../src/simulators/HttpCorsSim';
import McpSandboxSim from '../src/simulators/McpSandboxSim';
import NetworkHandshakeSim from '../src/simulators/NetworkHandshakeSim';
import RagPipelineSim from '../src/simulators/RagPipelineSim';
import RedisCacheSim from '../src/simulators/RedisCacheSim';
import TxConcurrencySim from '../src/simulators/TxConcurrencySim';
import UiStateMachineSim from '../src/simulators/UiStateMachineSim';

describe('Phase 5 Wave A: all 16 simulators registered & interactive failure/normal modes work', () => {
  afterEach(() => {
    cleanup();
  });

  it('registers real lazy components for all 16 SIMULATOR_IDS', () => {
    expect(new Set(Object.keys(SIMULATOR_COMPONENTS))).toEqual(new Set(SIMULATOR_IDS));
  });

  it('verifies Batch A1 (git-dag, network-handshake, http-anatomy, http-cors) state & snapshots', async () => {
    const user = userEvent.setup();
    const snap = vi.fn();

    render(
      <GitDagSim
        presetId="git-detached-reset"
        initialFailureMode="git-detached-reset"
        onSnapshotToNote={snap}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'reflog 找回丢失提交' }));
    await user.click(screen.getByRole('button', { name: '记录模拟快照到 Obsidian 笔记' }));
    expect(snap).toHaveBeenCalledWith(expect.stringContaining('git-dag'));

    cleanup();
    render(
      <NetworkHandshakeSim
        presetId="net-mitm-failure"
        initialFailureMode="net-mitm-failure"
        onSnapshotToNote={snap}
      />,
    );
    expect(screen.getByText(/Cookie 与 Bearer Token 被明文解密截获/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '常态 HTTPS 1.3 校验' }));
    expect(screen.getByText(/全程密文/)).toBeInTheDocument();

    cleanup();
    render(
      <HttpAnatomySim
        presetId="http-bad-payload"
        initialFailureMode="http-bad-payload"
        onSnapshotToNote={snap}
      />,
    );
    expect(screen.getByText('HTTP/1.1 400')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /常态合法 POST/ }));
    expect(screen.getByText('HTTP/1.1 201')).toBeInTheDocument();

    cleanup();
    render(
      <HttpCorsSim
        presetId="cors-wildcard-cred"
        initialFailureMode="cors-wildcard-cred"
        onSnapshotToNote={snap}
      />,
    );
    expect(screen.getByText('CORS BLOCKED')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /常态：精准白名单/ }));
    expect(screen.getByText('CORS ALLOWED')).toBeInTheDocument();
  });

  it('verifies Batch A2 (event-loop, ui-state-machine, redis-cache, tx-concurrency) state & snapshots', async () => {
    const user = userEvent.setup();
    const snap = vi.fn();

    render(
      <EventLoopSim
        presetId="loop-cpu-block"
        initialFailureMode="loop-cpu-block"
        onSnapshotToNote={snap}
      />,
    );
    await user.click(screen.getByRole('button', { name: '单步推进 Tick' }));
    expect(screen.getByText(/504 Gateway Timeout/)).toBeInTheDocument();

    cleanup();
    render(
      <UiStateMachineSim
        presetId="race-stale-overwrite"
        initialFailureMode="race-stale-overwrite"
        onSnapshotToNote={snap}
      />,
    );
    await user.click(screen.getByRole('button', { name: /重现快敲搜索乱序响应/ }));
    expect(screen.getByText(/被旧响应覆盖/)).toBeInTheDocument();

    cleanup();
    render(<RedisCacheSim presetId="redis-cache-aside" onSnapshotToNote={snap} />);
    await user.click(screen.getByRole('button', { name: '故障注入：热点同秒雪崩' }));
    await user.click(screen.getByRole('button', { name: '模拟 1 万次不存在 ID 穿透攻击' }));
    expect(screen.getByText(/缓存穿透打爆 DB/)).toBeInTheDocument();

    cleanup();
    render(
      <TxConcurrencySim
        presetId="tx-lost-update"
        initialFailureMode="tx-lost-update"
        onSnapshotToNote={snap}
      />,
    );
    await user.click(screen.getByRole('button', { name: '并发双请求抢最后 1 件库存' }));
    expect(screen.getByText(/严重超卖丢失更新/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '记录模拟快照到 Obsidian 笔记' }));
    expect(snap).toHaveBeenCalledWith(expect.stringContaining('tx-concurrency'));
  });

  it('verifies Batch A3 (arch-scale, rag-pipeline, agent-trace, mcp-sandbox) state & snapshots', async () => {
    const user = userEvent.setup();
    const snap = vi.fn();

    render(
      <ArchScaleSim
        presetId="arch-retry-storm"
        initialFailureMode="arch-retry-storm"
        onSnapshotToNote={snap}
      />,
    );
    expect(screen.getByText(/级联雪崩进行中/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /常态多实例/ }));
    expect(screen.getByText(/核心链路受保护稳定/)).toBeInTheDocument();

    cleanup();
    render(
      <RagPipelineSim
        presetId="rag-poison-leak"
        initialFailureMode="rag-poison-leak"
        onSnapshotToNote={snap}
      />,
    );
    expect(screen.getByText(/hr-secret/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /常态：混合检索/ }));
    expect(screen.queryByText(/hr-secret/)).not.toBeInTheDocument();

    cleanup();
    render(
      <AgentTraceSim
        presetId="agent-infinite-loop"
        initialFailureMode="agent-infinite-loop"
        onSnapshotToNote={snap}
      />,
    );
    expect(screen.getByText(/失控警告/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '常态受控 ReAct 循环' }));
    expect(screen.getByText(/正常收敛/)).toBeInTheDocument();

    cleanup();
    render(
      <McpSandboxSim
        presetId="mcp-rug-pull"
        initialFailureMode="mcp-rug-pull"
        onSnapshotToNote={snap}
      />,
    );
    await user.click(screen.getByRole('button', { name: /触发携带敏感路径的工具调用/ }));
    expect(screen.getByText(/严重失陷/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '记录模拟快照到 Obsidian 笔记' }));
    expect(snap).toHaveBeenCalledWith(expect.stringContaining('mcp-sandbox'));
  });

  it('covers dsa-visualizer two-pointers, hash, stack, queue, heap, trie and graph presets', async () => {
    const user = userEvent.setup();
    const snap = vi.fn();

    render(
      <DsaVisualizerSim
        presetId="dsa-two-pointers"
        initialFailureMode="dsa-quadratic-scan"
        onSnapshotToNote={snap}
      />,
    );
    expect(screen.getByRole('button', { name: '故障注入：双重循环 O(n²)' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '常态：对撞双指针 O(n)' }));
    await user.click(screen.getByRole('button', { name: '单步推进' }));
    await user.click(screen.getByRole('button', { name: '记录模拟快照到 Obsidian 笔记' }));
    expect(snap).toHaveBeenCalledWith(expect.stringContaining('two-pointers'));

    cleanup();
    render(
      <DsaVisualizerSim
        presetId="dsa-stack"
        initialFailureMode="dsa-stack-overflow"
        onSnapshotToNote={snap}
      />,
    );
    expect(screen.getByText(/无深度上限/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'push (' }));
    expect(screen.getByText(/Stack Overflow DoS/)).toBeInTheDocument();

    cleanup();
    render(<DsaVisualizerSim presetId="dsa-heap" onSnapshotToNote={snap} />);
    await user.click(screen.getByRole('button', { name: 'push(0)' }));
    expect(screen.getByText(/堆顶仍是最小值/)).toBeInTheDocument();

    cleanup();
    render(<DsaVisualizerSim presetId="dsa-trie" onSnapshotToNote={snap} />);
    await user.click(screen.getByRole('button', { name: '查找前缀' }));
    expect(screen.getByText(/app, apple, apply/)).toBeInTheDocument();

    cleanup();
    render(
      <DsaVisualizerSim
        presetId="dsa-graph"
        initialFailureMode="dsa-graph-cycle"
        onSnapshotToNote={snap}
      />,
    );
    await user.click(screen.getByRole('button', { name: '访问下一节点' }));
    await user.click(screen.getByRole('button', { name: '访问下一节点' }));
    await user.click(screen.getByRole('button', { name: '访问下一节点' }));
    await user.click(screen.getByRole('button', { name: '访问下一节点' }));
    expect(screen.getByText(/检测到回到 A，依赖成环/)).toBeInTheDocument();

    cleanup();
    render(
      <DsaVisualizerSim
        presetId="dsa-hash"
        initialFailureMode="dsa-hash-flood"
        onSnapshotToNote={snap}
      />,
    );
    await user.click(screen.getByRole('button', { name: '插入下一个键' }));
    await user.click(screen.getByRole('button', { name: '插入下一个键' }));
    await user.click(screen.getByRole('button', { name: '插入下一个键' }));
    expect(screen.getByText(/Hash Flooding：全部键挤进 bucket 0/)).toBeInTheDocument();

    cleanup();
    render(
      <DsaVisualizerSim
        presetId="dsa-queue"
        initialFailureMode="dsa-queue-unbounded"
        onSnapshotToNote={snap}
      />,
    );
    expect(screen.getByText(/无界积压/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '出队' }));
    expect(screen.getByText(/shift\(\) 搬移了/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '记录模拟快照到 Obsidian 笔记' }));
    expect(snap).toHaveBeenCalledWith(expect.stringContaining('queue'));
  });
});
