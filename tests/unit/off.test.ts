import { describe, expect, it } from 'vitest';
import { matchScore, searchVariants } from '../../src/lib/off';
import type { Food } from '../../src/types';

describe('product search helpers', () => {
  it('turns a brand word into a brand filter', () => {
    const v = searchVariants('Rainbow jogurtti');
    expect(v[0]).toEqual({ q: 'jogurtti brands:"xx:rainbow"', brand: 'rainbow' });
    expect(v.some((x) => x.q === 'jogurtti')).toBe(true);
  });
  it('tries the singular of Finnish plurals', () => {
    expect(searchVariants('kananmunat').map((x) => x.q)).toContain('kananmuna');
    expect(searchVariants('burrata')).toEqual([]);
  });
  it('scores products by the words they match', () => {
    const f = { name: 'Turkkilainen jogurtti', brand: 'Rainbow' } as Food;
    expect(matchScore(f, 'rainbow jogurtti')).toBe(2);
    expect(matchScore({ name: 'Ab jogurtti', brand: 'Pirkka' } as Food, 'rainbow jogurtti')).toBe(1);
  });
});
