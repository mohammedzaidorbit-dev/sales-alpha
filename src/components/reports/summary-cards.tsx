"use client";

import { Card, CardContent } from "@/components/ui";
import { cn } from "@/lib/utils";

export interface SummaryCardItem {
  label: string;
  value: string;
  helper?: string;
  tone?: "default" | "indigo" | "emerald" | "amber" | "rose";
}

const VALUE_TONE_CLASSES: Record<
  NonNullable<SummaryCardItem["tone"]>,
  string
> = {
  default: "text-slate-900 dark:text-white",
  indigo: "text-indigo-600 dark:text-indigo-400",
  emerald: "text-emerald-600 dark:text-emerald-400",
  amber: "text-amber-600 dark:text-amber-400",
  rose: "text-rose-600 dark:text-rose-400",
};

export function SummaryCards({ items }: { items: SummaryCardItem[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <Card key={item.label}>
          <CardContent className="p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {item.label}
            </p>
            <p
              className={cn(
                "mt-1.5 text-2xl font-bold tracking-tight",
                VALUE_TONE_CLASSES[item.tone ?? "default"]
              )}
            >
              {item.value}
            </p>
            {item.helper && (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {item.helper}
              </p>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
