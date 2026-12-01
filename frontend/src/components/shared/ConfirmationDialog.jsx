import { useEffect, useRef } from 'react'

export default function ConfirmationDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  pending = false,
  error = '',
  onConfirm,
  onCancel,
}) {
  const dialogRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      aria-describedby="confirmation-description"
      aria-labelledby="confirmation-title"
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-[#d7ad52]/35 bg-[#0c1a17] p-0 text-[#f3edda] shadow-2xl backdrop:bg-black/70"
      onCancel={(event) => {
        event.preventDefault()
        if (!pending) onCancel()
      }}
      ref={dialogRef}
    >
      <section className="p-6">
        <h2 className="text-xl font-semibold" id="confirmation-title">{title}</h2>
        <p className="mt-3 text-sm leading-6 text-[#a7afa3]" id="confirmation-description">
          {description}
        </p>
        {error && <p className="mt-3 text-sm text-[#f0a29b]" role="alert">{error}</p>}
        <div className="mt-6 flex justify-end gap-3">
          <button
            className="rounded-md border border-[#d7ad52]/35 px-4 py-2 text-sm font-semibold text-[#f3edda] disabled:opacity-50"
            disabled={pending}
            onClick={onCancel}
            type="button"
          >
            {cancelLabel}
          </button>
          <button
            className="rounded-md bg-[#d75452] px-4 py-2 text-sm font-bold text-[#081311] disabled:cursor-wait disabled:opacity-50"
            disabled={pending}
            onClick={onConfirm}
            type="button"
          >
            {confirmLabel}
          </button>
        </div>
      </section>
    </dialog>
  )
}
