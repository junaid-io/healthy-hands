import { describe, it, expect } from 'vitest';
import { buildReport, fmtBirthDate, plainSummary, symptomLines } from './reportData';
import { notableAnswers } from './checkinSurvey';
import type { MotorRunRecord, PainLogRecord } from './storage';

const run = (p: Partial<MotorRunRecord>): MotorRunRecord => ({
  createdAt: 1, sessionId: 's', hand: 'right', device: 'mouse', testType: 'fitts', score: 80, painLevel: 0, rawMetrics: {}, ...p,
});
const log = (p: Partial<PainLogRecord>): PainLogRecord => ({
  createdAt: Date.now(), hand: 'right', painLevel: 3, regions: [], symptoms: [], triggers: [], ...p,
});

describe('Brief survey', () => {
  it('lists moderate-or-worse answers, most severe first', () => {
    expect(notableAnswers({ numb: 3, grip: 2, night: 3, jar: 1 })).toEqual([
      'Severe: numbness, woken at night (most nights)',
      'Moderate: gripping small objects',
    ]);
    expect(notableAnswers({ jar: 1 })).toEqual([]);
  });
});

describe('Report model', () => {
  it('marks sections unavailable when nothing is recorded', () => {
    const m = buildReport([], []);
    expect(m.has).toEqual({ tests: false, rom: false, symptoms: false, painMap: false });
    expect(m.findings).toEqual([]);
  });

  it('flags a side-to-side difference and caps findings at three', () => {
    const runs = [
      run({ hand: 'right', score: 90, sessionId: 'a' }),
      run({ hand: 'left', score: 60, sessionId: 'b' }),
      run({ testType: 'tap', hand: 'right', score: 90, sessionId: 'c' }),
      run({ testType: 'tap', hand: 'left', score: 50, sessionId: 'd' }),
      run({ testType: 'hold', hand: 'right', score: 90, sessionId: 'e' }),
      run({ testType: 'hold', hand: 'left', score: 40, sessionId: 'f' }),
      run({ testType: 'mirror', hand: 'right', score: 70, sessionId: 'g', rawMetrics: { poses: [{ id: 'fist', name: 'Full fist', status: 'painful', best: 0, measure: null, unit: '' }] } }),
    ];
    const m = buildReport(runs, []);
    expect(m.findings).toHaveLength(3);
    expect(m.findings[0]).toBe('Control: left hand 33% lower than the other.');
    expect(m.extraFindings).toBe(1);
    expect(m.romHands).toEqual(['right']);
    expect(m.rom.right!.poses.find((p) => p?.id === 'fist')!.status).toBe('painful');
    expect(m.findings.join(' ')).not.toContain('Full fist');
  });

  it('writes plain symptom lines including survey answers', () => {
    const m = buildReport([], [log({ regions: ['wrist'], symptoms: ['Tingling'], triggers: ['Typing'], survey: { numb: 3 } })]);
    const lines = symptomLines(m.symptoms, 2);
    expect(lines[0]).toBe('Discomfort: average 3.0/10, highest 3/10 over 1 check-in; 2/10 today.');
    expect(lines).toContain('Location: wrist.');
    expect(lines.some((l) => l.includes('Severe: numbness'))).toBe(true);
    expect(m.has.painMap).toBe(true);
  });

  it('notes tests done with one hand only', () => {
    const m = buildReport([run({ hand: 'right' }), run({ testType: 'hold', hand: 'left', sessionId: 'h' })], []);
    expect(m.untested.map((u) => [u.hand, u.tests.map((t) => t.id)])).toEqual([
      ['right', ['hold']],
      ['left', ['fitts']],
    ]);
  });

  it('formats a picked birth date and ignores anything else', () => {
    expect(fmtBirthDate('1985-03-14')).toContain('1985');
    expect(fmtBirthDate('')).toBe('');
    expect(fmtBirthDate('14 Mar')).toBe('');
  });
});

describe('Plain summary', () => {
  const pair = (right: number, left: number) => [run({ hand: 'right', score: right, sessionId: 'a' }), run({ hand: 'left', score: left, sessionId: 'b' })];

  it('leads with the biggest gap between hands', () => {
    const runs = [...pair(80, 60), run({ testType: 'tap', hand: 'right', score: 40, sessionId: 'c' }), run({ testType: 'tap', hand: 'left', score: 80, sessionId: 'd' })];
    const s = plainSummary(buildReport(runs, []));
    expect(s.title).toBe('Your right hand is behind on Endurance');
    expect(s.lines).toEqual(['On Endurance, your right hand scored 50% lower than your left.', 'On Control, your left hand scored 25% lower than your right.']);
  });
  it('avoids statistics and merges a drop with the gap it explains', () => {
    const left = [66, 64, 65, 40].map((score, i) => run({ hand: 'left', score, sessionId: `l${i}`, createdAt: i + 1 }));
    const s = plainSummary(buildReport([run({ hand: 'right', score: 80, sessionId: 'r' }), ...left], []));
    expect(s.lines).toEqual(['On Control, your left hand scored 50% lower than your right, and lower than its own usual.']);
  });
  it('has something useful to say with little or no data', () => {
    expect(plainSummary(buildReport([], [])).title).toBe('Your report starts with a test');
    expect(plainSummary(buildReport([run({})], [])).title).toBe('One hand tested so far');
    expect(plainSummary(buildReport(pair(80, 78), [])).title).toBe('Your hands are scoring about the same');
    expect(plainSummary(buildReport([], [log({ survey: { night: 3 } })])).title).toBe('Your symptoms are waking you');
  });
});
