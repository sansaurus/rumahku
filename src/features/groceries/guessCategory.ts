import type { GroceryCategory } from './categories'

// Small keyword map (English + Bahasa Melayu) to pre-select a sensible
// category in quick add. Users can always change it.
const KEYWORDS: Array<[GroceryCategory, string[]]> = [
  ['produce', ['apple', 'banana', 'orange', 'tomato', 'onion', 'garlic', 'potato', 'carrot', 'cabbage', 'spinach', 'lettuce', 'chilli', 'chili', 'lime', 'ginger', 'cucumber', 'fruit', 'vegetable', 'sayur', 'buah', 'bawang', 'cili', 'kentang', 'pisang', 'limau', 'halia', 'kangkung', 'timun', 'tomato']],
  ['meat_seafood', ['chicken', 'beef', 'lamb', 'mutton', 'fish', 'prawn', 'shrimp', 'squid', 'meat', 'ayam', 'daging', 'ikan', 'udang', 'sotong', 'kambing']],
  ['dairy_eggs', ['milk', 'egg', 'cheese', 'butter', 'yogurt', 'yoghurt', 'cream', 'susu', 'telur', 'keju', 'mentega']],
  ['bakery', ['bread', 'bun', 'cake', 'croissant', 'roti', 'kek']],
  ['pantry', ['rice', 'flour', 'sugar', 'salt', 'oil', 'pasta', 'noodle', 'sauce', 'soy', 'kicap', 'beras', 'tepung', 'gula', 'garam', 'minyak', 'mee', 'bihun', 'sos', 'santan', 'cereal', 'oat']],
  ['frozen', ['frozen', 'ice cream', 'nugget', 'sausage', 'aiskrim', 'sejuk beku']],
  ['beverages', ['water', 'juice', 'coffee', 'tea', 'milo', 'soda', 'air', 'jus', 'kopi', 'teh']],
  ['snacks', ['chips', 'biscuit', 'cookie', 'chocolate', 'snack', 'biskut', 'coklat', 'kerepek']],
  ['household', ['detergent', 'soap', 'tissue', 'toilet', 'dish', 'bleach', 'trash', 'garbage', 'sabun', 'tisu', 'pencuci', 'plastik sampah', 'cleaner']],
  ['personal_care', ['shampoo', 'toothpaste', 'toothbrush', 'deodorant', 'lotion', 'syampu', 'ubat gigi', 'berus gigi']],
  ['baby', ['diaper', 'nappy', 'baby', 'lampin', 'bayi', 'formula']],
  ['pet', ['cat food', 'dog food', 'kitty', 'litter', 'pet', 'makanan kucing']],
]

export function guessCategory(name: string): GroceryCategory {
  const n = name.toLowerCase()
  for (const [category, words] of KEYWORDS) {
    if (words.some((w) => new RegExp(`(^|\\s)${w}`).test(n))) return category
  }
  return 'other'
}
