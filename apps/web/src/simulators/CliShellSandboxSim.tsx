import { useState, type FormEvent } from 'react';
import type { SimulatorProps } from '@fullstack-lab/shared';

interface VirtualFile {
  path: string;
  kind: 'dir' | 'file';
  mode: string;
  owner: string;
  content?: string;
}

interface ShellPresetState {
  mode: 'normal' | 'failure';
  pwd: string;
  pathEnv: string;
  files: VirtualFile[];
  logs: string[];
}

function createInitialState(mode: 'normal' | 'failure'): ShellPresetState {
  const isFailure = mode === 'failure';
  return {
    mode,
    pwd: '/home/dev/app',
    pathEnv: isFailure ? '/bin:/usr/bin' : '/usr/local/bin:/usr/bin:/bin',
    files: [
      { path: '/home/dev/app', kind: 'dir', mode: '755', owner: 'dev' },
      {
        path: '/home/dev/app/.env',
        kind: 'file',
        mode: isFailure ? '644' : '600',
        owner: 'dev',
        content: 'PORT=3000\nDATABASE_URL=postgres://localhost/app\nAPI_SECRET=REDACTED_DEV_ONLY',
      },
      {
        path: '/home/dev/app/deploy.sh',
        kind: 'file',
        mode: isFailure ? '644' : '755',
        owner: 'dev',
        content: '#!/bin/sh\necho "Deploying release v1.4..."',
      },
      {
        path: '/home/dev/.ssh/id_ed25519',
        kind: 'file',
        mode: isFailure ? '777' : '600',
        owner: 'dev',
        content: '-----BEGIN OPENSSH PRIVATE KEY-----(sandbox placeholder)-----',
      },
      {
        path: '/usr/local/bin/node',
        kind: 'file',
        mode: '755',
        owner: 'root',
        content: '# ELF binary v22.12',
      },
    ],
    logs: [
      isFailure
        ? '[故障注入] SSH 私钥权限为 777、.env 对同组/其他用户可读 (644)，且 /usr/local/bin 未在 PATH 中'
        : '[常态就绪] 私钥 600 仅属主可读写，PATH 已包含 /usr/local/bin',
    ],
  };
}

function normalizeVirtualPath(cwd: string, input: string): string {
  const expanded = input.startsWith('~/')
    ? `/home/dev/${input.slice(2)}`
    : input.startsWith('/')
      ? input
      : `${cwd}/${input}`;
  const parts: string[] = [];
  for (const seg of expanded.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') {
      parts.pop();
    } else {
      parts.push(seg);
    }
  }
  return `/${parts.join('/')}`;
}

