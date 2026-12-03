/** Native dialog handles focus trapping and Escape consistently across screen sizes. */
import { useEffect, useRef, type ReactNode } from "react";
import { IconButton } from "./core";
export function BottomSheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-label={title} className="sheet" onCancel={onClose}>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="subhead">{title}</h2>
        <IconButton label="Close dialog" onClick={onClose}>
          ×
        </IconButton>
      </div>
      {children}
    </dialog>
  );
}
