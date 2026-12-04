## Chirps (lines in the daily notes)
A chirp is one short thought, kept in that day's daily note as a timed list item under its heading (`## Chirps`, or
the heading Chirp's settings name), in the order they were written:

```
## Chirps

- 09:12 Coffee first, then the roof estimate
- 14:32 Idea: try the feed with virtual scroll #dev
  a second line of the same chirp, indented two spaces
- 21:10 Still the best diary timeline #pinned
```

- Post one with `chirp.add` (`vau chirp "text"`): it makes the daily note when there's none and adds the line at the
  end of the heading's section (the heading at the end of the note when it isn't there). Never write chirps by hand
  into a note an agent is editing; read them with `chirp.list`.
- Media goes in the text as embeds: the vault's files as `![[Photo.jpg]]` (images, audio, video, PDFs: whatever the
  app shows; put them in the attachment folder first) and the web's as `![](https://...)`, on a line of their own.
- Tags are `#tags` in the text. `#pinned` keeps a chirp at the top of the timeline.
- To change or remove a chirp, edit its line in the daily note (`vau edit`).
- The timeline block: a fence ```` ```block-timeline ```` with options inside as YAML (`limit: 20`, `tag: work`,
  `compose: false` to leave out the box for writing one), closed by ```` ``` ````.
