import { useDevice } from './device.ts'
import { useEffect, useRef, useState } from 'react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { Track } from './model.ts'
import { X, Disc3 } from 'lucide-react'
export function Icon({
  title,
  on,
  children,
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { title: string; on?: boolean }) {
  return (
    <button
      aria-pressed={on}
      aria-label={title}
      title={title}
      className={'icon ' + className + (on ? ' active' : '')}
      type="button"
      {...rest}
    >
      {children}
    </button>
  )
}
export function Art({
  t,
  className = '',
  priority = false,
}: {
  t?: Track
  className?: string
  priority?: boolean
}) {
  const [i, setI] = useState(0)
  useEffect(() => setI(0), [t?.cover])
  const { compactArt } = useDevice()
  const url = t && [compactArt && t.thumb ? t.thumb : t.cover, ...(t.mirrors || [])][i]
  return url ? (
    <img
      className={'art ' + className}
      alt=""
      decoding="async"
      loading={priority ? 'eager' : 'lazy'}
      src={url}
      referrerPolicy="no-referrer"
      onError={() => setI((n) => n + 1)}
    />
  ) : (
    <div className={'art noArt ' + className}>
      <Disc3 />
    </div>
  )
}
export function Empty({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <p>{text}</p>
      {children}
    </div>
  )
}
export function Modal({
  title,
  children,
  close,
  className,
}: {
  title: string
  children: ReactNode
  close: () => void
  className?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialogBody">
        <div className="line">
          <h2>{title}</h2>
          <Icon title="Cerrar" onClick={close}>
            <X />
          </Icon>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Brand() {
  return (
    <span className="brand">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path
          d="M10 48l14 23 19-46-8 49 25-54-10 54 26-49-9 42 23-28"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="7.5"
        />
      </svg>
      WAVE<span>Music</span>
    </span>
  )
}
export function Waves() {
  return (
    <svg
      className="waves"
      viewBox="0 0 850 860"
      fill="none"
      aria-hidden="true"
      preserveAspectRatio="xMidYMid slice"
    >
      {Array.from({ length: 118 }, (_, i) => {
        const f = i / 117,
          d =
            'M -80 ' +
            (396 + 120 * f) +
            ' C 64 ' +
            (510 - 372 * f) +
            ' 149 ' +
            (114 + 637 * f) +
            ' 303 ' +
            (414 + 56 * Math.sin(f * 6)) +
            ' S 488 ' +
            (53 - 120 * f) +
            ' 594 ' +
            (415 + 274 * f) +
            ' S 774 ' +
            (777 - 625 * f) +
            ' 962 ' +
            (101 + 370 * f)
        return (
          <path
            key={i}
            d={d}
            stroke={'hsl(' + (149 + 33 * f) + ' 82% ' + (68 - f * 30) + '%)'}
            strokeWidth={i % 8 === 0 ? 1.8 : 1}
            opacity={0.88 - 0.5 * f}
          />
        )
      })}
    </svg>
  )
}
export function Loading() {
  return (
    <div className="loading" role="status">
      <i className="spin" /> Cargando música…
    </div>
  )
}
