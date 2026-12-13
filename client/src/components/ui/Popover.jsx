/* eslint-disable react-refresh/only-export-components */
import * as RadixPopover from "@radix-ui/react-popover";

export const Popover = RadixPopover.Root;
export const PopoverTrigger = RadixPopover.Trigger;
export const PopoverAnchor = RadixPopover.Anchor;
export const PopoverClose = RadixPopover.Close;

export function PopoverContent({
  className = "",
  align = "center",
  sideOffset = 8,
  ...props
}) {
  return (
    <RadixPopover.Portal>
      <RadixPopover.Content
        align={align}
        sideOffset={sideOffset}
        className={`z-50 w-72 rounded-2xl border border-line bg-surface text-ink p-4 shadow-xl outline-none ${className}`}
        {...props}
      />
    </RadixPopover.Portal>
  );
}
