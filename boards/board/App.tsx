// The paper: today's date and its line over the front page, the newest stories laid out like a broadsheet. The lead story
// big with its summary, two columns of headlines under it, more headlines
// under those, and the newsletters at the foot, rules between.
// Short of room the newsletters keep every row: more headlines give way
// first, then the stories in the columns, a whole row at a time, never half.
//
// Two reads, newest first: `front`, the twelve newest stories, and `inbox`,
// the three newest newsletters (Section = Inbox), drawn in their own section
// at the foot and never among the stories. A section cell holds its option's
// id, `o_world`; its name is the base's language's, in SECTIONS. A headline
// opens its story.
//
// The board is Medium, 640 wide, and the front page 480 tall under the
// masthead: a page that gives way rather than one that grows. Until News
// holds a row, the page says so where the stories will be.
//
// In the language of the browser that made the base: the installer writes
// its tag into LOCALE, which every time is formatted on, and its words into
// WORDS and SECTIONS. A Korean, Japanese or Chinese paper is set the way
// those papers set theirs: headlines in a heavy gothic, labels in a bold
// one, the summary in a small justified serif.

import type { ReactNode } from 'react'
import { useQuery } from '@moonwalk/widget'
import { Info } from './components/Info'

const LOCALE: string = "en-US"
const WORDS: Record<string, string> = {
  "title": "Daily News",
  "edition": "Morning edition",
  "more": "More headlines",
  "newsletters": "Newsletters",
  "emptyTitle": "No stories yet",
  "emptyBody": "News fills this page every morning.",
  "broken": "Could not load the paper.",
  "loading": "Loading",
  "dateline": "Vol. 1, No. 1 · All the news that fits your morning"
}
const SECTIONS: Record<string, string> = {
  "world": "World",
  "local": "U.S.",
  "business": "Business",
  "science": "Science",
  "inbox": "Inbox"
}

type Story = {
  id: string | null
  headline: string
  summary: string | null
  section: string | null
  source: string | null
  link: string | null
  published: string | null
}

// The faces come from the reader's system: a frame loads no fonts from
// outside. A newspaper's serif — Myeongjo, Mincho, Song — and Georgia for
// the rest; macOS, Windows and Android each carry one of each.
const SERIF: [RegExp, string][] = [
  [/^ko/, '"Noto Serif KR", "Nanum Myeongjo", AppleMyungjo, "Apple Myungjo", Batang, serif'],
  [/^ja/, '"Noto Serif JP", "Hiragino Mincho ProN", "Yu Mincho", YuMincho, "MS Mincho", serif'],
  [/^zh-(Hant|TW|HK)/, '"Noto Serif TC", "Songti TC", PMingLiU, serif'],
  [/^zh/, '"Noto Serif SC", "Songti SC", STSong, SimSun, serif'],
]
const GOTHIC: [RegExp, string][] = [
  [/^ko/, 'Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif'],
  [/^ja/, '"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans JP", "Yu Gothic", sans-serif'],
  [/^zh-(Hant|TW|HK)/, '"PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif'],
  [/^zh/, '"PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Microsoft YaHei", sans-serif'],
]
const LATIN = 'Georgia, "Times New Roman", Times, serif'
const face = (faces: [RegExp, string][]) => faces.find(([tag]) => tag.test(LOCALE))?.[1]

/** Korean, Japanese and Chinese: no capitals to set, and letters spaced apart read as broken. */
const EAST = /^(ko|ja|zh)/.test(LOCALE)
const serif = { fontFamily: face(SERIF) ?? LATIN }
/** A headline: the serif in Latin; a heavy, tight gothic further east. */
const headFace = EAST
  ? { fontFamily: face(GOTHIC), fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.25 }
  : serif
/** The page's own labels — the edition, the section list, a heading: bold gothic further east. */
const labelFace = EAST ? { fontFamily: face(GOTHIC) } : serif
/** Korean breaks between words, as its spaces mark them; Japanese and Chinese by their own rules. */
const breaks = /^ko/.test(LOCALE)
  ? { wordBreak: 'keep-all' as const }
  : EAST
    ? { lineBreak: 'strict' as const }
    : {}
