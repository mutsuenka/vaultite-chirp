import { useCallback, useRef, useState } from "react"
import { FileText, Film, ImageIcon, Loader2, Music, Paperclip, X } from "lucide-react"
import { getStore, Markdown, notifyError, pasteAttachments } from "@vaultite"

/** Embeds and images in Markdown: `![[file]]` (any file the app can show: images, audio, video, PDFs, notes) and `![](url)`. */
const EMBED = /!\[\[[^\]\n]+\]\]|!\[[^\]\n]*\]\([^)\n]+\)/g

export const embedsIn = (text: string) => text.match(EMBED) ?? []

/** Media in a feed: kept to a sensible size, rounded, and a click on it (or a link, a player) never opens the card. */
export const MEDIA_CSS = `
.vt-media img { max-width: 100%; max-height: 360px; width: auto; height: auto; border-radius: 10px; }
.vt-media video, .vt-media iframe { max-width: 100%; border-radius: 10px; }
.vt-media audio { width: 100%; }
.vt-media .md-embed, .vt-media [data-embed] { display: block; margin-top: 6px; max-height: 480px; overflow: auto; border-radius: 10px; }
.vt-preview img { max-height: 96px; width: auto; border-radius: 8px; }
.vt-preview video { max-height: 120px; border-radius: 8px; }
.vt-preview .md-embed, .vt-preview [data-embed] { display: block; max-height: 140px; overflow: hidden; border-radius: 8px; }
`

const INTERACTIVE = "a, button, input, textarea, select, video, audio, iframe, img, [data-embed], .md-embed, [data-wiki], [data-tag], [data-url]"
export const fromMedia = (e: React.MouseEvent) => e.target instanceof Element && !!e.target.closest(INTERACTIVE)

/** Files attached while writing: saved as the note `from`'s attachments (the vault's attachment folder), answered as
 *  embeds to put in the text. */
export function useAttach(from: string | null, insert: (embeds: string) => void) {
  const [busy, setBusy] = useState(false)
  const add = useCallback(async (files: File[]) => {
    const s = getStore()
    if (!files.length || !s || !from) return
    setBusy(true)
    try { insert(await pasteAttachments(s, from, files)) } catch (e) { notifyError(e, "Couldn't attach it") }
    setBusy(false)
  }, [from, insert])

  const onPaste = useCallback((e: React.ClipboardEvent) => {
    const files = [...e.clipboardData.files]
    if (!files.length) return
    e.preventDefault()
    void add(files)
  }, [add])

  const onDragOver = useCallback((e: React.DragEvent) => {
    if ([...e.dataTransfer.types].some((t) => t === "Files" || t === "text/uri-list")) { e.preventDefault(); e.dataTransfer.dropEffect = "copy" }
  }, [])

  const onDrop = useCallback((e: React.DragEvent) => {
    const files = [...e.dataTransfer.files]
    if (files.length) { e.preventDefault(); void add(files); return }
    const urls = e.dataTransfer.getData("text/uri-list").split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))
    if (!urls.length) return
    e.preventDefault()
    insert(urls.map((u) => (/\.(png|jpe?g|gif|webp|avif|svg)(\?|$)/i.test(u) ? `![](${u})` : u)).join("\n"))
  }, [add, insert])

  // data-file-drop: the pane under it leaves files dropped here to us, rather than putting them in its own note.
  return { busy, add, box: { onPaste, onDragOver, onDrop, "data-file-drop": "" } }
}

export function AttachButton({ busy, disabled, onFiles }: { busy: boolean; disabled?: boolean; onFiles: (files: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <input ref={input} type="file" multiple hidden onChange={(e) => { onFiles([...(e.target.files ?? [])]); e.target.value = "" }} />
      <button type="button" disabled={busy || disabled} onClick={() => input.current?.click()} aria-label="Attach photos, audio, video or files" data-tip="Attach"
        className="grid size-7 cursor-pointer place-items-center rounded-md text-foreground transition-colors hover:bg-foreground/[0.06] disabled:cursor-default disabled:opacity-40">
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Paperclip className="size-4" />}
      </button>
    </>
  )
}

const IMAGE = /\.(png|jpe?g|gif|webp|avif|svg|bmp|heic|heif|tiff?)$/i
const AUDIO = /\.(mp3|m4a|wav|ogg|oga|flac|aac|opus|webm)$/i
const VIDEO = /\.(mp4|m4v|mov|webm|mkv|ogv)$/i
const targetOf = (embed: string) => (/^!\[\[([^\]|#]+)/.exec(embed)?.[1] ?? /\(([^)\s]+)/.exec(embed)?.[1] ?? "").trim()

/** What's attached so far, drawn small under the box: images as thumbnails, other files as chips (players and
 *  documents draw in the feed, not while writing). Each can be taken out again. */
export function MediaPreview({ text, from, onRemove }: { text: string; from: string | null; onRemove: (embed: string) => void }) {
  const embeds = embedsIn(text)
  if (!embeds.length || !from) return null
  return (
    <div className="vt-preview mt-2 flex flex-wrap items-start gap-2">
      {embeds.map((m, i) => {
        const target = targetOf(m), name = target.split("/").pop() ?? target
        const Icon = AUDIO.test(name) && !VIDEO.test(name) ? Music : VIDEO.test(name) ? Film : IMAGE.test(name) ? ImageIcon : FileText
        return (
          <div key={`${i}-${m}`} className="relative max-w-[200px]">
            {IMAGE.test(name)
              ? <Markdown text={m} from={from} />
              : (
                <div className="flex max-w-[200px] items-center gap-1.5 rounded-md bg-foreground/[0.06] py-1 pr-6 pl-2 text-[12px] text-foreground">
                  <Icon className="size-3.5 shrink-0" /><span className="truncate">{name}</span>
                </div>
              )}
            <button type="button" onClick={() => onRemove(m)} aria-label={`Remove ${name}`}
              className="absolute top-1 right-1 grid size-5 cursor-pointer place-items-center rounded-full bg-background text-foreground shadow-sm">
              <X className="size-3" />
            </button>
          </div>
        )
      })}
    </div>
  )
}

/** Text without one embed (its line, when it had one to itself). */
export const withoutEmbed = (text: string, embed: string) =>
  text.split("\n").map((l) => (l.trim() === embed ? null : l.replace(embed, "").replace(/\s+$/, ""))).filter((l) => l !== null).join("\n")

/** Text with an embed added on its own line. */
export const withEmbeds = (text: string, embeds: string) => (text.trim() ? `${text.replace(/\s+$/, "")}\n${embeds}` : embeds)
