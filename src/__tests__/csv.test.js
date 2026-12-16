import { describe, it, expect } from 'vitest';
import { parseCsv, gradesFromCsv, toAsciiDigits } from '../csv';

describe('csv', () => {
  it('parses quoted cells, BOM and semicolons', () => {
    const rows = parseCsv('\uFEFFa;b;c\n"x;y";2;"he said ""hi"""\n');
    expect(rows).toEqual([['a', 'b', 'c'], ['x;y', '2', 'he said "hi"']]);
  });
  it('converts Arabic digits', () => { expect(toAsciiDigits('٤٥٫٥')).toBe('45.5'); });
  it('maps english headers', () => {
    const { rows } = gradesFromCsv('email,subject,term,score,max_score\na@x.com,Math,T1,45,50');
    expect(rows[0]).toEqual({ email: 'a@x.com', subject: 'Math', term: 'T1', score: '45', max_score: '50' });
  });
  it('maps arabic headers in any order', () => {
    const { rows } = gradesFromCsv('الدرجة,المادة,البريد,الدرجة العظمى\n٩٠,علوم,b@x.com,١٠٠');
    expect(rows[0]).toMatchObject({ email: 'b@x.com', subject: 'علوم', score: '90', max_score: '100' });
  });
  it('falls back to positional columns without header', () => {
    const { rows } = gradesFromCsv('c@x.com,Art,T2,8,10');
    expect(rows).toHaveLength(1); expect(rows[0].subject).toBe('Art');
  });
  it('caps at 500 rows', () => {
    const body = Array.from({ length: 501 }, (_, i) => `s${i}@x.com,M,T,1,2`).join('\n');
    const r = gradesFromCsv(body); expect(r.rows).toHaveLength(500); expect(r.problems.length).toBe(1);
  });
});
