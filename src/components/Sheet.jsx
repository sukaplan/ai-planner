import React, { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

export default function Sheet({ children, close }) {
  const ref = useRef()
  useEffect(() => {
    let el = ref.current
    const heading = el.querySelector('h2')
    if (heading) {
      heading.id = 'sheet-title'
      el.setAttribute('aria-labelledby', heading.id)
    }
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => e.target === ref.current && close()}
    >
      <section className="sheet">
        <button aria-label="Close" className="close" onClick={close}>
          <X />
        </button>
        {children}
      </section>
    </dialog>
  )
}