export default function CliShellSandboxSim({
  presetId,
  initialFailureMode,
  onSnapshotToNote,
}: SimulatorProps) {
  const startMode: 'normal' | 'failure' =
    initialFailureMode || presetId === 'shell-perm-leak' ? 'failure' : 'normal';
  const [state, setState] = useState<ShellPresetState>(() => createInitialState(startMode));
  const [commandInput, setCommandInput] = useState('ssh-check');

  const switchMode = (nextMode: 'normal' | 'failure') => {
    setState(createInitialState(nextMode));
  };

  const executeCommand = (rawCmd: string) => {
    const trimmed = rawCmd.trim();
    if (!trimmed) return;

    setState((prev) => {
      const nextLogs = [...prev.logs, `$ ${trimmed}`];
      const pipeline = trimmed.split('|').map((s) => s.trim());
      const firstPart = pipeline[0] ?? '';
      const grepPart = pipeline[1];

      const tokens = firstPart.split(/\s+/);
      const bin = tokens[0] ?? '';
      const arg1 = tokens[1] ?? '';
      const arg2 = tokens[2] ?? '';

      let nextPwd = prev.pwd;
      let nextPath = prev.pathEnv;
      let nextFiles = prev.files;
      let outputLines: string[] = [];

      if (bin === 'pwd') {
        outputLines = [prev.pwd];
      } else if (bin === 'env') {
        outputLines = [`HOME=/home/dev`, `USER=dev`, `PWD=${prev.pwd}`, `PATH=${prev.pathEnv}`];
      } else if (bin === 'ls') {
        const showLong = arg1 === '-la' || arg1 === '-l';
        const targetDir = showLong
          ? arg2
            ? normalizeVirtualPath(prev.pwd, arg2)
            : prev.pwd
          : prev.pwd;
        const matched = prev.files.filter(
          (f) =>
            f.path === targetDir ||
            f.path.startsWith(`${targetDir}/`) ||
            f.path.startsWith('/home/dev/.ssh'),
        );
        outputLines = matched.map((f) =>
          showLong ? `${f.kind === 'dir' ? 'd' : '-'}${f.mode}  ${f.owner}  ${f.path}` : f.path,
        );
      } else if (bin === 'cd') {
        if (!arg1 || arg1 === '~') {
          nextPwd = '/home/dev/app';
        } else {
          const candidate = normalizeVirtualPath(prev.pwd, arg1);
          const dir = prev.files.find((f) => f.path === candidate && f.kind === 'dir');
          if (dir) {
            nextPwd = dir.path;
          } else {
            outputLines = [`cd: ${arg1}: No such directory in sandbox`];
          }
        }
      } else if (bin === 'which') {
        if (!arg1) {
          outputLines = ['usage: which <command>'];
        } else {
          const dirs = prev.pathEnv.split(':');
          const foundDir = dirs.find((dir) =>
            prev.files.some((f) => f.path === `${dir}/${arg1}` && Number(f.mode[0] ?? '0') >= 7),
          );
          outputLines = foundDir
            ? [`${foundDir}/${arg1}`]
            : [`${arg1} not found in PATH (${prev.pathEnv})`];
        }
      } else if (bin === 'export' && arg1.startsWith('PATH=')) {
        const rhs = arg1.slice('PATH='.length).replace(/\$PATH/g, prev.pathEnv);
        nextPath = rhs;
        outputLines = [`PATH updated -> ${nextPath}`];
      } else if (bin === 'cat') {
        const resolved = normalizeVirtualPath(prev.pwd, arg1);
        const file = prev.files.find((f) => f.path === resolved && f.kind === 'file');
        if (!file) {
          outputLines = [`cat: ${arg1}: No such file`];
        } else {
          outputLines = (file.content ?? '').split('\n');
        }
      } else if (bin === 'chmod') {
        if (!/^[0-7]{3}$/.test(arg1) || !arg2) {
          outputLines = ['usage: chmod <3-digit-octal> <file>  (e.g. chmod 600 ~/.ssh/id_ed25519)'];
        } else {
          const target = normalizeVirtualPath(prev.pwd, arg2);
          const exists = prev.files.some((f) => f.path === target);
          if (!exists) {
            outputLines = [`chmod: ${arg2}: No such file`];
          } else {
            nextFiles = prev.files.map((f) => (f.path === target ? { ...f, mode: arg1 } : f));
            outputLines = [`Updated ${target} permissions to ${arg1}`];
          }
        }
      } else if (bin === 'ssh-check') {
        const keyFile = prev.files.find((f) => f.path === '/home/dev/.ssh/id_ed25519');
        const modeVal = keyFile?.mode ?? '000';
        const groupOrOther = Number(modeVal[1] ?? '0') + Number(modeVal[2] ?? '0');
        if (groupOrOther > 0) {
          outputLines = [
            `@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@`,
            `@         WARNING: UNPROTECTED PRIVATE KEY FILE!          @`,
            `Permissions ${modeVal} for '~/.ssh/id_ed25519' are too open!`,
            `FIX: run \`chmod 600 ~/.ssh/id_ed25519\``,
          ];
        } else {
          outputLines = ['SSH private key mode 600 OK — authentication handshake permitted.'];
        }
      } else if (bin === './deploy.sh') {
        const script = prev.files.find((f) => f.path === '/home/dev/app/deploy.sh');
        const ownerDigit = Number(script?.mode[0] ?? '0');
        const nodeAvailable = prev.pathEnv.split(':').includes('/usr/local/bin');
        if (ownerDigit % 2 === 0) {
          outputLines = [
            'sh: ./deploy.sh: Permission denied (missing +x execute bit; run `chmod 755 deploy.sh`)',
          ];
        } else if (!nodeAvailable) {
          outputLines = [
            'deploy.sh: line 2: node: command not found (run `export PATH=$PATH:/usr/local/bin`)',
          ];
        } else {
          outputLines = ['Deploying release v1.4... node found in PATH -> OK'];
        }
      } else {
        outputLines = [
          `Unsupported command '${bin}'. Try: ls -la, pwd, env, which node, ssh-check, chmod 600 ~/.ssh/id_ed25519, export PATH=$PATH:/usr/local/bin, ./deploy.sh`,
        ];
      }

      if (grepPart?.startsWith('grep ')) {
        const keyword = grepPart.slice('grep '.length).trim();
        outputLines = outputLines.filter((line) => line.includes(keyword));
      }

      return {
        ...prev,
        pwd: nextPwd,
        pathEnv: nextPath,
        files: nextFiles,
        logs: [...nextLogs, ...outputLines].slice(-18),
      };
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    executeCommand(commandInput);
  };

  const sshKey = state.files.find((f) => f.path === '/home/dev/.ssh/id_ed25519');
  const envFile = state.files.find((f) => f.path === '/home/dev/app/.env');
  const keySafe = sshKey?.mode === '600';

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-elevated p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-xs text-accent">SIMULATOR · cli-shell-sandbox</span>
          <h4 className="text-sm font-bold text-ink">虚拟 Shell 与文件权限沙箱</h4>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => switchMode('normal')}
            aria-pressed={state.mode === 'normal'}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              state.mode === 'normal'
                ? 'border-success bg-success-soft font-semibold text-success'
                : 'border-line bg-surface text-muted'
            }`}
          >
            常态环境
          </button>
          <button
            type="button"
            onClick={() => switchMode('failure')}
            aria-pressed={state.mode === 'failure'}
            className={`rounded-lg border px-2.5 py-1 text-xs ${
              state.mode === 'failure'
                ? 'border-danger bg-danger-soft font-semibold text-danger'
                : 'border-line bg-surface text-muted'
            }`}
          >
            故障注入：权限过宽 + PATH 缺失
          </button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-lg border border-line bg-canvas p-3">
          <div className="mb-2 flex items-center justify-between text-xs text-muted">
            <span>虚拟文件系统（当前 pwd: {state.pwd}）</span>
            <span className={keySafe ? 'text-success' : 'text-danger'}>
              {keySafe ? '私钥权限安全' : '存在权限/PATH隐患'}
            </span>
          </div>
          <div className="space-y-1.5 font-mono text-xs">
            {state.files.map((f) => {
              const risky =
                (f.path.includes('id_ed25519') || f.path.endsWith('.env')) && f.mode !== '600';
              return (
                <div
                  key={f.path}
                  className="flex items-center justify-between rounded bg-surface px-2 py-1"
                >
                  <span className="truncate text-ink">{f.path}</span>
                  <span className={risky ? 'font-semibold text-danger' : 'text-success'}>
                    {f.kind === 'dir' ? 'd' : '-'}
                    {f.mode}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="mt-2 truncate font-mono text-xs text-muted">PATH={state.pathEnv}</div>
        </div>

        <div className="flex flex-col rounded-lg border border-line bg-canvas p-3">
          <div
            aria-live="polite"
            className="h-44 overflow-y-auto whitespace-pre-wrap font-mono text-xs text-ink"
          >
            {state.logs.join('\n')}
          </div>
          <form onSubmit={handleSubmit} className="mt-2 flex gap-2">
            <label htmlFor="cli-sim-cmd" className="sr-only">
              输入虚拟 Shell 命令
            </label>
            <input
              id="cli-sim-cmd"
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              placeholder="输入命令，例如 ssh-check"
              className="flex-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 font-mono text-xs text-ink"
            />
            <button
              type="submit"
              className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-canvas hover:bg-accent-hover"
            >
              执行
            </button>
          </form>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {[
          'ssh-check',
          'which node',
          './deploy.sh',
          'chmod 600 ~/.ssh/id_ed25519',
          'chmod 600 .env',
          'chmod 755 deploy.sh',
          'export PATH=$PATH:/usr/local/bin',
          'cat .env | grep PORT',
        ].map((cmd) => (
          <button
            key={cmd}
            type="button"
            onClick={() => {
              setCommandInput(cmd);
              executeCommand(cmd);
            }}
            className="rounded border border-line bg-surface px-2 py-1 font-mono text-xs text-muted hover:border-accent hover:text-ink"
          >
            {cmd}
          </button>
        ))}
      </div>

      {onSnapshotToNote && (
        <button
          type="button"
          onClick={() =>
            onSnapshotToNote(
              [
                '- 模拟器：`cli-shell-sandbox`',
                `- 模式：${state.mode}，SSH 私钥权限：\`${sshKey?.mode ?? 'unknown'}\`，\`.env\` 权限：\`${envFile?.mode ?? 'unknown'}\``,
                `- 当前 \`PATH\`：\`${state.pathEnv}\``,
                `- 最近输出：\`${state.logs.slice(-2).join(' | ')}\``,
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
