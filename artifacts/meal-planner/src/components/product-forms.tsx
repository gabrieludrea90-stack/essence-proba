import { type ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** The phone's own picker (iOS wheel), styled like the other fields. */
export function NativeSelect({ className, children, ...rest }: ComponentProps<"select">) {
  return (
    <div className="relative">
      <select className={cn("h-12 w-full appearance-none rounded-xl bg-card px-4 pr-10 text-base ring-1 ring-inset ring-[hsl(var(--input))] focus:outline-none focus:ring-2 focus:ring-primary", className)} {...rest}>{children}</select>
      <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="m7 10 5 5 5-5" /></svg>
    </div>
  );
}
