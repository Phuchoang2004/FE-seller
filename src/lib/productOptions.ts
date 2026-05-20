// Variant option lists, kept in sync with the backend `ProductColor` and
// `ProductSize` enums. SKU creation offers exactly these values.

export const PRODUCT_COLORS = [
  "Black", "White", "Gray", "Beige", "Brown", "Navy", "Blue",
  "Red", "Green", "Yellow", "Pink", "Purple", "Orange", "Olive",
] as const;

export const PRODUCT_SIZES = [
  "XS", "S", "M", "L", "XL", "XXL", "XXXL",
  "EU38", "EU39", "EU40", "EU41", "EU42", "EU43", "EU44",
] as const;

export const COLOR_SWATCHES: Record<string, string> = {
  Black: "#1f2937",
  White: "#ffffff",
  Gray: "#9ca3af",
  Beige: "#e3d5b8",
  Brown: "#8b5a2b",
  Navy: "#1e3a8a",
  Blue: "#2563eb",
  Red: "#dc2626",
  Green: "#16a34a",
  Yellow: "#eab308",
  Pink: "#ec4899",
  Purple: "#9333ea",
  Orange: "#f97316",
  Olive: "#808000",
};

export const swatchColor = (color?: string | null): string =>
  (color && COLOR_SWATCHES[color]) || "#d1d5db";

/** Human label for a SKU's variant, e.g. "Black / M", "Black", "M", or "Default". */
export const variantLabel = (color?: string | null, size?: string | null): string => {
  const parts = [color, size].filter((p): p is string => !!p);
  return parts.length > 0 ? parts.join(" / ") : "Default";
};
