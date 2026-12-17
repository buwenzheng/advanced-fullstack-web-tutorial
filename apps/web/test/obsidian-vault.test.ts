import { afterEach, describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { strToU8, zipSync } from 'fflate';
import { closeLabDb, DB_NAME, saveNoteMarkdown } from '../src/storage/db';
import {
  buildAllVaultFileMap,
  buildSingleLessonMarkdown,
  writeFilesToVaultDirectory,
  type VaultDirectoryHandle,
} from '../src/storage/obsidian-vault';

function createMockDirectoryHandle(): {
  handle: VaultDirectoryHandle;
  writtenFiles: Map<string, string>;
} {
  const writtenFiles = new Map<string, string>();

  function makeDir(prefix: string): VaultDirectoryHandle {
    return {
      name: 'MyObsidianVault',
      async getDirectoryHandle(name) {
        return makeDir(prefix ? `${prefix}/${name}` : name);
      },
      async getFileHandle(name) {
        const fullPath = prefix ? `${prefix}/${name}` : name;
        return {
          async createWritable() {
            return {
              async write(data) {
                writtenFiles.set(
                  fullPath,
                  typeof data === 'string' ? data : new TextDecoder().decode(data),
                );
              },
              async close() {},
            };
          },
        };
      },
    };
  }

  return { handle: makeDir(''), writtenFiles };
}

describe('obsidian vault exporter', () => {
  afterEach(async () => {
    await closeLabDb();
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase(DB_NAME);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });
  });

  it('builds single lesson Obsidian note with saved markdown and packs valid zip/directory', async () => {
    await saveNoteMarkdown('lesson', 'sql-injection-parameterized', '千万别字符串拼接 SQL');

    const single = await buildSingleLessonMarkdown('sql-injection-parameterized');
    expect(single.filename).toBe('064-sql-injection-parameterized.md');
    expect(single.markdown).toContain('千万别字符串拼接 SQL');
    expect(single.markdown).toContain('[[00-MOC-课程总览]]');

    const fileMap = await buildAllVaultFileMap();
    expect(Object.keys(fileMap)).toHaveLength(118); // 1 MOC + 108 lessons + 8 ADR milestones + 1 review note

    // Verify ZIP roundtrip with fflate
    const zipEntries: Record<string, Uint8Array> = {};
    for (const [k, v] of Object.entries(fileMap)) {
      zipEntries[k] = strToU8(v);
    }
    const archiveBytes = zipSync(zipEntries);
    const unzipped = unzipSync(archiveBytes);
    expect(strFromU8(unzipped['08-appsec-defense/064-sql-injection-parameterized.md']!)).toContain(
      '千万别字符串拼接 SQL',
    );

    // Verify Directory Handle writer
    const { handle, writtenFiles } = createMockDirectoryHandle();
    const count = await writeFilesToVaultDirectory(handle, fileMap);
    expect(count).toBe(118);
    expect(writtenFiles.get('08-appsec-defense/064-sql-injection-parameterized.md')).toContain(
      '千万别字符串拼接 SQL',
    );
  });
});
