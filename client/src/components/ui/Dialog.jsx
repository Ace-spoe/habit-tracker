/* eslint-disable react-refresh/only-export-components */
import * as RadixDialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";

export const Dialog = RadixDialog.Root;
export const DialogTrigger = RadixDialog.Trigger;
export const DialogPortal = RadixDialog.Portal;
export const DialogClose = RadixDialog.Close;

export function DialogOverlay({ className = "", ...props }) {
  return (
    <RadixDialog.Overlay
      className={`fixed inset-0 z-50 bg-black/50 backdrop-blur-xs ${className}`}
      {...props}
    />
  );
}

export function DialogContent({
  className = "",
  children,
  showCloseButton = true,
  ...props
}) {
  return (
    <RadixDialog.Portal>
      <DialogOverlay />
      <RadixDialog.Content
        className={`fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-surface text-ink p-6 border border-line focus:outline-none max-h-[90vh] overflow-y-auto ${className}`}
        {...props}
      >
        {children}
        {showCloseButton && (
          <RadixDialog.Close
            aria-label="Close"
            className="absolute right-3 top-3 min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          </RadixDialog.Close>
        )}
      </RadixDialog.Content>
    </RadixDialog.Portal>
  );
}

export function DialogHeader({ className = "", ...props }) {
  return <div className={`space-y-1.5 pr-10 ${className}`} {...props} />;
}

export function DialogFooter({ className = "", ...props }) {
  return <div className={`mt-5 flex items-center justify-end gap-2 ${className}`} {...props} />;
}

export function DialogTitle({ className = "", ...props }) {
  return (
    <RadixDialog.Title
      className={`text-lg font-semibold text-ink tracking-tight ${className}`}
      {...props}
    />
  );
}

export function DialogDescription({ className = "", ...props }) {
  return (
    <RadixDialog.Description
      className={`text-xs text-ink-muted ${className}`}
      {...props}
    />
  );
}
