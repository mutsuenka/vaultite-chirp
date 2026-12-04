import { bullets, OpError, Plugin, section, today } from "@vaultite/core/plugins.ts"
import { type Item, readText, str } from "@vaultite/core/vault.ts"

export const plugin = new Plugin(import.meta.url)

interface Chirp { id: string; date: string; time: string; text: string; tags: string[]; pinned: boolean; path: string }

const TIME = /^\d\d:\d\d$/
const DATE = /^\d{4}-\d\d-\d\d$/
const ENTRY = /^[-*] (\d{1,2}:\d\d)\s+(.*)$/
const TAG = /(?:^|\s)#([\p{L}][\p{L}\p{N}_/-]*)/gu

const headingName = () => str(plugin.settings({}).heading).replace(/^#+\s*/, "").trim() || "Chirps"
const tagsIn = (text: string) => [...new Set([...text.matchAll(TAG)].map((m) => m[1]))]

/** The lines under the heading `<name>` (any level), up to the next heading of any level. */
function sectionRange(lines: string[], name: string): { start: number; end: number } | null {
  const want = name.toLowerCase()
  for (let i = 0; i < lines.length; i++) {
    const h = /^#{1,6}\s+(.*?)\s*#*\s*$/.exec(lines[i])
    if (!h || h[1].toLowerCase() !== want) continue
    let end = i + 1
    while (end < lines.length && !/^#{1,6}\s/.test(lines[end])) end++
    return { start: i, end }
  }
  return null
}

function chirpsIn(body: string, date: string, path: string, name: string): Chirp[] {
  const lines = body.split("\n")
  const range = sectionRange(lines, name)
  if (!range) return []
  const out: Chirp[] = []
  let cur: { time: string; lines: string[] } | null = null
  const flush = () => {
    if (!cur) return
    const text = cur.lines.join("\n").trim()
    if (text) {
      const tags = tagsIn(text)
      const time = cur.time.padStart(5, "0")
      out.push({ id: `${date}T${time}#${out.length}`, date, time, text, tags, pinned: tags.includes("pinned"), path })
    }
    cur = null
  }
  for (const line of lines.slice(range.start + 1, range.end)) {
    const m = ENTRY.exec(line)
    if (m) { flush(); cur = { time: m[1], lines: [m[2]] }; continue }
    if (cur && /^(\s{2,}|\t)/.test(line)) { cur.lines.push(line.replace(/^(\s{2}|\t)/, "")); continue }
    if (cur && !line.trim()) { cur.lines.push(""); continue }
    flush()
  }
  flush()
  return out
}

let cache: { version: number; name: string; list: Chirp[] } | null = null
function allChirps(): Chirp[] {
  const name = headingName()
  if (cache && cache.version === plugin.vault.version && cache.name === name) return cache.list
  const list: Chirp[] = []
  for (const d of plugin.vault.items("days")) {
    const date = str(d.date)
    if (!DATE.test(date)) continue
    list.push(...chirpsIn(str(d.body), date, `${d.id}.md`, name))
  }
  list.sort((a, b) => (a.date === b.date ? (a.time === b.time ? b.id.localeCompare(a.id) : b.time.localeCompare(a.time)) : b.date.localeCompare(a.date)))
  cache = { version: plugin.vault.version, name, list }
  return list
}

interface Query { tag?: string; from?: string; to?: string; search?: string; limit?: number; pinnedFirst?: boolean }
function query(q: Query): Chirp[] {
  let out = allChirps()
  if (q.tag) out = out.filter((c) => c.tags.includes(q.tag!))
  if (q.from) out = out.filter((c) => c.date >= q.from!)
  if (q.to) out = out.filter((c) => c.date <= q.to!)
  if (q.search) {
    const s = q.search.toLowerCase()
    out = out.filter((c) => c.text.toLowerCase().includes(s))
  }
  if (q.pinnedFirst) out = [...out.filter((c) => c.pinned), ...out.filter((c) => !c.pinned)]
  return out.slice(0, q.limit || 50)
}

plugin.route("GET", "chirp/feed", (req) => {
  const q = req.query
  return query({ tag: q.tag, from: q.from, to: q.to, search: q.search, limit: Number(q.limit) || 50, pinnedFirst: q.pinned !== "false" })
})

plugin.route("GET", "chirp/tags", () => {
  const tags = new Map<string, number>()
  for (const c of allChirps()) for (const t of c.tags) tags.set(t, (tags.get(t) ?? 0) + 1)
  return [...tags.entries()].sort((a, b) => b[1] - a[1]).map(([tag, count]) => ({ tag, count }))
})

/** The note's text with the entry added at the end of its section, the section made at the end when there's none. */
function withEntry(text: string, entry: string, name: string): string {
  const lines = text.split("\n")
  const range = sectionRange(lines, name)
  if (!range) {
    const head = text.replace(/\s+$/, "")
    return `${head}${head ? "\n\n" : ""}## ${name}\n\n${entry}\n`
  }
  let at = range.end
  while (at > range.start + 1 && !lines[at - 1].trim()) at--
  const before = lines.slice(0, at)
  const after = lines.slice(at)
  const gap = at === range.start + 1 ? [""] : []
  const tail = after.length && after.some((l) => l.trim()) ? ["", ...after.slice(after.findIndex((l) => l.trim()))] : [""]
  return [...before, ...gap, entry, ...tail].join("\n")
}

plugin.op({
  id: "chirp.add",
  cli: "chirp",
  mcp: "add_chirp",
  summary: "Post a short thought as a chirp: a timed line under the Chirps heading of that day's daily note.",
  help: `A chirp is one short thought, written into the day's daily note as "- HH:mm text" under its heading (Chirps;
Chirp's settings name it). The daily note is made when there's none. Tags go in the text as #tags; #pinned keeps one at
the top of the timeline. Media goes in as embeds on their own line: the vault's files as ![[Photo.jpg]] (images, audio,
video, PDFs), the web's as ![](https://...). Date and time default to now.

  vau chirp "Idea: try the feed with virtual scroll"
  vau chirp "Meeting with Alice went well #work"
  vau chirp "Read later: https://example.com" --tags reading`,
  kind: "write",
  params: {
    text: { type: "string", required: true, description: "the chirp's text (Markdown)" },
    tags: { type: "string", description: "comma-separated tags, added to the text as #tags" },
    date: { type: "string", format: "date", description: "YYYY-MM-DD, the user's local date (default today)" },
    time: { type: "string", description: "HH:mm, the user's local time (default now)" },
  },
  args: ["text"],
  run: async (p, ctx) => {
    let text = str(p.text).trim()
    if (!text) throw new OpError("say what to chirp with `text`")
    const have = tagsIn(text)
    const extra = str(p.tags).split(",").map((t) => t.trim().replace(/^#/, "")).filter((t) => t && !have.includes(t))
    if (extra.length) text += ` ${extra.map((t) => `#${t}`).join(" ")}`
    const date = str(p.date) || today()
    if (!DATE.test(date)) throw new OpError("`date` is YYYY-MM-DD")
    const now = new Date()
    const time = str(p.time) || `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
    if (!TIME.test(time)) throw new OpError("`time` is HH:mm")
    const note = await ctx.op("daily-note.open", { date }) as { path: string }
    const entry = `- ${time} ${text.split("\n").map((l, i) => (i && l ? `  ${l}` : l)).join("\n")}`
    const cur = readText(plugin.vault.abs(note.path))
    await ctx.api("PUT", "file", { path: note.path, text: withEntry(cur, entry, headingName()), base: cur })
    return { path: note.path, date, time, tags: tagsIn(text) }
  },
  text: (r) => `Chirped at ${r.time} in ${r.path}.${r.tags.length ? ` Tags: ${r.tags.join(", ")}.` : ""}`,
  did: (p) => ({ action: "edit", text: `Chirp: ${str(p.text).slice(0, 80)}${str(p.text).length > 80 ? "..." : ""}` }),
})

plugin.op({
  id: "chirp.list",
  cli: "chirp list",
  mcp: "list_chirps",
  summary: "Recent chirps, newest first, from the daily notes; by tag, dates or text.",
  help: `  vau chirp list
  vau chirp list --tag work --limit 10
  vau chirp list --from 2026-11-01 --to 2026-11-30`,
  kind: "read",
  params: {
    tag: { type: "string", description: "only chirps with this tag" },
    from: { type: "string", format: "date", description: "earliest date (YYYY-MM-DD)" },
    to: { type: "string", format: "date", description: "latest date (YYYY-MM-DD)" },
    search: { type: "string", description: "text to look for" },
    limit: { type: "number", description: "how many (default 20)" },
  },
  run: (p) => {
    const chirps = query({ tag: p.tag, from: p.from, to: p.to, search: p.search, limit: p.limit || 20 })
    return { chirps: chirps.map(({ date, time, text, tags, path }) => ({ date, time, text, tags, path })), count: chirps.length }
  },
  text: (r) => (r.count ? bullets(r.chirps.map((c: Item) => `${c.date} ${c.time}: ${str(c.text).split("\n")[0]}`)) : "No chirps found."),
})

plugin.block("timeline", (ctx) => {
  const tag = typeof ctx.options.tag === "string" && ctx.options.tag ? ctx.options.tag : undefined
  const chirps = query({ tag, limit: Number(ctx.options.limit) || 20, pinnedFirst: true })
  ctx.source([...new Set(chirps.map((c) => c.path))])
  const title = `Chirps${tag ? ` #${tag}` : ""}`
  if (!chirps.length) return section(title, "_No chirps yet (`vau chirp \"a thought\"` posts one)._")
  return section(title, bullets(chirps.map((c) => `${c.date} ${c.time}${c.pinned ? " (pinned)" : ""}: ${c.text.split("\n")[0]}`)))
})