const east = (latin: string, other: string) => (EAST ? other : latin)

const TIME = new Intl.DateTimeFormat(LOCALE, { hour: 'numeric', minute: '2-digit' })
const TODAY = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
const DAY = new Intl.DateTimeFormat(LOCALE, { month: 'short', day: 'numeric' })

const keyOf = (story: Story) => (story.section ?? '').replace(/^o_/, '')

function when(story: Story): string {
  if (!story.published) return ''
  const at = new Date(story.published)
  return at.toDateString() === new Date().toDateString() ? TIME.format(at) : DAY.format(at)
}

function Byline({ story }: { story: Story }) {
  return (
    <div className={east('text-[11px] uppercase tracking-wide text-muted-foreground/70', 'text-[11px] text-muted-foreground/70')}>
      {[story.source, when(story)].filter(Boolean).join(' · ')}
    </div>
  )
}

function Kicker({ story }: { story: Story }) {
  const name = SECTIONS[keyOf(story)]
  return name ? (
    <div
      className={east('text-[11px] font-semibold uppercase tracking-widest text-muted-foreground', 'text-[12px] font-bold text-muted-foreground')}
      style={labelFace}
    >
      {name}
    </div>
  ) : null
}

function Headline({ story, className }: { story: Story; className: string }) {
  const style = { ...headFace, ...breaks }
  return story.link ? (
    <a
      href={story.link}
      target="_blank"
      rel="noreferrer"
      className={`${className} block text-foreground no-underline hover:underline`}
      style={style}
    >
      {story.headline}
    </a>
  ) : (
    <div className={className} style={style}>
      {story.headline}
    </div>
  )
}

/** A column that gives way: a child that would be cut wraps into a column off its right edge,
 *  unseen, so nothing is drawn half. The empty first child holds the first column open: a
 *  column's first child is drawn however little room there is. Children space themselves, by a
 *  margin, so the empty one adds none. */
function GivesWay({ className, children }: { className: string; children: ReactNode }) {
  return (
    <div className={`flex min-h-0 flex-col flex-wrap content-start gap-x-6 overflow-hidden ${className}`}>
      <div className="h-0 w-full" />
      {children}
    </div>
  )
}

/** A short list's head: the rule, then its title. */
function Ruled({ title, className = '', children }: { title: string; className?: string; children: ReactNode }) {
  return (
    <div className={`mt-2 w-full border-t-2 border-foreground pt-2 ${className}`}>
      <div
        className={east('mb-1.5 text-[10px] font-semibold uppercase tracking-widest', 'mb-1.5 text-[12px] font-bold')}
        style={labelFace}
      >
        {title}
      </div>
      {children}
    </div>
  )
}

/** One line of a short list: a headline and its source. */
function Line({ story, className = '' }: { story: Story; className?: string }) {
  return (
    <div className={`flex w-full items-baseline justify-between gap-4 ${className}`}>
      <Headline story={story} className="min-w-0 truncate text-[13px] font-semibold" />
      <span className={east('shrink-0 text-[10px] uppercase tracking-wide text-muted-foreground/70', 'shrink-0 text-[11px] text-muted-foreground/70')}>
        {story.source}
      </span>
    </div>
  )
}

/** Today's date and the paper's line, centred on the board between the ⓘ at
 *  the right end of its first line and a space as wide on the left. The
 *  paper's name is the board's own, in its head: a person renames the board,
 *  not the screen. */
function Masthead() {
  return (
    <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-6 pt-5 text-center text-foreground">
      <span className="w-5.5" />
      <div className="text-xs text-muted-foreground" style={labelFace}>
        {TODAY.format(new Date())}
        {'  ·  '}
        {WORDS.dateline}
      </div>
      <div className="flex h-[1lh] items-center justify-end self-start text-xs">
        <Info />
      </div>
    </header>
  )
}

