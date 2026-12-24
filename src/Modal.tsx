import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

/**
 * The booking popup.
 *
 * Deliberately a plain fixed overlay rather than `<dialog showModal()>`: a native
 * modal dialog is promoted to the browser's top layer, where it would paint over
 * Razorpay's checkout overlay. A normal stacking context keeps the payment sheet
 * on top, so focus trapping, Escape and the scroll lock are handled here instead.
 */
export function Modal({ labelledBy, onClose, locked = false, dismissOnBackdrop, children }: {
  labelledBy: string
  /** Dismiss: backdrop click, the close button, or Escape. */
  onClose: () => void
  /** True while a payment is in flight — the popup must not disappear underneath it. */
  locked?: boolean
  dismissOnBackdrop: boolean
  children: ReactNode
}) {
  const card = useRef<HTMLDivElement>(null)
  // Handlers are read at event time, so the listener below never needs re-binding.
  const latest = useRef({ onClose, locked })
  latest.current = { onClose, locked }

  useEffect(() => {
    const node = card.current
    if (!node) return
    const returnTo = document.activeElement as HTMLElement | null
    const body = document.body
    const overflow = body.style.overflow
    const padding = body.style.paddingRight
    const gap = window.innerWidth - document.documentElement.clientWidth
    body.style.overflow = 'hidden'
    if (gap > 0) body.style.paddingRight = gap + 'px'
    // The content focuses its own heading; only claim focus when it has not.
    if (!node.contains(document.activeElement)) node.focus({ preventScroll: true })

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (latest.current.locked) return
        event.preventDefault()
        latest.current.onClose()
        return
      }
      if (event.key !== 'Tab') return
      const items = [...node.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(el => el.offsetParent !== null)
      if (!items.length) return
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (event.shiftKey ? active === first || !node.contains(active) : active === last) {
        event.preventDefault()
        ;(event.shiftKey ? last : first).focus()
      }
    }

    // A phone keyboard shrinks only the visual viewport: a fixed, full-height
    // sheet would carry on underneath it, hiding the field being typed in and the
    // Pay bar. Keep the sheet to the part of the screen that is visible, and the
    // focused field in the middle of it (CSS reads the two variables on phones).
    const viewport = window.visualViewport
    const backdrop = node.parentElement
    const typing = () => {
      const active = document.activeElement as HTMLElement | null
      return active && node.contains(active) && active.matches('input, textarea, select') ? active : null
    }
    let frame = 0
    const fit = () => {
      if (!viewport || !backdrop) return
      backdrop.style.setProperty('--visible-height', viewport.height + 'px')
      backdrop.style.setProperty('--visible-top', viewport.offsetTop + 'px')
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => typing()?.scrollIntoView({ block: 'center' }))
    }
    // The keyboard is still opening when focus lands; the resize above usually
    // follows, and this catches a browser that resizes before focusing.
    let settle = 0
    const onFocus = () => {
      clearTimeout(settle)
      settle = window.setTimeout(() => typing()?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 350)
    }
    fit()
    viewport?.addEventListener('resize', fit)
    viewport?.addEventListener('scroll', fit)
    node.addEventListener('focusin', onFocus)

    document.addEventListener('keydown', onKey, true)
    return () => {
      viewport?.removeEventListener('resize', fit)
      viewport?.removeEventListener('scroll', fit)
      node.removeEventListener('focusin', onFocus)
      cancelAnimationFrame(frame)
      clearTimeout(settle)
      document.removeEventListener('keydown', onKey, true)
      body.style.overflow = overflow
      body.style.paddingRight = padding
      returnTo?.focus?.({ preventScroll: true })
    }
  }, [])

  return createPortal(
    <div
      className="modal-backdrop"
      // Mouse *down* on the backdrop, so a selection drag that ends outside never closes it.
      onMouseDown={event => { if (dismissOnBackdrop && event.target === event.currentTarget && !locked) onClose() }}
    >
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby={labelledBy} tabIndex={-1} ref={card}>
        {children}
      </div>
    </div>,
    document.body,
  )
}
