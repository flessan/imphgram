import { describe, it, expect } from 'vitest';
import {
  formatBytes, relativeTime, compactNumber, initialsOf, groupNotificationsByDay, readingMinutes, truncate,
} from '../web/src/utils/format.js';

describe('formatBytes', () => {
  it('formats byte sizes for storage UI', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5 MB');
    expect(formatBytes(1536)).toBe('1.5 KB');
  });

  it('handles invalid input without throwing', () => {
    expect(formatBytes(undefined)).toBe('0 B');
    expect(formatBytes('abc')).toBe('0 B');
  });
});

describe('relativeTime', () => {
  const now = new Date('2026-11-05T10:00:00Z');

  it('uses short Indonesian suffixes', () => {
    expect(relativeTime(new Date(now - 1000), now)).toBe('Baru saja');
    expect(relativeTime(new Date(now - 5 * 60 * 1000), now)).toBe('5m');
    expect(relativeTime(new Date(now - 3 * 3600 * 1000), now)).toBe('3j');
    expect(relativeTime(new Date(now - 26 * 3600 * 1000), now)).toBe('Kemarin');
    expect(relativeTime(new Date(now - 3 * 86400 * 1000), now)).toBe('3h');
  });

  it('returns an empty string for missing data', () => {
    expect(relativeTime(null, now)).toBe('');
    expect(relativeTime('not-a-date', now)).toBe('');
  });
});

describe('compactNumber', () => {
  it('abbreviates thousands and millions', () => {
    expect(compactNumber(42)).toBe('42');
    expect(compactNumber(1200)).toBe('1.2rb');
    expect(compactNumber(15000)).toBe('15rb');
    expect(compactNumber(2400000)).toBe('2.4jt');
  });
});

describe('initialsOf', () => {
  it('derives readable initials', () => {
    expect(initialsOf('Ana')).toBe('AN');
    expect(initialsOf('Ana Budi')).toBe('AB');
    expect(initialsOf('')).toBe('?');
  });
});

describe('groupNotificationsByDay', () => {
  it('buckets notifications and labels recent days', () => {
    const now = new Date('2026-11-05T10:00:00');
    const groups = groupNotificationsByDay([
      { id: '1', createdAt: new Date('2026-11-05T08:00:00') },
      { id: '2', createdAt: new Date('2026-11-04T08:00:00') },
      { id: '3', createdAt: new Date('2026-11-01T08:00:00') },
    ], now);

    expect(groups).toHaveLength(3);
    expect(groups[0].label).toBe('Hari ini');
    expect(groups[1].label).toBe('Kemarin');
    expect(groups[2].items[0].id).toBe('3');
  });
});

describe('readingMinutes and truncate', () => {
  it('only reports reading time for longer posts', () => {
    expect(readingMinutes('kata '.repeat(10))).toBeNull();
    expect(readingMinutes('kata '.repeat(400))).toBe(2);
  });

  it('truncates long text with an ellipsis', () => {
    expect(truncate('abcdef', 4)).toBe('abc…');
    expect(truncate('abc', 10)).toBe('abc');
  });
});