function FrontPage() {
  const { rows: news, broken } = useQuery<Story>('front')
  const letters = useQuery<Story>('inbox').rows ?? []

  if (broken) return <div className="p-4 text-xs text-destructive">{WORDS.broken}</div>
  if (!news) return <div className="p-4 text-xs text-muted-foreground/70">{WORDS.loading}</div>

  const head = (
    <header className="flex items-baseline justify-between border-b-4 border-double border-foreground pb-2">
      <div
        className={east('text-xs font-semibold uppercase tracking-[0.2em]', 'text-[15px] font-bold')}
        style={labelFace}
      >
        {WORDS.edition}
      </div>
      <nav className="flex gap-4 text-xs text-muted-foreground/70" style={labelFace}>
        {Object.entries(SECTIONS)
          .filter(([key]) => key !== 'inbox')
          .map(([key, name]) => (
            <span key={key}>{name}</span>
          ))}
      </nav>
    </header>
  )

  if (!news.length && !letters.length)
    return (
      <article className="flex h-[480px] flex-col px-6 pb-4 pt-4 text-foreground">
        {head}
        <div className="flex flex-1 flex-col items-center justify-center gap-1 text-center">
          <div className="text-sm font-semibold" style={labelFace}>
            {WORDS.emptyTitle}
          </div>
          <div className="text-xs text-muted-foreground/70">{WORDS.emptyBody}</div>
        </div>
      </article>
    )

  const [lead, ...rest] = news
  const columns = [rest.slice(0, 2), rest.slice(2, 4)].filter((column) => column.length)
  const [first, ...more] = rest.slice(4, 7)

  return (
    <article className="flex h-[480px] flex-col overflow-hidden px-6 pb-4 pt-4 text-foreground">
      {head}

      {lead ? (
        <section className="flex flex-col gap-1.5 pt-3">
          <Kicker story={lead} />
          <Headline
            story={lead}
            className={east('text-[28px] font-bold leading-[1.12]', 'text-[25px] leading-[1.25]')}
          />
          {lead.summary ? (
            <p
              className={east(
                'm-0 line-clamp-2 text-[14px] leading-snug text-muted-foreground',
                'm-0 line-clamp-2 text-[13px] leading-[1.6] text-muted-foreground',
              )}
              style={{ ...serif, ...breaks, ...(EAST ? { textAlign: 'justify' as const } : {}) }}
            >
              {lead.summary}
            </p>
          ) : null}
          <Byline story={lead} />
        </section>
      ) : null}

      {columns.length ? (
        // The one part above the foot that gives way, once more headlines have.
        <section className="mt-3 grid min-h-0 grid-cols-2 grid-rows-[minmax(0,1fr)] gap-6 border-t border-border pt-3">
          {columns.map((column, n) => (
            <GivesWay key={n} className={`min-w-0 ${n === 0 ? 'border-r border-border pr-6' : ''}`}>
              {column.map((story, at) => (
                <div key={story.id ?? story.headline} className={`flex w-full flex-col gap-1 ${at ? 'mt-3' : ''}`}>
                  <Kicker story={story} />
                  <Headline story={story} className="line-clamp-2 text-[15px] font-semibold leading-snug" />
                </div>
              ))}
            </GivesWay>
          ))}
        </section>
      ) : null}

      {/* More headlines, in the room left above the newsletters, from the bottom up. The rule
          and title go with the first line, so they are never drawn over nothing. */}
      <GivesWay className="flex-1 justify-end">
        {first ? (
          <Ruled title={WORDS.more}>
            <Line story={first} />
          </Ruled>
        ) : null}
        {more.map((story) => (
          <Line key={story.id ?? story.headline} story={story} className="mt-1" />
        ))}
      </GivesWay>

      {letters.length ? (
        <Ruled title={WORDS.newsletters} className="shrink-0">
          <div className="flex flex-col gap-1">
            {letters.map((story) => (
              <Line key={story.id ?? story.headline} story={story} />
            ))}
          </div>
        </Ruled>
      ) : null}
    </article>
  )
}

// The ⓘ on the masthead's line says what the board is: components/Info.tsx.
export default function App() {
  return (
    <div className="relative bg-background">
      <Masthead />
      <FrontPage />
    </div>
  )
}
