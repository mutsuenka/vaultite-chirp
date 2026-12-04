import { useCallback, useRef, useState } from "react"
import { Bird, Pin, Search, Send, X } from "lucide-react"
import {
  definePlugin, Empty, fmtDay, Loading, Markdown, notify, openFile, op,
  Panel, SidebarHeading, today, useBusy, useLive, type BlockCtx, type SidebarCtx,
} from "@vaultite"
import { AttachButton, fromMedia, MEDIA_CSS, MediaPreview, useAttach, withEmbeds, withoutEmbed } from "./media"

interface Chirp { id: string; date: string; time: string; text: string; tags: string[]; pinned: boolean; path: string }
interface Tag { tag: string; count: number }

const LINE = "var(--border)"

function groupByDate(chirps: Chirp[]): [string, Chirp[]][] {
  const groups = new Map<string, Chirp[]>()
  for (const c of chirps) {
    const key = c.pinned ? "pinned" : c.date
    const list = groups.get(key)
    if (list) list.push(c)
    else groups.set(key, [c])
  }
  return [...groups.entries()]
}

function dateLabel(date: string): string {
  if (date === "pinned") return "Pinned"
  const t = today()
  if (date === t) return "Today"
  const d = new Date(`${t}T12:00:00`)
  d.setDate(d.getDate() - 1)
  if (date === d.toISOString().slice(0, 10)) return "Yesterday"
  return fmtDay(date)
}

const nowTime = () => {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`
}

function CaptureInput({ onSent }: { onSent?: () => void }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const [text, setText] = useState("")
  const [busy, run] = useBusy()
  const { data: day } = useLive<{ path: string }>(`daily-notes/day?date=${today()}`)
  const from = day?.path ?? null
  const insert = useCallback((embeds: string) => { setText((t) => withEmbeds(t, embeds)); ref.current?.focus() }, [])
  const attach = useAttach(from, insert)

  const send = useCallback(() => {
    const t = text.trim()
    if (!t || attach.busy) return
    void run(async () => {
      await op("chirp.add", { text: t, date: today(), time: nowTime() })
      setText("")
      notify("Chirped")
      onSent?.()
      ref.current?.focus()
    })
  }, [text, run, onSent, attach.busy])

  const onKey = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); send() }
  }, [send])

  return (
    <div className="border-b border-border px-3 pb-3" {...attach.box}>
      <style>{MEDIA_CSS}</style>
      <div className="rounded-lg border border-input bg-background focus-within:border-ring">
        <textarea ref={ref} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey}
          placeholder="What's on your mind?" rows={Math.min(8, Math.max(2, text.split("\n").length))}
          className="block w-full resize-none bg-transparent px-3 pt-2 pb-1 text-[13px] leading-[1.5] text-foreground placeholder:text-muted-foreground focus:outline-none" />
        <div className="px-3"><MediaPreview text={text} from={from} onRemove={(m) => setText((t) => withoutEmbed(t, m))} /></div>
        <div className="flex items-center gap-1 px-1.5 pb-1.5">
          <AttachButton busy={attach.busy} disabled={!from} onFiles={(f) => void attach.add(f)} />
          <div className="flex-1" />
          <button type="button" disabled={busy || attach.busy || !text.trim()} onClick={send} aria-label="Chirp"
            className="grid size-7 cursor-pointer place-items-center rounded-md text-foreground transition-colors hover:bg-foreground/[0.06] disabled:cursor-default disabled:opacity-40">
            <Send className="size-4" />
          </button>
        </div>
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">{"\u2318"}+Enter to chirp. #tags inline, #pinned to pin. Paste or drop photos, audio, video and files.</p>
    </div>
  )
}

function ChirpEntry({ chirp, last }: { chirp: Chirp; last: boolean }) {
  const shown = chirp.text.replace(/(^|\s)#pinned\b/g, "").trim()
  const open = () => openFile(chirp.path)
  return (
    <div className="relative flex" style={{ paddingLeft: 28 }}>
      <div className="absolute top-0" style={{ left: 12, width: 1, backgroundColor: LINE, ...(last ? { height: 14 } : { bottom: 0 }) }} />
      <div className="absolute" style={{ left: 9, top: 11, width: 7, height: 7, borderRadius: "50%", backgroundColor: LINE }} />
      <div onClick={(e) => { if (!fromMedia(e)) open() }}
        className="mb-1 w-full min-w-0 cursor-pointer rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-foreground/[0.04]">
        <div className="mb-0.5 flex items-center gap-1.5 text-[11px] font-medium text-foreground tabular-nums">
          <button type="button" onClick={open} aria-label={`Open the daily note of ${fmtDay(chirp.date)}`} className="cursor-pointer hover:underline">{chirp.time}</button>
          {chirp.pinned && <span className="font-normal">{fmtDay(chirp.date)}</span>}
        </div>
        <div className="vt-media text-[13px] leading-[1.5]">
          <Markdown text={shown} from={chirp.path} />
        </div>
      </div>
    </div>
  )
}

function DateHeader({ date, first }: { date: string; first: boolean }) {
  return (
    <div className="relative flex items-center" style={{ paddingLeft: 28, minHeight: 32 }}>
      {!first && <div className="absolute top-0" style={{ left: 12, width: 1, height: "50%", backgroundColor: LINE }} />}
      <div className="absolute bottom-0" style={{ left: 12, width: 1, height: "50%", backgroundColor: LINE }} />
      <div className="absolute grid place-items-center"
        style={{ left: 5, top: "50%", transform: "translateY(-50%)", width: 15, height: 15, borderRadius: "50%", backgroundColor: "var(--primary)" }}>
        {date === "pinned"
          ? <Pin style={{ width: 8, height: 8, color: "var(--primary-foreground)" }} />
          : <Bird style={{ width: 9, height: 9, color: "var(--primary-foreground)" }} />}
      </div>
      <span className="text-[12px] font-semibold text-foreground">{dateLabel(date)}</span>
    </div>
  )
}

function Timeline({ chirps, error, retry }: { chirps: Chirp[] | undefined; error?: string; retry?: () => void }) {
  if (!chirps) return <Loading error={error} retry={retry} />
  if (!chirps.length) return <Empty className="px-3 py-6">No chirps yet. Write your first thought above.</Empty>
  const groups = groupByDate(chirps)
  return (
    <div className="px-2 py-2">
      <style>{MEDIA_CSS}</style>
      {groups.map(([date, items], gi) => (
        <div key={date}>
          <DateHeader date={date} first={gi === 0} />
          {items.map((c, ci) => <ChirpEntry key={c.id} chirp={c} last={gi === groups.length - 1 && ci === items.length - 1} />)}
        </div>
      ))}
    </div>
  )
}

function TagFilter({ tags, active, onPick }: { tags: Tag[]; active: string | null; onPick: (t: string | null) => void }) {
  if (!tags.length) return null
  return (
    <div className="flex flex-wrap gap-1 border-b border-border px-3 py-2">
      {active && (
        <button type="button" onClick={() => onPick(null)}
          className="flex cursor-pointer items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[11px] text-primary-foreground">
          #{active} <X className="size-3" />
        </button>
      )}
      {tags.filter((t) => t.tag !== active).slice(0, 12).map((t) => (
        <button key={t.tag} type="button" onClick={() => onPick(t.tag)}
          className="cursor-pointer rounded-full bg-foreground/[0.06] px-2 py-0.5 text-[11px] text-foreground hover:bg-foreground/[0.1]">
          #{t.tag} <span className="tabular-nums">{t.count}</span>
        </button>
      ))}
    </div>
  )
}

function feedRoute(limit: number, tag: string | null | undefined, search?: string) {
  const q = new URLSearchParams()
  q.set("limit", String(limit))
  if (tag) q.set("tag", tag)
  if (search?.trim()) q.set("search", search.trim())
  return `chirp/feed?${q}`
}

function ChirpPanel({ open }: SidebarCtx) {
  const [tag, setTag] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [searching, setSearching] = useState(false)
  const { data: chirps, error, retry } = useLive<Chirp[]>(feedRoute(50, tag, search), undefined, true)
  const { data: tags } = useLive<Tag[]>("chirp/tags", undefined, true)
  if (!open) return null
  return (
    <div className="flex h-full flex-col" data-chirp-panel>
      <CaptureInput onSent={retry} />
      <div className="flex items-center gap-1 border-b border-border px-3 py-1.5">
        <SidebarHeading title={tag ? `#${tag}` : "Timeline"} open />
        <div className="flex-1" />
        <button type="button" onClick={() => setSearching(!searching)} aria-label="Search chirps"
          className="grid size-7 cursor-pointer place-items-center rounded-md text-foreground hover:bg-foreground/[0.06]">
          <Search className="size-3.5" />
        </button>
      </div>
      {searching && (
        <div className="border-b border-border px-3 py-2">
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search chirps"
            className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-[13px] placeholder:text-muted-foreground focus:border-ring focus:outline-none" />
        </div>
      )}
      <TagFilter tags={tags ?? []} active={tag} onPick={setTag} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Timeline chirps={chirps} error={error} retry={retry} />
      </div>
    </div>
  )
}

