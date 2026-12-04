# Chirp

Short thoughts on a timeline, like a personal social media, for [Vaultite](https://github.com/Vaultite/vaultite).

![](image.bmp)

Each chirp is a timed line in that day's daily note, so your thoughts stay plain Markdown next to the rest of your day.

<!-- Screenshot: add one here, e.g. ![Chirp timeline](screenshot.png) -->

## Features

- A timeline of your chirps, newest first, with `#pinned` ones on top
- A box to write a chirp right above the timeline
- Tags (`#work`, `#idea`) to filter the timeline
- Images, audio, video and PDFs: attach with the paperclip, paste, or drop them in
- A sidebar panel for quick capture, and a `vau chirp` command for the terminal and agents

## Install

Chirp needs the core **Daily notes** plugin.

1. Copy this repository's files into `<your vault>/.vaultite/plugins/chirp/`.
2. Turn Chirp on in Vaultite and allow it (or run `vau plugin on chirp` and `vau plugin allow chirp`).
3. A **Chirps** dashboard appears in `Dashboards/`.

## How chirps are stored

Chirps go under a heading in that day's daily note, one timed list item each, in the order they were written:

```markdown
## Chirps

- 09:12 Coffee first, then the roof estimate
- 14:32 Idea: try the feed with virtual scroll #dev
    a second line of the same chirp, indented two spaces
    ![[Pasted image 20261204.png]]
- 21:10 Still the best diary timeline #pinned
```

- The daily note is made when there's none. A new chirp goes at the end of the heading's section; the heading is
  added at the end of the note when it isn't there.
- To change or remove a chirp, edit its line in the daily note.
- The heading is a setting (**Heading**, default `Chirps`).

## The timeline block

Put a timeline in any page:

````markdown
```block-timeline
limit: 20
tag: work
compose: false
```
````

| Option    | Default | What it does                                   |
| --------- | ------- | ---------------------------------------------- |
| `limit`   | `20`    | how many chirps to show (1 to 200)             |
| `tag`     |         | only chirps with this tag                      |
| `compose` | `true`  | show a box to write a new chirp above the list |

## Command line

```
vau chirp "Idea: try the feed with virtual scroll"
vau chirp "Read later: https://example.com" --tags reading
vau chirp list --tag work --limit 10
vau chirp list --from 2026-11-01 --to 2026-11-30
```

Agents get the same as `chirp.add` and `chirp.list` (MCP: `add_chirp`, `list_chirps`).

## Privacy

Chirp reads and writes only your daily notes and the vault's attachment folder. It makes no network requests, runs
no shell commands and touches nothing outside the vault. (A web embed like `![](https://...)` in a chirp is loaded by
the app, as in any note.)

## License

[MIT](LICENSE)
