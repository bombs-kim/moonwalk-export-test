// The board's ⓘ, on its first line: a press opens what the board does, where
// what it shows comes from, when it runs and what is yours to change, and
// under them what it needs before it works, when it needs anything. A line
// with nothing to say is not drawn.
//
// The words are the template's, filled in at install into INFO, its tables'
// names among them. A {time} or a {day} in them is its schedule's, which
// INFO holds in UTC: said in the reader's zone, on the base's locale.
//
// Each board puts it at its first line's right end. The 28px box steps 6px
// past the line's edge, so the 16px glyph's right is on the content's, and
// 6px over and under it, so the row keeps its height. The panel goes into the
// board's root, which is `relative`: over the board under the ⓘ, its right
// edge on the ⓘ's, and never pushing anything down. Opened, it takes the
// focus, so Tab goes through it next. A second press, ×, Escape or a press
// anywhere else closes it; × and Escape hand the focus back to the ⓘ. Open
// or not is the board's own state: a reload closes it.

import { Fragment, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

const LOCALE = "en-US"
const INFO: {
  labels: Record<'title' | 'does' | 'from' | 'runs' | 'change' | 'needs' | 'close', string>
  lines: Partial<Record<'does' | 'from' | 'runs' | 'change' | 'needs', string>>
  at: { minute: number; hour: number; weekday: number | null; local?: boolean } | null
} = {
  "labels": {
    "title": "About this board",
    "does": "What it does",
    "from": "Source",
    "runs": "Updates",
    "change": "Customize",
    "needs": "Needs",
    "close": "Close"
  },
  "lines": {
    "does": "A morning paper of the day's top stories",
    "from": "BBC and NPR's public news feeds",
    "runs": "Every day at {time}"
  },
  "at": {
    "minute": 0,
    "hour": 22,
    "weekday": null
  }
}

const LINES = ['does', 'from', 'runs', 'change'] as const
// Korean breaks between words, as its spaces mark them.
const KEEP = /^ko/.test(LOCALE) ? 'break-keep' : ''

/** The next time the schedule fires, as a date: its hour and minute today
 *  in UTC, on its weekday when it names one — or, `local` in a Preview, on
 *  the reader's own clock, where Use would put it. */
function next(at: NonNullable<typeof INFO.at>): Date {
  const now = new Date()
  if (at.local) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate(), at.hour, at.minute)
    if (at.weekday !== null) day.setDate(day.getDate() + ((at.weekday - day.getDay() + 7) % 7))
    return day
  }
  const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), at.hour, at.minute))
  if (at.weekday !== null) day.setUTCDate(day.getUTCDate() + ((at.weekday - day.getUTCDay() + 7) % 7))
  return day
}

/** A line with its {time} and {day} said, and a site in it a link. */
function said(line: string): ReactNode {
  if (INFO.at) {
    const when = next(INFO.at)
    line = line
      .replace('{time}', new Intl.DateTimeFormat(LOCALE, { hour: 'numeric', minute: '2-digit' }).format(when))
      .replace('{day}', new Intl.DateTimeFormat(LOCALE, { weekday: 'long' }).format(when))
  }
  return line.split(/\b([a-z0-9-]+\.(?:ai|com|io|net|org))\b/).map((part, i) =>
    i % 2 ? (
      <a key={i} href={`https://${part}`} target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-2">
        {part}
      </a>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  )
}

/** Where the panel goes: the board's root, and the ⓘ's bottom and right in it. */
type At = { root: Element; top: number; right: number }

function place(button: HTMLElement | null): At | null {
  const root = button?.offsetParent
  if (!button || !root) return null
  const from = root.getBoundingClientRect()
  const box = button.getBoundingClientRect()
  return {
    root,
    top: box.bottom - from.top - root.clientTop + 4,
    right: from.left + root.clientLeft + root.clientWidth - box.right,
  }
}

export function Info() {
  const [at, setAt] = useState<At | null>(null)
  const open = at !== null
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    panel.current?.focus({ preventScroll: true })
    const away = (e: PointerEvent) => {
      const on = e.target as Node
      if (!panel.current?.contains(on) && !button.current?.contains(on)) setAt(null)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // The board's own Escape: the page around it does nothing with it.
      e.preventDefault()
      setAt(null)
      button.current?.focus({ preventScroll: true })
    }
    const again = () => setAt(place(button.current))
    document.addEventListener('pointerdown', away)
    window.addEventListener('keydown', key)
    window.addEventListener('resize', again)
    return () => {
      document.removeEventListener('pointerdown', away)
      window.removeEventListener('keydown', key)
      window.removeEventListener('resize', again)
    }
  }, [open])

  const needs = INFO.lines.needs
  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={INFO.labels.title}
        title={INFO.labels.title}
        aria-expanded={open}
        onClick={() => setAt((was) => (was ? null : place(button.current)))}
        className="-my-1.5 -mr-1.5 flex size-7 shrink-0 items-center justify-center self-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
      >
        <svg viewBox="0 0 16 16" className="size-4 fill-none stroke-current stroke-[1.3]" aria-hidden="true">
          <circle cx="8" cy="8" r="6.25" />
          <path d="M8 7.25v4" strokeLinecap="round" />
          <circle cx="8" cy="4.9" r="0.5" className="fill-current" />
        </svg>
      </button>
      {at
        ? createPortal(
            <div
              ref={panel}
              role="dialog"
              aria-label={INFO.labels.title}
              tabIndex={-1}
              style={{ top: at.top, '--info-right': `${at.right}px` } as CSSProperties}
              className={`absolute inset-x-2 z-20 flex flex-col gap-3 rounded-lg border border-border bg-background p-4 text-left outline-none text-xs leading-relaxed text-foreground shadow-lg sm:left-auto sm:right-(--info-right) sm:w-96 ${KEEP}`}
            >
              <div className="flex items-start gap-2">
                <dl className="grid flex-1 grid-cols-[auto_1fr] gap-x-4 gap-y-2">
                  {LINES.filter((key) => INFO.lines[key]).map((key) => (
                    <Fragment key={key}>
                      <dt className="max-w-24 font-semibold text-muted-foreground">{INFO.labels[key]}</dt>
                      <dd className="m-0">{said(INFO.lines[key]!)}</dd>
                    </Fragment>
                  ))}
                </dl>
                <button
                  type="button"
                  aria-label={INFO.labels.close}
                  title={INFO.labels.close}
                  onClick={() => {
                    setAt(null)
                    button.current?.focus({ preventScroll: true })
                  }}
                  className="-mr-2 -mt-1.5 flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <svg viewBox="0 0 16 16" className="size-3.5 fill-none stroke-current stroke-[1.5]" aria-hidden="true">
                    <path d="M4 4l8 8M12 4l-8 8" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
              {needs ? (
                <div className="flex flex-col gap-0.5 rounded-md bg-opt-orange px-3 py-2">
                  <div className="font-semibold">{INFO.labels.needs}</div>
                  <p className="m-0">{said(needs)}</p>
                </div>
              ) : null}
            </div>,
            at.root,
          )
        : null}
    </>
  )
}
