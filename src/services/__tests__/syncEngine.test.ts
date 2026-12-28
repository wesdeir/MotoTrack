import { describe, expect, it } from 'vitest';
import { mergeRecordsLWW } from '../syncEngine';

interface TestRow {
  id: string;
  value: string;
  updatedAt?: Date | string;
  deletedAt?: Date | string;
}

describe('syncEngine LWW merge', () => {
  it('prefers newer updatedAt and honors tombstones on tie', () => {
    const local: TestRow[] = [
      { id: 'a', value: 'old', updatedAt: new Date('2026-06-01T10:00:00Z') },
      { id: 'b', value: 'keep', updatedAt: new Date('2026-06-01T12:00:00Z') },
      { id: 'c', value: 'alive', updatedAt: new Date('2026-06-01T10:00:00Z') },
    ];
    const remote: TestRow[] = [
      { id: 'a', value: 'new', updatedAt: '2026-06-01T11:00:00Z' },
      { id: 'b', value: 'stale', updatedAt: '2026-06-01T10:00:00Z' },
      { id: 'c', value: 'deleted', updatedAt: '2026-06-01T10:00:00Z', deletedAt: '2026-06-01T10:00:00Z' },
      { id: 'd', value: 'fresh', updatedAt: '2026-06-01T13:00:00Z' },
    ];

    const { toUpsertLocal, merged } = mergeRecordsLWW(local, remote);
    expect(toUpsertLocal.map((r) => r.id).sort()).toEqual(['a', 'c', 'd']);
    expect(merged.find((r) => r.id === 'a')?.value).toBe('new');
    expect(merged.find((r) => r.id === 'b')?.value).toBe('keep');
    expect(merged.find((r) => r.id === 'c')?.deletedAt).toBeInstanceOf(Date);
    expect(merged.find((r) => r.id === 'd')?.updatedAt).toBeInstanceOf(Date);
  });
});
