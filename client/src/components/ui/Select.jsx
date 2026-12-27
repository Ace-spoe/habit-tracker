/* eslint-disable react-refresh/only-export-components */
import * as RadixSelect from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";

export const Select = RadixSelect.Root;
export const SelectGroup = RadixSelect.Group;
export const SelectValue = RadixSelect.Value;

export function SelectTrigger({ className = "", children, ...props }) {
  return (
    <RadixSelect.Trigger
      className={`min-h-[44px] w-full inline-flex items-center justify-between gap-2 rounded-lg border border-line bg-surface-elevated px-3.5 py-2 text-xs font-medium text-ink hover:bg-surface-muted focus:bg-surface focus:outline-none focus:ring-2 focus:ring-focus-ring disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors ${className}`}
      {...props}
    >
      {children}
      <RadixSelect.Icon asChild>
        <ChevronDown className="w-4 h-4 shrink-0 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
      </RadixSelect.Icon>
    </RadixSelect.Trigger>
  );
}

export function SelectContent({
  className = "",
  children,
  position = "popper",
  sideOffset = 6,
  ...props
}) {
  return (
    <RadixSelect.Portal>
      <RadixSelect.Content
        position={position}
        sideOffset={sideOffset}
        className={`z-50 min-w-[var(--radix-select-trigger-width)] max-h-72 overflow-y-auto rounded-xl border border-line bg-surface text-ink p-1.5 ${className}`}
        {...props}
      >
        <RadixSelect.Viewport className="space-y-0.5">{children}</RadixSelect.Viewport>
      </RadixSelect.Content>
    </RadixSelect.Portal>
  );
}

export function SelectLabel({ className = "", ...props }) {
  return (
    <RadixSelect.Label
      className={`px-3 py-1.5 text-xs font-medium text-ink-muted ${className}`}
      {...props}
    />
  );
}

export function SelectItem({ className = "", children, ...props }) {
  return (
    <RadixSelect.Item
      className={`relative flex min-h-[36px] w-full select-none items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium text-ink outline-none data-[highlighted]:bg-accent-soft data-[highlighted]:text-accent-text data-[disabled]:opacity-50 data-[disabled]:pointer-events-none cursor-pointer ${className}`}
      {...props}
    >
      <RadixSelect.ItemText>{children}</RadixSelect.ItemText>
      <RadixSelect.ItemIndicator>
        <Check className="w-4 h-4 shrink-0 text-accent-text" strokeWidth={1.5} aria-hidden="true" />
      </RadixSelect.ItemIndicator>
    </RadixSelect.Item>
  );
}
