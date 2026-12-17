import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CliShellSandboxSim from '../src/simulators/CliShellSandboxSim';
import DsaVisualizerSim from '../src/simulators/DsaVisualizerSim';
import QueryPlanSim from '../src/simulators/QueryPlanSim';
import SecuritySandboxSim from '../src/simulators/SecuritySandboxSim';
import { SimulatorHost } from '../src/simulators/SimulatorHost';

describe('Phase 3 interactive simulators', () => {
  afterEach(() => {
    cleanup();
  });

  it('fixes chmod 777 & PATH inside CliShellSandboxSim and snapshots to note', async () => {
    const user = userEvent.setup();
    const onSnapshot = vi.fn();
    render(
      <CliShellSandboxSim
        presetId="shell-normal"
        initialFailureMode="shell-perm-leak"
        onSnapshotToNote={onSnapshot}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'ssh-check' }));
    expect(screen.getByText(/UNPROTECTED PRIVATE KEY FILE/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'chmod 600 ~/.ssh/id_ed25519' }));
    await user.click(screen.getByRole('button', { name: 'ssh-check' }));
    expect(screen.getByText(/authentication handshake permitted/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '记录模拟快照到 Obsidian 笔记' }));
    expect(onSnapshot).toHaveBeenCalledWith(expect.stringContaining('cli-shell-sandbox'));
  });

  it('simulates bounded LRU eviction and unbounded OOM warning in DsaVisualizerSim', async () => {
    const user = userEvent.setup();
    const onSnapshot = vi.fn();
    render(<DsaVisualizerSim presetId="dsa-lru-normal" onSnapshotToNote={onSnapshot} />);

    await user.click(screen.getByRole('button', { name: 'put(key, val)' }));
    await user.click(screen.getByRole('button', { name: '故障注入：无界缓存膨胀' }));
    await user.click(screen.getByRole('button', { name: '突发写入 5 个键' }));
    expect(screen.getByText(/OOM 风险/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '记录模拟快照到 Obsidian 笔记' }));
    expect(onSnapshot).toHaveBeenCalledWith(expect.stringContaining('dsa-visualizer'));
  });

  it('opens lesson simulators in the normal preset even when a failureMode is registered', async () => {
    render(
      <SimulatorHost
        simulatorId="query-plan"
        presetId="plan-index-seek"
        failureMode="plan-seq-scan"
      />,
    );

    expect(await screen.findByText(/SCAN docs_fts VIRTUAL TABLE/)).toBeInTheDocument();
    expect(screen.queryByText(/SCAN TABLE docs/)).not.toBeInTheDocument();
  });

  it('compares FTS5 BM25 vs leading wildcard scan in QueryPlanSim', async () => {
    const user = userEvent.setup();
    const onSnapshot = vi.fn();
    render(<QueryPlanSim presetId="plan-index-seek" onSnapshotToNote={onSnapshot} />);

    expect(screen.getByText(/SCAN docs_fts VIRTUAL TABLE/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '故障注入：%keyword% 全表扫描' }));
    expect(screen.getByText(/SCAN TABLE docs/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '记录模拟快照到 Obsidian 笔记' }));
    expect(onSnapshot).toHaveBeenCalledWith(expect.stringContaining('query-plan'));
  });

  it('reproduces SQLi bypass and blocks it under parameterized defense in SecuritySandboxSim', async () => {
    const user = userEvent.setup();
    const onSnapshot = vi.fn();
    render(
      <SecuritySandboxSim
        presetId="sec-parameterized"
        initialFailureMode="sec-exploit-demo"
        onSnapshotToNote={onSnapshot}
      />,
    );

    expect(screen.getByText(/漏洞利用成功：整表用户泄露/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '常态防御：参数化 / 归属校验' }));
    expect(screen.getByText(/安全拦截：输入仅作纯文本字面量比对/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '记录模拟快照到 Obsidian 笔记' }));
    expect(onSnapshot).toHaveBeenCalledWith(expect.stringContaining('security-sandbox'));
  });
});
