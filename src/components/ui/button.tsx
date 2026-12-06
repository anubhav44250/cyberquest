import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-white text-black font-semibold hover:bg-neutral-200 shadow-sm shadow-white/10",
        secondary:
          "bg-neutral-900 text-neutral-100 border border-neutral-800 hover:bg-neutral-800",
        outline:
          "border border-neutral-700 bg-transparent text-neutral-100 hover:bg-neutral-900 hover:border-white",
        ghost: "text-neutral-300 hover:bg-neutral-900 hover:text-white",
        destructive:
          "bg-neutral-900 text-white border border-white/40 hover:bg-white hover:text-black",
        cyan: "bg-white/10 text-white border border-white/30 hover:bg-white/20",
      },
      size: {
        default: "h-11 sm:h-10 px-4 py-2",
        sm: "h-9 sm:h-8 rounded-md px-3 text-xs",
        lg: "h-12 sm:h-11 rounded-lg px-6 text-base",
        icon: "h-10 w-10 sm:h-9 sm:w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
