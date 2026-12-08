// Typical Finnish lunch restaurant food, for describing a meal without AI.
// PARTS: the building blocks of a lunch plate, nutrition per 100 g (typical values for cooked/served food,
// rounded; restaurant portions vary). DISHES: common lunch dishes as parts with a typical portion in grams.
// Words: lower-case stems matched against what the person writes or what a lunch menu says (fi, sv, en).

export type Macro = [kcal: number, protein: number, carbs: number, fat: number, fiber: number];
export interface Part { name: { fi: string; en: string; sv: string }; per100: Macro; words: string[]; kind: 'protein' | 'carb' | 'sauce' | 'veg' | 'side' | 'drink' | 'whole' }

export const PARTS: Record<string, Part> = {
  chicken: { name: { fi: 'Broileri, kypsä', en: 'Chicken, cooked', sv: 'Kyckling, tillagad' }, per100: [150, 27, 0, 4.5, 0], kind: 'protein', words: ['broiler', 'kana', 'kanaa', 'chicken', 'kyckling'] },
  pork: { name: { fi: 'Porsas, kypsä', en: 'Pork, cooked', sv: 'Fläsk, tillagat' }, per100: [200, 27, 0, 10, 0], kind: 'protein', words: ['porsa', 'possu', 'sika', 'kassler', 'leike', 'pork', 'fläsk', 'gris'] },
  beef: { name: { fi: 'Nauta, kypsä', en: 'Beef, cooked', sv: 'Nötkött, tillagat' }, per100: [200, 28, 0, 9.5, 0], kind: 'protein', words: ['nauta', 'naudan', 'härkä', 'härän', 'paisti', 'pihvi', 'beef', 'steak', 'nötkött', 'oxe'] },
  mince: { name: { fi: 'Jauheliha, kypsä', en: 'Minced beef, cooked', sv: 'Köttfärs, tillagad' }, per100: [230, 24, 0, 15, 0], kind: 'protein', words: ['jauheliha', 'minced', 'mince', 'köttfärs'] },
  meatballs: { name: { fi: 'Lihapullat', en: 'Meatballs', sv: 'Köttbullar' }, per100: [230, 14, 8, 16, 0.5], kind: 'protein', words: ['lihapull', 'pyörykä', 'meatball', 'köttbull'] },
  sausage: { name: { fi: 'Makkara', en: 'Sausage', sv: 'Korv' }, per100: [270, 11, 7, 22, 0.3], kind: 'protein', words: ['makkar', 'nakki', 'nakke', 'sausage', 'korv'] },
  salmon: { name: { fi: 'Lohi, uunissa', en: 'Salmon, baked', sv: 'Lax, ugnsbakad' }, per100: [200, 21, 0, 13, 0], kind: 'protein', words: ['lohi', 'lohta', 'lohe', 'uunilohi', 'savulohi', 'graavilohi', 'paahdettu lohi', 'salmon', 'lax'] },
  fish: { name: { fi: 'Kala, kypsä', en: 'White fish, cooked', sv: 'Vit fisk, tillagad' }, per100: [110, 22, 0, 2, 0], kind: 'protein', words: ['kala', 'kuha', 'seiti', 'siika', 'turska', 'muikku', 'fish', 'fisk', 'torsk', 'gös'] },
  fishBreaded: { name: { fi: 'Leivitetty kala', en: 'Breaded fish', sv: 'Panerad fisk' }, per100: [210, 13, 17, 10, 1], kind: 'protein', words: ['leivitet', 'paneroi', 'kalapuik', 'breaded', 'panerad', 'fish and chips'] },
  tofu: { name: { fi: 'Tofu', en: 'Tofu', sv: 'Tofu' }, per100: [130, 13, 2, 8, 1], kind: 'protein', words: ['tofu'] },
  plant: { name: { fi: 'Kasviproteiini (härkis, nyhtökaura, soija)', en: 'Plant protein (soy, pulled oats)', sv: 'Växtprotein (soja, pulled havre)' }, per100: [170, 20, 8, 6, 5], kind: 'protein', words: ['härkis', 'nyhtö', 'soija', 'quorn', 'seitan', 'soy', 'soja', 'oumph', 'beanit'] },
  falafel: { name: { fi: 'Falafel', en: 'Falafel', sv: 'Falafel' }, per100: [330, 13, 31, 18, 5], kind: 'protein', words: ['falafel'] },
  egg: { name: { fi: 'Kananmuna', en: 'Egg', sv: 'Ägg' }, per100: [140, 12.5, 0.7, 9.5, 0], kind: 'protein', words: ['kananmun', 'muna', 'egg', 'ägg'] },
  rice: { name: { fi: 'Riisi, keitetty', en: 'Rice, cooked', sv: 'Ris, kokt' }, per100: [130, 2.7, 28, 0.3, 0.4], kind: 'carb', words: ['riisi', 'riisiä', 'rice', 'ris'] },
  potato: { name: { fi: 'Peruna, keitetty', en: 'Potatoes, boiled', sv: 'Potatis, kokt' }, per100: [75, 1.9, 16, 0.1, 1.7], kind: 'carb', words: ['perun', 'potato', 'potatis'] },
  mash: { name: { fi: 'Perunamuusi', en: 'Mashed potatoes', sv: 'Potatismos' }, per100: [100, 2, 13, 4.5, 1.2], kind: 'carb', words: ['perunamuus', 'perunasose', 'muusi', 'sose', 'mash', 'potatismos', 'mos'] },
  roastPotato: { name: { fi: 'Uuniperunat', en: 'Roast potatoes', sv: 'Ugnspotatis' }, per100: [130, 2, 19, 5, 2], kind: 'carb', words: ['lohkoperun', 'uuniperun', 'paahdet', 'wedges', 'roast potato', 'klyftpotatis', 'ugnspotatis'] },
  fries: { name: { fi: 'Ranskalaiset', en: 'Fries', sv: 'Pommes frites' }, per100: [280, 3.4, 35, 14, 3], kind: 'carb', words: ['ranskal', 'fries', 'pommes'] },
  pasta: { name: { fi: 'Pasta, keitetty', en: 'Pasta, cooked', sv: 'Pasta, kokt' }, per100: [150, 5.5, 30, 0.9, 1.8], kind: 'carb', words: ['pasta', 'spaget', 'penne', 'makaroni', 'tagliatel', 'spagett', 'macaroni'] },
  noodles: { name: { fi: 'Nuudelit, keitetyt', en: 'Noodles, cooked', sv: 'Nudlar, kokta' }, per100: [140, 4.5, 28, 1.5, 1.2], kind: 'carb', words: ['nuudel', 'noodle', 'nudl'] },
  grain: { name: { fi: 'Bulgur / kuskus / kvinoa', en: 'Bulgur / couscous / quinoa', sv: 'Bulgur / couscous / quinoa' }, per100: [120, 4, 23, 1, 3], kind: 'carb', words: ['bulgur', 'kuskus', 'couscous', 'kvinoa', 'quinoa', 'ohraryyn', 'helmiohra'] },
  creamSauce: { name: { fi: 'Kermakastike', en: 'Cream sauce', sv: 'Gräddsås' }, per100: [170, 2, 6, 15, 0.2], kind: 'sauce', words: ['kerma', 'juusto', 'cream', 'grädd', 'alfredo', 'carbonara'] },
  curry: { name: { fi: 'Currykastike', en: 'Curry sauce', sv: 'Currysås' }, per100: [110, 2, 8, 7.5, 1], kind: 'sauce', words: ['curry', 'tikka', 'masala', 'korma', 'currya'] },
  coconut: { name: { fi: 'Kookoskastike', en: 'Coconut sauce', sv: 'Kokossås' }, per100: [140, 1.8, 6, 12, 1], kind: 'sauce', words: ['kookos', 'coconut', 'kokos', 'thai', 'panang'] },
  tomatoSauce: { name: { fi: 'Tomaattikastike', en: 'Tomato sauce', sv: 'Tomatsås' }, per100: [60, 1.5, 7, 2.5, 1.5], kind: 'sauce', words: ['tomaat', 'tomato', 'tomat', 'arrabbiata', 'napoli'] },
  gravy: { name: { fi: 'Ruskea kastike', en: 'Brown gravy', sv: 'Brunsås' }, per100: [80, 1.5, 6, 5.5, 0.2], kind: 'sauce', words: ['ruskea', 'ruskeakastik', 'gravy', 'brunsås', 'pippurikastik', 'sienikastik'] },
  sweetSour: { name: { fi: 'Hapanimeläkastike', en: 'Sweet and sour sauce', sv: 'Sötsur sås' }, per100: [110, 0.5, 25, 0.5, 0.5], kind: 'sauce', words: ['hapanimel', 'sweet and sour', 'sötsur', 'teriyaki', 'bbq'] },
  veg: { name: { fi: 'Kasvikset, kypsät', en: 'Vegetables, cooked', sv: 'Grönsaker, tillagade' }, per100: [40, 1.8, 5, 0.8, 2.5], kind: 'veg', words: ['kasvik', 'kasvis', 'wokki', 'vihann', 'parsakaal', 'porkkan', 'wok', 'vegetable', 'grönsak'] },
  salad: { name: { fi: 'Salaattipöydästä', en: 'Salad bar', sv: 'Salladsbord' }, per100: [35, 1.3, 4, 1.2, 2], kind: 'side', words: ['salaat', 'salad', 'sallad'] },
  dressing: { name: { fi: 'Salaatinkastike', en: 'Salad dressing', sv: 'Salladsdressing' }, per100: [450, 0.5, 4, 48, 0], kind: 'side', words: ['salaatinkastik', 'dressing', 'vinegret', 'öljy'] },
  feta: { name: { fi: 'Fetajuusto', en: 'Feta', sv: 'Fetaost' }, per100: [260, 14, 1, 22, 0], kind: 'side', words: ['feta'] },
  bread: { name: { fi: 'Ruisleipä', en: 'Rye bread', sv: 'Rågbröd' }, per100: [230, 7, 40, 2, 12], kind: 'side', words: ['leipä', 'leipää', 'leivä', 'bread', 'bröd', 'näkki', 'hapankorp'] },
  spread: { name: { fi: 'Levite', en: 'Butter spread', sv: 'Matfett' }, per100: [540, 0.3, 0.5, 60, 0], kind: 'side', words: ['voi', 'levite', 'butter', 'smör'] },
  lingonberry: { name: { fi: 'Puolukkasurvos', en: 'Lingonberry jam', sv: 'Lingonsylt' }, per100: [90, 0.3, 20, 0.3, 2], kind: 'side', words: ['puoluk', 'lingon'] },
  milk: { name: { fi: 'Maito, rasvaton', en: 'Skimmed milk', sv: 'Mjölk, fettfri' }, per100: [35, 3.5, 5, 0.1, 0], kind: 'drink', words: ['maito', 'maitoa', 'piimä', 'milk', 'mjölk', 'filmjölk'] },
  juice: { name: { fi: 'Mehu', en: 'Juice', sv: 'Juice' }, per100: [45, 0.5, 10, 0.1, 0.2], kind: 'drink', words: ['mehu', 'juice', 'saft'] },
  // whole dishes (casseroles, soups, mixed dishes)
  soupChicken: { name: { fi: 'Kanakeitto', en: 'Chicken soup', sv: 'Kycklingsoppa' }, per100: [60, 5, 5, 2, 0.8], kind: 'whole', words: [] },
  soupSalmon: { name: { fi: 'Lohikeitto', en: 'Salmon soup', sv: 'Laxsoppa' }, per100: [85, 6, 5, 4.5, 0.6], kind: 'whole', words: [] },
  soupPea: { name: { fi: 'Hernekeitto', en: 'Pea soup', sv: 'Ärtsoppa' }, per100: [100, 7, 10, 3, 4], kind: 'whole', words: [] },
  soupVeg: { name: { fi: 'Kasvissosekeitto', en: 'Vegetable soup', sv: 'Grönsakssoppa' }, per100: [50, 1.5, 6, 2.5, 1.5], kind: 'whole', words: [] },
  soupMeat: { name: { fi: 'Lihakeitto', en: 'Meat soup', sv: 'Köttsoppa' }, per100: [60, 5, 5, 2, 1], kind: 'whole', words: [] },
  soupCream: { name: { fi: 'Kermainen keitto', en: 'Creamy soup', sv: 'Krämig soppa' }, per100: [80, 3, 5, 5.5, 1], kind: 'whole', words: [] },
  macaroniCasserole: { name: { fi: 'Makaronilaatikko', en: 'Macaroni casserole', sv: 'Makaronilåda' }, per100: [150, 8, 15, 6.5, 1], kind: 'whole', words: [] },
  lasagne: { name: { fi: 'Lasagne', en: 'Lasagne', sv: 'Lasagne' }, per100: [150, 8, 13, 7, 1], kind: 'whole', words: [] },
  karelianStew: { name: { fi: 'Karjalanpaisti', en: 'Karelian stew', sv: 'Karelsk stek' }, per100: [150, 18, 2, 8, 0.5], kind: 'whole', words: [] },
  cabbageRolls: { name: { fi: 'Kaalikääryleet', en: 'Cabbage rolls', sv: 'Kåldolmar' }, per100: [120, 6, 9, 6.5, 1.5], kind: 'whole', words: [] },
  spinachPancakes: { name: { fi: 'Pinaattiletut', en: 'Spinach pancakes', sv: 'Spenatplättar' }, per100: [190, 6, 22, 8.5, 1.5], kind: 'whole', words: [] },
  liverCasserole: { name: { fi: 'Maksalaatikko', en: 'Liver casserole', sv: 'Leverlåda' }, per100: [150, 6, 20, 5, 1], kind: 'whole', words: [] },
  gratin: { name: { fi: 'Kiusaus', en: 'Potato gratin with ham or fish', sv: 'Frestelse (gratäng)' }, per100: [140, 6, 10, 8.5, 1], kind: 'whole', words: [] },
  hash: { name: { fi: 'Pyttipannu', en: 'Hash (pyttipannu)', sv: 'Pytt i panna' }, per100: [160, 7, 14, 8, 1.5], kind: 'whole', words: [] },
  pizza: { name: { fi: 'Pizza', en: 'Pizza', sv: 'Pizza' }, per100: [260, 11, 30, 10, 2], kind: 'whole', words: [] },
  risotto: { name: { fi: 'Risotto', en: 'Risotto', sv: 'Risotto' }, per100: [140, 4, 22, 4, 1], kind: 'whole', words: [] },
  bolognese: { name: { fi: 'Jauhelihakastike', en: 'Meat sauce (bolognese)', sv: 'Köttfärssås' }, per100: [150, 9, 6, 9.5, 1.2], kind: 'whole', words: [] },
  chili: { name: { fi: 'Chili con carne', en: 'Chili con carne', sv: 'Chili con carne' }, per100: [120, 9, 8, 5.5, 3], kind: 'whole', words: [] },
  porridge: { name: { fi: 'Puuro', en: 'Porridge', sv: 'Gröt' }, per100: [70, 2.5, 11, 1.3, 1.5], kind: 'whole', words: [] },
  burger: { name: { fi: 'Hampurilainen', en: 'Hamburger', sv: 'Hamburgare' }, per100: [250, 13, 22, 12, 1.5], kind: 'whole', words: [] },
  kebab: { name: { fi: 'Kebabliha', en: 'Kebab meat', sv: 'Kebabkött' }, per100: [240, 18, 3, 17, 0.5], kind: 'protein', words: ['kebab', 'gyros', 'shawarma'] },
};

