"use client";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
export default function AdminDialog({
  title,
  onClose,
  children,
  wide = false,
  dismissible = true,
  describedBy,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  dismissible?: boolean;
  describedBy?: string;
}) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const previousFocus = document.activeElement;
    element.showModal();
    const initialFocus =
      element.querySelector<HTMLElement>("[data-dialog-initial-focus]") ??
      element.querySelector<HTMLElement>("input, textarea");
    initialFocus?.focus();
    return () => {
      element.close();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected)
        previousFocus.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className={`admin-dialog ${wide ? "admin-dialog-wide" : ""}`}
      onCancel={(event) => {
        event.preventDefault();
        if (dismissible) onClose();
      }}
      aria-labelledby={titleId}
      aria-describedby={describedBy}
    >
      <header>
        <div>
          <h2 id={titleId}>{title}</h2>
        </div>
        <button
          type="button"
          className="admin-icon"
          onClick={onClose}
          disabled={!dismissible}
          aria-label="Цонх хаах"
        >
          <X size={20} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
