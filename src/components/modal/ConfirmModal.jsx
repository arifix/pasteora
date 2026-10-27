import { AlertTriangle } from "lucide-react";
import Modal from "./Modal";

const ConfirmModal = ({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;
  return (
    <Modal onClose={onCancel} className="max-w-md">
      {(titleId) => (
        <>
          <div className="mb-3 flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
              <AlertTriangle className="h-4 w-4" />
            </span>
            <h3 id={titleId} className="text-base font-semibold text-slate-900">
              {title}
            </h3>
          </div>
          <p className="text-sm leading-relaxed text-slate-500">{message}</p>
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              data-autofocus
              onClick={onConfirm}
              className="rounded-lg bg-rose-600 px-3 py-1.5 text-sm font-medium text-white transition hover:bg-rose-500"
            >
              {confirmLabel}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
};

export default ConfirmModal;
