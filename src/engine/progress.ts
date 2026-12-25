/** Which of the five checks each hand has finished today, and what to do next. */
import type { HandSide, MotorRunRecord, PainLogRecord, TestType } from './storage';

export type CheckId = 'checkin' | TestType;
export type Progress = Record<HandSide, CheckId[]>;

/** In finger order: thumb, index, middle, ring, little. */
export const CHECKS: { id: CheckId; name: string; about: string; time: string }[] = [
  { id: 'checkin', name: 'Check-in', about: 'Mark where it hurts and answer a few quick questions about the past week.', time: 'About 1 minute' },
  { id: 'fitts', name: 'Control', about: 'Hit each dot as it appears. Three short runs show your speed and accuracy.', time: 'About 1 minute' },
  { id: 'mirror', name: 'Range of motion', about: 'Copy nine hand poses on camera. Skip any that hurt. Video never leaves this device.', time: 'About 3 minutes' },
  { id: 'tap', name: 'Endurance', about: 'Tap one big circle and see whether you slow down. Three short runs.', time: 'About 1 minute' },
  { id: 'hold', name: 'Steadiness', about: 'Follow a small, slowly drifting circle. Three short runs.', time: 'About 1 minute' },
];

/** Runs in one set before a check counts as done. */
export const RUNS_PER_SET = 3;

export function startOfDay(now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

export function progressFor(runs: MotorRunRecord[], logs: PainLogRecord[], since: number): Progress {
  const finished = (hand: HandSide, id: CheckId) => {
    if (id === 'checkin') return logs.some((l) => l.hand === hand && l.createdAt >= since);
    const sets = new Map<string, number>();
    for (const r of runs) {
      if (r.hand === hand && r.testType === id && r.createdAt >= since) sets.set(r.sessionId, (sets.get(r.sessionId) ?? 0) + 1);
    }
    return Math.max(0, ...sets.values()) >= (id === 'mirror' ? 1 : RUNS_PER_SET);
  };
  const of = (hand: HandSide) => CHECKS.map((c) => c.id).filter((id) => finished(hand, id));
  return { left: of('left'), right: of('right') };
}

const other = (h: HandSide): HandSide => (h === 'left' ? 'right' : 'left');

/** First unfinished check, staying on the current hand while it still has some. */
export function nextCheck(p: Progress, hand: HandSide): { hand: HandSide; id: CheckId } | null {
  for (const h of [hand, other(hand)]) {
    const c = CHECKS.find((x) => !p[h].includes(x.id));
    if (c) return { hand: h, id: c.id };
  }
  return null;
}

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five'];

export function headline(p: Progress, hand: HandSide): string {
  const left = (h: HandSide) => CHECKS.length - p[h].length;
  const o = other(hand);
  if (!left(hand) && !left(o)) return 'Both hands are done for today.';
  if (left(hand) === CHECKS.length && left(o) === CHECKS.length) return 'Five short checks for each hand.';
  const [todo, done] = left(hand) ? [hand, o] : [o, hand];
  const n = left(todo);
  const rest = `${WORDS[n]} ${n === 1 ? 'check' : 'checks'} left on your ${todo}`;
  return left(done) ? `${rest} hand.` : `${done === 'left' ? 'Left' : 'Right'} hand done. ${rest}.`;
}
