import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const DIST_DIR = path.resolve('apps/web/dist');
const ASSETS_DIR = path.join(DIST_DIR, 'assets');

// 分层体积预算：严控首屏入口包（含 React 19 + Router 7 + 108 课轻量索引），
// 确保 Zod schema、Obsidian/fflate、课室正文、CodeMirror、16 模拟器与 WASM 全部懒加载拆包
const ENTRY_JS_MAX_RAW_KB = 450;
const ENTRY_JS_MAX_GZIP_KB = 145;
const ENTRY_CSS_MAX_RAW_KB = 90;
const ENTRY_CSS_MAX_GZIP_KB = 25;

const FORBIDDEN_PRELOAD_PREFIXES = [
  'schema-',
  'obsidian-vault-',
  'ObsidianExportModal-',
  'search-index-',
  'catalog-extras-',
  'lesson-loaders-',
  'placements-',
];

function kb(bytes: number): number {
  return Math.round((bytes / 1024) * 10) / 10;
}

function main(): void {
  if (!fs.existsSync(ASSETS_DIR)) {
    throw new Error(`未找到构建产物目录: ${ASSETS_DIR}，请先执行 pnpm build`);
  }

  const indexHtml = fs.readFileSync(path.join(DIST_DIR, 'index.html'), 'utf-8');
  const assetRefs = new Set<string>();
  for (const m of indexHtml.matchAll(/(?:src|href)="[^"]*\/assets\/([^"]+)"/g)) {
    if (m[1]) assetRefs.add(m[1]);
  }

  for (const ref of assetRefs) {
    if (FORBIDDEN_PRELOAD_PREFIXES.some((prefix) => ref.startsWith(prefix))) {
      throw new Error(`首屏入口不应直接引用或预加载懒加载包: ${ref}`);
    }
  }

  let entryJsRaw = 0;
  let entryJsGzip = 0;
  let entryCssRaw = 0;
  let entryCssGzip = 0;

  const files = fs.readdirSync(ASSETS_DIR).sort();
  for (const file of files) {
    const full = path.join(ASSETS_DIR, file);
    const buf = fs.readFileSync(full);
    const gzipLen = zlib.gzipSync(buf, { level: 9 }).length;

    if (assetRefs.has(file)) {
      if (file.endsWith('.js')) {
        entryJsRaw += buf.length;
        entryJsGzip += gzipLen;
      } else if (file.endsWith('.css')) {
        entryCssRaw += buf.length;
        entryCssGzip += gzipLen;
      }
    }
  }

  console.log(
    `[bundle-budget] 首屏入口 JS: ${kb(entryJsRaw)} KB raw / ${kb(entryJsGzip)} KB gzip (上限 ${ENTRY_JS_MAX_RAW_KB}/${ENTRY_JS_MAX_GZIP_KB} KB)`,
  );
  console.log(
    `[bundle-budget] 首屏入口 CSS: ${kb(entryCssRaw)} KB raw / ${kb(entryCssGzip)} KB gzip (上限 ${ENTRY_CSS_MAX_RAW_KB}/${ENTRY_CSS_MAX_GZIP_KB} KB)`,
  );

  if (kb(entryJsRaw) > ENTRY_JS_MAX_RAW_KB || kb(entryJsGzip) > ENTRY_JS_MAX_GZIP_KB) {
    throw new Error('首屏入口 JS 超出分层体积预算，请检查是否有重型依赖或课程正文被打入主入口！');
  }
  if (kb(entryCssRaw) > ENTRY_CSS_MAX_RAW_KB || kb(entryCssGzip) > ENTRY_CSS_MAX_GZIP_KB) {
    throw new Error('首屏入口 CSS 超出分层体积预算！');
  }
}

main();
