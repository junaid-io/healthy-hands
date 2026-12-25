import { describe, expect, it } from 'vitest';
import { headline, nextCheck, progressFor, startOfDay, type Progress } from './progress';
import type { HandSide, MotorRunRecord, PainLogRecord, TestType } from './storage';

const since = startOfDay(new Date(2026, 11, 25, 15));
const run = (testType: TestType, sessionId: string, hand: HandSide = 'left', createdAt = since + 1000): MotorRunRecord => ({
  createdAt, sessionId, hand, device: 'mouse', testType, score: 70, painLevel: 0, rawMetrics: {},
});
const log = (hand: HandSide, createdAt = since + 1000): PainLogRecord => ({ createdAt, hand, painLevel: 0, regions: [], symptoms: [], triggers: [] });
const all: Progress['left'] = ['checkin', 'fitts', 'mirror', 'tap', 'hold'];

describe('progressFor', () => {
  it('needs three runs from one set, but a single camera session', () => {
    expect(progressFor([run('fitts', 'a'), run('fitts', 'a')], [], since).left).toEqual([]);
    expect(progressFor([run('fitts', 'a'), run('fitts', 'a'), run('fitts', 'b')], [], since).left).toEqual([]);
    expect(progressFor([run('fitts', 'a'), run('fitts', 'a'), run('fitts', 'a'), run('mirror', 'm')], [], since).left).toEqual(['fitts', 'mirror']);
  });
  it('keeps hands separate and ignores earlier days', () => {
    const p = progressFor([run('mirror', 'm', 'right'), run('mirror', 'o', 'left', since - 1)], [log('left'), log('right', since - 1)], since);
    expect(p).toEqual({ left: ['checkin'], right: ['mirror'] });
  });
});

describe('nextCheck', () => {
  it('stays on the current hand, then moves to the other, then stops', () => {
    expect(nextCheck({ left: ['checkin'], right: [] }, 'left')).toEqual({ hand: 'left', id: 'fitts' });
    expect(nextCheck({ left: all, right: ['checkin'] }, 'left')).toEqual({ hand: 'right', id: 'fitts' });
    expect(nextCheck({ left: all, right: all }, 'left')).toBeNull();
  });
});

describe('headline', () => {
  it('covers each stage of the day', () => {
    expect(headline({ left: [], right: [] }, 'left')).toBe('Five short checks for each hand.');
    expect(headline({ left: ['checkin', 'fitts'], right: all }, 'left')).toBe('Right hand done. Three checks left on your left.');
    expect(headline({ left: ['checkin', 'fitts', 'tap', 'hold'], right: [] }, 'left')).toBe('One check left on your left hand.');
    expect(headline({ left: all, right: all }, 'right')).toBe('Both hands are done for today.');
  });
});