function TimelineBlock({ options }: BlockCtx) {
  const tag = typeof options.tag === "string" ? options.tag : undefined
  const { data: chirps, error, retry } = useLive<Chirp[]>(feedRoute(Number(options.limit) || 20, tag), undefined, true)
  return (
    <Panel title={`Chirps${tag ? ` #${tag}` : ""}`} icon={Bird}>
      {options.compose !== false && <div className="pt-1"><CaptureInput onSent={retry} /></div>}
      <Timeline chirps={chirps} error={error} retry={retry} />
    </Panel>
  )
}

function ChirpFeedView() {
  const [tag, setTag] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const { data: chirps, error, retry } = useLive<Chirp[]>(feedRoute(100, tag, search), undefined, true)
  const { data: tags } = useLive<Tag[]>("chirp/tags", undefined, true)
  return (
    <div className="mx-auto max-w-xl pb-10">
      <h1 className="mb-4 text-[22px] leading-[28px] font-bold">Chirps</h1>
      <CaptureInput onSent={retry} />
      <div className="mt-3"><TagFilter tags={tags ?? []} active={tag} onPick={setTag} /></div>
      <div className="py-2">
        <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search chirps"
          className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-[13px] placeholder:text-muted-foreground focus:border-ring focus:outline-none" />
      </div>
      <Timeline chirps={chirps} error={error} retry={retry} />
    </div>
  )
}

export default definePlugin({
  blocks: { timeline: (ctx) => <TimelineBlock {...ctx} /> },
  commands: [{
    id: "chirp:capture", name: "New chirp", icon: "bird", label: "Chirp",
    run: () => {
      const el = document.querySelector<HTMLTextAreaElement>("[data-chirp-panel] textarea")
      if (el) { el.focus(); return }
      notify("Open the Chirp panel in the sidebar to write a chirp")
    },
  }],
  sidebar: {
    chirp: {
      title: "Chirp", names: ["chirp", "chirps", "quick capture", "thoughts", "timeline"],
      sort: 36, hidden: true, view: "chirp-feed", flyout: { icon: Bird, width: 340 },
      render: (ctx) => <ChirpPanel {...ctx} />,
    },
  },
  views: {
    "chirp-feed": { icon: Bird, title: () => "Chirps", render: () => <ChirpFeedView /> },
  },
})
