/* eslint-disable react-refresh/only-export-components */
import * as RadixSelect from "@radix-ui/react-select";

const ChevronDownIcon = () => (
  <svg className="w-4 h-4 shrink-0 text-ink-subtle" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
  </svg>
);

const CheckIcon = () => (
  <svg className="w-4 h-4 shrink-0 text-accent-text" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
  </svg>
);

export const Select = RadixSelect.Root;
export const SelectGroup = RadixSelect.Group;
export const SelectValue = RadixSelect.Value;

export function SelectTrigger({ className = "", children, ...props }) {
  return (
    <RadixSelect.Trigger
      className={`min-h-[44px] w-full inline-flex items-center justify-between gap-2 rounded-xl border border-line bg-surface-muted/60 px-3.5 py-2 text-xs font-medium text-ink hover:bg-surface-muted focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors ${className}`}
      {...props}
    >
      {children}
      <RadixSelect.Icon asChild>
        <ChevronDownIcon />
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
        className={`z-50 min-w-[var(--radix-select-trigger-width)] max-h-72 overflow-y-auto rounded-2xl border border-line bg-surface text-ink p-1.5 shadow-xl ${className}`}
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
      className={`px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-subtle ${className}`}
      {...props}
    />
  );
}

export function SelectItem({ className = "", children, ...props }) {
  return (
    <RadixSelect.Item
      className={`relative flex min-h-[36px] w-full select-none items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-medium text-ink outline-none data-[highlighted]:bg-accent-soft data-[highlighted]:text-accent-text data-[disabled]:opacity-50 data-[disabled]:pointer-events-none cursor-pointer ${className}`}
      {...props}
    >
      <RadixSelect.ItemText>{children}</RadixSelect.ItemText>
      <RadixSelect.ItemIndicator>
        <CheckIcon />
      </RadixSelect.ItemIndicator>
    </RadixSelect.Item>
  );
}
