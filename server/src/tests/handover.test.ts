import { describe, it, expect } from 'vitest';
import {
  classifyHandoverSlaStatus,
  formatWaitMinutes,
} from '../services/handover.service.js';

describe('HandoverService - SLA Classification & Wait Helpers', () => {
  it('classifies handover durations accurately across On Time, At Risk, and Breached', () => {
    expect(classifyHandoverSlaStatus(30, false)).toBe('On Time');
    expect(classifyHandoverSlaStatus(45, false)).toBe('On Time');
    expect(classifyHandoverSlaStatus(46, false)).toBe('At Risk');
    expect(classifyHandoverSlaStatus(89, false)).toBe('At Risk');
    expect(classifyHandoverSlaStatus(91, false)).toBe('Breached');
    expect(classifyHandoverSlaStatus(70, true)).toBe('Breached');
  });

  it('converts wait seconds to rounded minutes cleanly', () => {
    expect(formatWaitMinutes(0)).toBe(0);
    expect(formatWaitMinutes(-10)).toBe(0);
    expect(formatWaitMinutes(45)).toBe(0.75);
    expect(formatWaitMinutes(150)).toBe(2.5);
    expect(formatWaitMinutes(95)).toBe(1.58);
  });
});
