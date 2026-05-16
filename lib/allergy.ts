export type TranslateFn = (key: string, params?: Record<string, string>) => string;

export const ALLERGEN_PRESETS = [
  { id: "milk", canonical: "milk", labelKey: "allergy.preset.milk" },
  { id: "egg", canonical: "egg", labelKey: "allergy.preset.egg" },
  { id: "peanut", canonical: "peanut", labelKey: "allergy.preset.peanut" },
  { id: "tree_nuts", canonical: "tree nuts", labelKey: "allergy.preset.treeNuts" },
  { id: "wheat_gluten", canonical: "wheat/gluten", labelKey: "allergy.preset.wheatGluten" },
  { id: "soy", canonical: "soy", labelKey: "allergy.preset.soy" },
  { id: "fish", canonical: "fish", labelKey: "allergy.preset.fish" },
  { id: "shellfish", canonical: "shellfish", labelKey: "allergy.preset.shellfish" },
  { id: "sesame", canonical: "sesame", labelKey: "allergy.preset.sesame" },
] as const;

const LABEL_KEY_BY_CANONICAL_LOWER: Record<string, string> = Object.fromEntries(
  ALLERGEN_PRESETS.map((a) => [a.canonical.toLowerCase(), a.labelKey])
);

export function formatAllergen(term: string, t: TranslateFn) {
  const key = LABEL_KEY_BY_CANONICAL_LOWER[term.trim().toLowerCase()];
  return key ? t(key) : term;
}

export function formatAllergenList(terms: string[], t: TranslateFn) {
  return terms.map((term) => formatAllergen(term, t)).join(", ");
}

