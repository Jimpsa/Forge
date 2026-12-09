// How amounts are shown: drinks in ml / l, food in g, and with the "cups" setting, US cups where that is how
// people measure (drinks, oats, rice, yogurt…). Amounts are always stored in grams; 1 ml of a drink ≈ 1 g.
import { getState } from './storage';
import { fmt } from './util';
import { tr } from '../i18n';

const LIQUID = /\b(milk|drink|juice|cola|soda|water|coffee|tea|latte|beer|lager|wine|spirits|kefir|filmjölk|smoothie|cream|maito|mehu|juoma|piimä|kahvi|tee\b|olut|viini|kerma|mjölk|dryck|saft|kaffe|grädde)/i;
const NOT_LIQUID = /(watermelon|vesimeloni|chocolate|powder|cheese|ice cream|cream cheese|crème fraîche|sour cream|creamer|rahka|jäätelö|suklaa)/i;
/** Drinks and other liquids measured by volume. */
export const isLiquid = (name: string) => LIQUID.test(name) && !NOT_LIQUID.test(name);

/** Grams in one US cup (240 ml) for foods usually measured in cups. Liquids: 240. */
const CUP: [RegExp, number][] = [
  [/oats|kaura|havre|muesli/i, 80], [/granola/i, 110], [/cornflakes/i, 30],
  [/rice, dry|riisi, kuiva/i, 185], [/rice|riisi|ris\b/i, 160], [/quinoa|couscous|bulgur|kvinoa|kuskus/i, 170],
  [/pasta|macaroni/i, 140], [/lentil|chickpea|bean|linssi|kikherne|papu|edamame/i, 180], [/peas|herne/i, 160], [/corn|maissi/i, 165],
  [/yog|skyr|quark|kvarg|rahka|cottage|raejuusto|filmjölk/i, 240], [/mashed|muusi/i, 210],
  [/blueberr|mustikka|lingonberr|puolukka|cherries|grapes/i, 150], [/strawberr|mansikka|raspberr|vadelma/i, 140],
  [/almond|manteli|cashew|peanuts|hazelnut/i, 140], [/walnut|saksanpähkinä/i, 120], [/seeds|siemen/i, 140],
  [/spinach|pinaatti|salad greens|lettuce|rocket|kale|lehtikaali/i, 30], [/broccoli|parsakaali|cauliflower|kukkakaali/i, 90],
  [/sugar|sokeri/i, 200], [/flour|jauho/i, 125], [/honey|hunaja|syrup|siirappi/i, 340],
];
export function cupGrams(name: string): number | undefined {
  if (isLiquid(name)) return 240;
  return CUP.find(([re]) => re.test(name))?.[1];
}

export type Units = 'metric' | 'cups';
export const unitsSetting = (): Units => (getState().settings?.units === 'cups' ? 'cups' : 'metric');

const FRACTIONS: Record<number, string> = { 0.25: '¼', 0.5: '½', 0.75: '¾' };
/** 1.5 → "1½", 0.25 → "¼". Rounded to the nearest quarter. */
export function quarters(x: number): string {
  const q = Math.round(x * 4) / 4;
  const whole = Math.floor(q), frac = +(q - whole).toFixed(2);
  if (!frac) return String(whole);
  return `${whole || ''}${FRACTIONS[frac]}`;
}

/** An amount as people would say it: "250 ml", "1,5 l", "120 g", or with the cups setting "1½ cups". */
export function amountText(name: string, grams: number, units: Units = unitsSetting()): string {
  const g = Math.max(0, grams);
  if (units === 'cups') {
    const per = cupGrams(name);
    if (per && g / per >= 0.2) {
      const c = g / per;
      return Math.round(c * 4) / 4 <= 1 ? tr('{v0} cup', { v0: quarters(c) }) : tr('{v0} cups', { v0: quarters(c) });
    }
  }
  if (isLiquid(name)) return g >= 1000 ? `${fmt(g / 1000, 1)} l` : `${fmt(Math.round(g))} ml`;
  return g >= 1000 ? tr('{v0} kg', { v0: fmt(g / 1000, 1) }) : `${fmt(Math.round(g))} g`;
}

/** The unit word for typing an amount of this food: "ml" for drinks, else "g". */
export const unitOf = (name: string) => (isLiquid(name) ? 'ml' : 'g');
