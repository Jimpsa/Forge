// Sanity checks for store-product portions. Open Food Facts serving sizes are crowd-sourced: often a
// manufacturer's "serving" of 2 pieces (Imatran riisipiirakka: 140 g = 2 pies), sometimes the whole pack,
// sometimes just "100 g". Here we work out a real per-piece weight and label the rest honestly.
import type { Serving } from '../types';

/** Typical weight of one piece for foods people count, matched on the product name (fi / sv / en). */
export const TYPICAL_PIECE: [RegExp, number][] = [
  [/riisipiira|karjalanpiira|perunapiira|ohrapiira|karelsk pirog|karelian pie|rice pie/i, 70],
  [/lihapiira|kasvispiira|pasteija|köttpirog/i, 130],
  [/korvapuusti|kanelbull|kaneli?pulla|voisilmä|cinnamon (bun|roll)/i, 80],
  [/munkki|munkit|donitsi|donut|doughnut|\bmunk\b/i, 75],
  [/croissant|voisarvi/i, 60],
  [/muffin/i, 80],
  [/sämpylä|fralla|rundstycke|bread roll|hampurilaissämpylä|hot ?dog ?sämpylä|briossisämpylä/i, 65],
  [/\bpita/i, 70],
  [/bagel/i, 90],
  [/tortilla(?!sips|chips)|\bwrap\b/i, 60],
  [/näkkileip|knäckebröd|crispbread|hapankorppu|ruiskorppu/i, 12],
  [/riisikakku|maissikakku|rice cake|riskaka/i, 8],
  [/\bnakki|nakit\b|nakkeja|wiener|frankfurter|varmkorv|prinssinakki/i, 30],
  [/grillimakkara|grillkorv|bratwurst/i, 90],
  [/kananmun|\bmunat?\b|\begg\b|\bägg\b/i, 55],
  [/proteiinipatuk|proteinbar|protein bar|patukka|\bbar\b/i, 55],
  [/keksi|keksit|cookie|kakor\b/i, 12],
];

export function typicalPiece(name: string): number | undefined {
  for (const [re, g] of TYPICAL_PIECE) if (re.test(name)) return g;
  return undefined;
}

/** Pieces in the pack and grams per piece from the pack text, e.g. "6 kpl", "280g / 10 kpl.", "6 x 70 g", "4 st, 240 g". */
export function packPieces(quantity: unknown, productQuantity: unknown): { count: number; piece?: number } | undefined {
  const q = typeof quantity === 'string' ? quantity.toLowerCase().replace(',', '.') : '';
  const times = q.match(/(\d+)\s*[x×*]\s*(\d+(?:\.\d+)?)\s*(g|ml)\b/);
  if (times) return { count: +times[1], piece: +times[2] };
  const cnt = q.match(/(\d+)\s*(kpl|pcs|pc|st|stk|kappale\w*|pieces?|kpl\.)\b/);
  if (!cnt) return undefined;
  const count = +cnt[1];
  const gramsInText = q.match(/(\d+(?:\.\d+)?)\s*(kg|g)\b/);
  const total = gramsInText ? +gramsInText[1] * (gramsInText[2] === 'kg' ? 1000 : 1) : Number(productQuantity) > 0 ? Number(productQuantity) : undefined;
  return { count, piece: total && count > 0 ? total / count : undefined };
}

/**
 * Clean the portions of a store product. Returns a per-piece weight (when the food is counted in pieces) and
 * the servings to offer. The database serving is kept, but only labelled as a single portion when it is believable.
 */
export function checkServings(name: string, servingGrams: number | undefined, servingLabel: string | undefined, quantity?: unknown, productQuantity?: unknown): { piece?: number; servings: Serving[] } {
  const typical = typicalPiece(name);
  const pack = packPieces(quantity, productQuantity);
  let piece = pack?.piece && pack.piece >= 3 && pack.piece <= 600 ? Math.round(pack.piece) : undefined;
  // A pack-derived piece that disagrees wildly with the typical weight is probably a typo in the database.
  if (piece && typical && (piece > typical * 2.5 || piece < typical / 2.5)) piece = typical;
  if (!piece && typical) piece = typical;
  const servings: Serving[] = [];
  const sq = Number(servingGrams);
  const pkg = Number(productQuantity);
  // A "serving" of exactly 100 g is just the label's reference amount, not a portion.
  if (sq > 0 && !(sq === 100 && /^\s*100\s*g/i.test(servingLabel ?? ''))) {
    // "1 serving" from the database: if it is several pieces, say so ("2 pcs, 140 g") instead of pretending it is one.
    const n = piece ? sq / piece : 1;
    if (piece && n >= 1.5 && Math.abs(n - Math.round(n)) < 0.2) servings.push({ label: `${Math.round(n)} pcs`, grams: sq });
    else if (!piece || (n < 1.5 && Math.abs(sq - piece) > 5)) {
      servings.push({ label: pkg > 0 && Math.abs(sq - pkg) < 1 ? 'whole pack' : servingLabel?.match(/^\s*\d/) ? '1 serving' : servingLabel || '1 serving', grams: sq });
    }
  }
  // Single-serve packs (a yogurt cup, a rahka, a ready meal) can be logged as the whole pack.
  if (!piece && pkg > 0 && pkg <= 450 && !servings.some((x) => Math.abs(x.grams - pkg) < 1)) servings.push({ label: 'whole pack', grams: pkg });
  if (piece) servings.unshift({ label: '1 piece', grams: piece });
  return { piece, servings };
}
