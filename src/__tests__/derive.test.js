import { describe, it, expect } from 'vitest';
import { levelFor, approvedOf, certificatesFrom } from '../derive';

describe('derive', () => {
  it('levels: 100 xp per approval, 500 per level', () => {
    expect(levelFor(0)).toMatchObject({ level: 1, inLevel: 0, pct: 0 });
    expect(levelFor(5)).toMatchObject({ level: 2, inLevel: 0 });
    expect(levelFor(2, 150)).toMatchObject({ xp: 350, level: 1, pct: 70 });
  });
  it('keeps only approved', () => { expect(approvedOf([{ status: 'approved' }, { status: 'rejected' }])).toHaveLength(1); });
  it('uses the verification code as certificate id', () => {
    const [c] = certificatesFrom([{ certCode: 'ABC123', achievement: 'x', student: 'S', category: 'C' }]);
    expect(c.id).toBe('ABC123'); expect(c.verifiable).toBe(true);
  });
});
