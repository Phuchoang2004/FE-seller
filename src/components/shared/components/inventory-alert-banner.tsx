import { AlertTriangle, XCircle } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { Card, CardContent } from "../../ui/card";

type InventoryAlertChip = {
  key: string | number;
  label: string;
  onClick?: () => void;
};

type InventoryAlertBannerProps = {
  variant: "out_of_stock" | "low_stock";
  count: number;
  chips?: InventoryAlertChip[];
  moreCount?: number;
  footer?: ReactNode;
};

const VARIANT_CONFIG = {
  out_of_stock: {
    borderStyle: {
      borderColor: "color-mix(in oklab, var(--color-red-500) 40%, transparent)",
    } satisfies CSSProperties,
    icon: XCircle,
    titleClass: "text-red-600 dark:text-red-400",
    chipClass:
      "text-xs rounded px-2 py-0.5 bg-red-500/10 text-red-700 dark:text-red-400 font-mono",
    moreClass: "text-xs text-red-500",
    label: "Out of Stock",
  },
  low_stock: {
    borderStyle: {
      borderColor: "color-mix(in oklab, var(--color-yellow-500) 40%, transparent)",
    } satisfies CSSProperties,
    icon: AlertTriangle,
    titleClass: "text-yellow-600 dark:text-yellow-400",
    chipClass:
      "text-xs rounded px-2 py-0.5 bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 font-mono",
    moreClass: "text-xs text-yellow-600",
    label: "Low Stock",
  },
} as const;

export function InventoryAlertBanner({
  variant,
  count,
  chips = [],
  moreCount = 0,
  footer,
}: InventoryAlertBannerProps) {
  const config = VARIANT_CONFIG[variant];
  const Icon = config.icon;

  return (
    <Card className="border" style={config.borderStyle}>
      <CardContent className="p-4 flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className={`flex items-center gap-2 shrink-0 ${config.titleClass}`}>
            <Icon className="size-5" />
            <span className="font-semibold">
              {count} {config.label}
            </span>
          </div>
          {chips.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {chips.map((chip) =>
                chip.onClick ? (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={chip.onClick}
                    className={config.chipClass}
                  >
                    {chip.label}
                  </button>
                ) : (
                  <span key={chip.key} className={config.chipClass}>
                    {chip.label}
                  </span>
                ),
              )}
              {moreCount > 0 && <span className={config.moreClass}>+{moreCount} more</span>}
            </div>
          )}
        </div>
        {footer}
      </CardContent>
    </Card>
  );
}
