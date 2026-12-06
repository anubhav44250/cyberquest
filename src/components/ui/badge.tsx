import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-white/40 bg-white text-black font-semibold",
        cyan: "border-white/30 bg-white/10 text-white",
        blue: "border-neutral-600 bg-neutral-900 text-neutral-100",
        amber: "border-neutral-500 bg-neutral-800 text-neutral-100",
        rose: "border-white/50 bg-black text-white",
        secondary: "border-neutral-800 bg-neutral-900 text-neutral-300",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export function difficultyBadgeVariant(
  difficulty: string
): "default" | "amber" | "rose" | "cyan" {
  const d = difficulty.toLowerCase();
  if (d === "beginner" || d === "easy") return "cyan";
  if (d === "intermediate" || d === "medium") return "amber";
  if (d === "advanced" || d === "hard") return "default";
  return "cyan";
}