export type DishPart = [part: keyof typeof PARTS, grams: number];
export interface Dish { id: string; name: { fi: string; en: string; sv: string }; words: string[]; parts: DishPart[] }

const D = (id: string, fi: string, en: string, sv: string, words: string[], parts: DishPart[]): Dish => ({ id, name: { fi, en, sv }, words, parts });

/** Common lunch dishes; checked before building a plate from parts. A dish matches when one of its words is in the text. */
export const DISHES: Dish[] = [
  D('chicken-soup', 'Kanakeitto', 'Chicken soup', 'Kycklingsoppa', ['kanakeit', 'broilerikeit', 'chicken soup', 'kycklingsopp'], [['soupChicken', 350]]),
  D('salmon-soup', 'Lohikeitto', 'Salmon soup', 'Laxsoppa', ['lohikeit', 'kalakeit', 'salmon soup', 'laxsopp', 'fisksopp'], [['soupSalmon', 350]]),
  D('pea-soup', 'Hernekeitto', 'Pea soup', 'Ärtsoppa', ['hernekeit', 'pea soup', 'ärtsopp'], [['soupPea', 350]]),
  D('meat-soup', 'Lihakeitto', 'Meat soup', 'Köttsoppa', ['lihakeit', 'meat soup', 'köttsopp', 'gulassikeit', 'borssi'], [['soupMeat', 350]]),
  D('cream-soup', 'Kermainen keitto', 'Creamy soup', 'Krämig soppa', ['juustokeit', 'kermakeit', 'sienikeit', 'kermainen', 'cheese soup', 'ostsopp'], [['soupCream', 350]]),
  D('veg-soup', 'Kasvissosekeitto', 'Vegetable soup', 'Grönsakssoppa', ['sosekeit', 'kasviskeit', 'keitto', 'soup', 'soppa', 'keittoa'], [['soupVeg', 350]]),
  D('macaroni-casserole', 'Makaronilaatikko', 'Macaroni casserole', 'Makaronilåda', ['makaronilaatik', 'macaroni casserole', 'makaronilåd'], [['macaroniCasserole', 320]]),
  D('lasagne', 'Lasagne', 'Lasagne', 'Lasagne', ['lasagne', 'lasagnet'], [['lasagne', 320]]),
  D('karelian-stew', 'Karjalanpaisti ja perunamuusi', 'Karelian stew with mash', 'Karelsk stek med mos', ['karjalanpaist', 'karelian', 'karelsk'], [['karelianStew', 200], ['mash', 180], ['lingonberry', 30]]),
  D('meatballs', 'Lihapullat ja perunamuusi', 'Meatballs with mash', 'Köttbullar med mos', ['lihapull', 'pyörykä', 'meatball', 'köttbull'], [['meatballs', 160], ['mash', 200], ['gravy', 60], ['lingonberry', 30]]),
  D('cabbage-rolls', 'Kaalikääryleet ja perunat', 'Cabbage rolls with potatoes', 'Kåldolmar med potatis', ['kaalikääryl', 'cabbage roll', 'kåldolm'], [['cabbageRolls', 280], ['potato', 150], ['lingonberry', 30]]),
  D('spinach-pancakes', 'Pinaattiletut', 'Spinach pancakes', 'Spenatplättar', ['pinaattilet', 'spinach pancake', 'spenatplätt'], [['spinachPancakes', 220], ['lingonberry', 40]]),
  D('liver-casserole', 'Maksalaatikko', 'Liver casserole', 'Leverlåda', ['maksalaatik', 'liver casserole', 'leverlåd'], [['liverCasserole', 300], ['lingonberry', 30]]),
  D('gratin', 'Kiusaus', 'Gratin (kiusaus)', 'Frestelse', ['kiusaus', 'kiusausta', 'gratin', 'frestelse'], [['gratin', 320]]),
  D('hash', 'Pyttipannu ja kananmuna', 'Hash with egg', 'Pytt i panna med ägg', ['pyttipann', 'hash', 'pytt'], [['hash', 300], ['egg', 50]]),
  D('pizza', 'Pizza', 'Pizza', 'Pizza', ['pizza'], [['pizza', 300]]),
  D('risotto', 'Risotto', 'Risotto', 'Risotto', ['risotto'], [['risotto', 350]]),
  D('bolognese', 'Spagetti bolognese', 'Spaghetti bolognese', 'Spagetti bolognese', ['bolognes', 'jauhelihakastike ja pasta', 'jauhelihakastiketta ja pasta', 'jauhelihakastike ja spaget', 'köttfärssås och pasta'], [['bolognese', 180], ['pasta', 200]]),
  D('mince-potatoes', 'Jauhelihakastike ja perunat', 'Meat sauce with potatoes', 'Köttfärssås med potatis', ['jauhelihakastik', 'köttfärssås', 'meat sauce'], [['bolognese', 180], ['potato', 200]]),
  D('chili', 'Chili con carne ja riisi', 'Chili con carne with rice', 'Chili con carne med ris', ['chili', 'chilli'], [['chili', 250], ['rice', 150]]),
  D('porridge', 'Puuro', 'Porridge', 'Gröt', ['puuro', 'porridge', 'gröt', 'kaurapuur'], [['porridge', 300]]),
  D('burger', 'Hampurilainen', 'Hamburger', 'Hamburgare', ['hampurilai', 'burger', 'hamburgare'], [['burger', 250]]),
  D('salad-bar', 'Salaattipöytä', 'Salad bar', 'Salladsbord', ['salaattipöy', 'salaattiannos', 'salad bar', 'salladsbord'], [['salad', 200], ['dressing', 15]]),
];

/** Default amounts when building a plate from parts (one lunch plate). */
export const PLATE_GRAMS: Record<Part['kind'], number> = { protein: 130, carb: 200, sauce: 110, veg: 100, side: 100, drink: 200, whole: 300 };
/** Smaller defaults for extras written on their own. */
export const EXTRA_GRAMS: Partial<Record<keyof typeof PARTS, number>> = { bread: 35, spread: 5, dressing: 15, feta: 30, lingonberry: 30, salad: 150, egg: 55 };
