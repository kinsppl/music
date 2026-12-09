import { Check } from "lucide-react";
import { cn } from "@/lib/format";

/** The rules of an agreement (src/lib/agreements.ts) as a checklist. */
export function AgreementRules({ rules, className }: { rules: readonly string[]; className?: string }) {
  return (
    <ul className={cn("flex flex-col gap-2.5", className)}>
      {rules.map((rule) => (
        <li key={rule} className="flex items-start gap-2.5 text-[14px] leading-5 text-body">
          <Check className="mt-0.5 size-4 shrink-0 text-accent" strokeWidth={2.6} aria-hidden />
          {rule}
        </li>
      ))}
    </ul>
  );
}
