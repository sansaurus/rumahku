import {
  Apple,
  Baby,
  Bath,
  CakeSlice,
  Cookie,
  CupSoda,
  Fish,
  Milk,
  Package,
  PawPrint,
  Snowflake,
  SprayCan,
  Wheat,
  type LucideIcon,
} from 'lucide-react'

export const GROCERY_CATEGORIES = [
  'produce',
  'meat_seafood',
  'dairy_eggs',
  'bakery',
  'pantry',
  'frozen',
  'beverages',
  'snacks',
  'household',
  'personal_care',
  'baby',
  'pet',
  'other',
] as const

export type GroceryCategory = (typeof GROCERY_CATEGORIES)[number]

export const categoryMeta: Record<GroceryCategory, { label: string; icon: LucideIcon }> = {
  produce: { label: 'Fruit & vegetables', icon: Apple },
  meat_seafood: { label: 'Meat & seafood', icon: Fish },
  dairy_eggs: { label: 'Dairy & eggs', icon: Milk },
  bakery: { label: 'Bakery', icon: CakeSlice },
  pantry: { label: 'Pantry & dry goods', icon: Wheat },
  frozen: { label: 'Frozen', icon: Snowflake },
  beverages: { label: 'Drinks', icon: CupSoda },
  snacks: { label: 'Snacks', icon: Cookie },
  household: { label: 'Household & cleaning', icon: SprayCan },
  personal_care: { label: 'Personal care', icon: Bath },
  baby: { label: 'Baby', icon: Baby },
  pet: { label: 'Pet supplies', icon: PawPrint },
  other: { label: 'Other', icon: Package },
}

export function getCategory(value: string) {
  return categoryMeta[(value as GroceryCategory) in categoryMeta ? (value as GroceryCategory) : 'other']
}

export const COMMON_UNITS = ['pcs', 'kg', 'g', 'L', 'ml', 'pack', 'bottle', 'box', 'can', 'tray', 'dozen', 'bunch', 'bag', 'loaf']
