import { useEffect, useId, useRef, type ReactNode } from 'react'
import styles from './Modal.module.css'

type Props = { title: string; children: ReactNode; onCancel: () => void; wide?: boolean }
export function Modal({ title, children, onCancel, wide }: Props) {
  const titleId = useId()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    const previous = document.activeElement
    dialog.showModal()
    const initial = dialog.querySelector<HTMLElement>('[data-initial]')
    if (initial instanceof HTMLLabelElement) initial.control?.focus()
    else initial?.focus({ preventScroll: true })
    return () => {
      dialog.close()
      if (previous instanceof HTMLElement) previous.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={wide ? styles.wide : styles.dialog}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault()
        onCancel()
      }}
    >
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>
  )
}
