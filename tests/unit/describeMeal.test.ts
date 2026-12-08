import { describe, expect, it } from 'vitest';
import { cleanMenuLine, describeMeal, looksLikeMenu, readMenu } from '../../src/lib/describeMeal';
import { totals } from '../../src/lib/mealEstimate';
import type { AppState } from '../../src/types';

const st = { foods: [], entries: [] } as unknown as AppState;
const kcal = (text: string) => Math.round(totals(describeMeal(st, text, 'fi').items).kcal);

describe('describe a meal without AI', () => {
  it('reads a soup with bread and milk', () => {
    const r = describeMeal(st, 'kanakeitto, 2 ruisleipää ja lasi maitoa', 'fi');
    expect(r.unknown).toEqual([]);
    expect(r.items.map((x) => x.name)).toEqual(['Kanakeitto', 'Ruisleipä', 'Maito, rasvaton']);
    expect(r.items[1].grams).toBe(70);
    expect(Math.round(totals(r.items).kcal)).toBe(210 + 161 + 70);
  });
  it('keeps a two-word dish together', () => {
    const r = describeMeal(st, 'karjalanpaisti ja perunamuusi', 'fi');
    expect(r.items.filter((x) => x.name === 'Perunamuusi')).toHaveLength(1);
    expect(r.name).toBe('Karjalanpaisti ja perunamuusi');
  });
  it('builds a plate from a menu-style description', () => {
    const r = describeMeal(st, 'broileria kookoscurrykastikkeessa ja jasmiiniriisiä', 'fi');
    const names = r.items.map((x) => x.name);
    expect(names).toContain('Broileri, kypsä');
    expect(names).toContain('Kookoskastike');
    expect(names).toContain('Riisi, keitetty');
    expect(kcal('broileria kookoscurrykastikkeessa ja jasmiiniriisiä')).toBeGreaterThan(500);
  });
  it('understands amounts and sizes', () => {
    expect(describeMeal(st, '200 g lohikeittoa', 'fi').items[0].grams).toBe(200);
    expect(describeMeal(st, 'pieni lohikeitto', 'fi').items[0].grams).toBe(245);
  });
  it('falls back to the food database', () => {
    const r = describeMeal(st, 'banana', 'en');
    expect(r.items).toHaveLength(1);
    expect(r.items[0].kcal).toBeGreaterThan(50);
  });
  it('reports what it did not understand', () => {
    expect(describeMeal(st, 'kanakeitto, xyzzyq', 'fi').unknown).toEqual(['xyzzyq']);
  });
});

describe('lunch menus', () => {
  const MENU = `Maanantai
Broileria kookoscurrykastikkeessa, jasmiiniriisiä (L, G) 12,50 €
Lohikeittoa ja ruisleipää L, G 11,90 €
Pinaattilettuja ja puolukkasurvosta VE 10,90 €
Jälkiruoka: mustikkakiisseli`;
  it('recognises a pasted menu', () => {
    expect(looksLikeMenu(MENU)).toBe(true);
    expect(looksLikeMenu('kanakeitto ja leipä')).toBe(false);
  });
  it('cleans prices and allergen codes', () => {
    expect(cleanMenuLine('Lohikeittoa ja ruisleipää L, G 11,90 €')).toBe('Lohikeittoa ja ruisleipää');
    expect(cleanMenuLine('Broileria kookoscurrykastikkeessa, jasmiiniriisiä (L, G) 12,50 €')).toBe('Broileria kookoscurrykastikkeessa, jasmiiniriisiä');
  });
  it('estimates each dish line', () => {
    const lines = readMenu(st, MENU, 'fi');
    const byLine = Object.fromEntries(lines.map((l) => [l.line, l.est]));
    expect(byLine['Broileria kookoscurrykastikkeessa, jasmiiniriisiä']?.items.length).toBe(3);
    expect(byLine['Lohikeittoa ja ruisleipää']?.items.map((x) => x.name)).toEqual(['Lohikeitto', 'Ruisleipä']);
    expect(byLine['Pinaattilettuja ja puolukkasurvosta']?.items[0].name).toBe('Pinaattiletut');
    expect(lines.some((l) => l.line.startsWith('Maanantai'))).toBe(false);
  });
});
