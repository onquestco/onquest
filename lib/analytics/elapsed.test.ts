import { describe, expect, it } from 'vitest';
import { daysSince, hoursSince } from './elapsed';

const NOW = new Date('2026-12-08T12:00:00Z');

describe('daysSince and hoursSince', () => {
  it('count whole units', () => {
    expect(daysSince('2026-12-01T12:00:00Z', NOW)).toBe(7);
    expect(daysSince('2026-12-07T13:00:00Z', NOW)).toBe(0);
    expect(hoursSince('2026-12-08T09:30:00+00:00', NOW)).toBe(2);
  });

  it('never go negative (a clock ahead of ours)', () => {
    expect(daysSince('2026-12-09T12:00:00Z', NOW)).toBe(0);
    expect(hoursSince('2026-12-08T13:00:00Z', NOW)).toBe(0);
  });

  it('leave an unknown time out', () => {
    expect(daysSince(null, NOW)).toBeUndefined();
    expect(daysSince(undefined, NOW)).toBeUndefined();
    expect(hoursSince('not a date', NOW)).toBeUndefined();
  });
});
