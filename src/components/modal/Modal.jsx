import { useEffect, useId, useRef } from "react";

// Open dialogs, innermost last, so Escape only closes the top one.
const openModals = [];

// Shared dialog shell: closes on Escape or a backdrop click, moves focus into
// the dialog when it opens, and returns focus to the trigger when it closes.
const Modal = ({ onClose, children, className = "max-w-lg" }) => {
  const titleId = useId();
  const panelRef = useRef(null);
  // Callers usually pass an inline onClose; keep the latest one in a ref so
  // the effect below runs once per open instead of on every render.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const token = {};
    openModals.push(token);
    const previous = document.activeElement;
    const panel = panelRef.current;
    if (panel && !panel.contains(document.activeElement)) {
      (panel.querySelector("[autofocus], [data-autofocus]") ?? panel).focus();
    }
    const onKeyDown = (event) => {
      if (event.key === "Escape" && openModals.at(-1) === token) {
        event.stopPropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      openModals.splice(openModals.indexOf(token), 1);
      previous?.focus?.();
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`w-full rounded-2xl border border-slate-200 bg-surface p-6 shadow-2xl outline-none ${className}`}
      >
        {typeof children === "function" ? children(titleId) : children}
      </div>
    </div>
  );
};

export default Modal;
