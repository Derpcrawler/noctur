// Noctur: a small file a cache of the main process keeps itself in (the delay cache, the Proxy IP
// cache). A change is written SAVE_DELAY_MS later; a change while a write is pending joins it, so
// that is also the shortest time between two writes of one file. A write goes to a temporary file
// that is then renamed over the old one, so a crash mid-write leaves the old file whole. On quit,
// saveKeptFilesNow writes every file that has a write pending.
import { rename, writeFile } from 'fs/promises'
import { renameSync, writeFileSync } from 'fs'

/** How long after a change a file is written. */
export const SAVE_DELAY_MS = 10_000

export interface SavedFile {
  /** Names the file; nothing is written before this. */
  use: (path: string) => void
  /** The content changed: a write is due. */
  changed: () => void
  /** Writes now, when a file was named and a write is due. */
  saveNow: () => void
}

const all: SavedFile[] = []

/** A file whose content `serialize` gives. */
export function savedFile(serialize: () => string): SavedFile {
  let file: string | null = null
  let timer: NodeJS.Timeout | null = null
  const saved: SavedFile = {
    use: (path) => {
      file = path
    },
    changed: () => {
      if (!file || timer) return
      timer = setTimeout(() => {
        timer = null
        const target = file
        if (!target) return
        const tmp = `${target}.tmp`
        writeFile(tmp, serialize(), { encoding: 'utf-8', mode: 0o600 })
          .then(() => rename(tmp, target))
          .catch(() => {
            // The next change or the quit writes it again.
          })
      }, SAVE_DELAY_MS)
    },
    saveNow: () => {
      if (!file || !timer) return
      clearTimeout(timer)
      timer = null
      const tmp = `${file}.tmp`
      try {
        writeFileSync(tmp, serialize(), { encoding: 'utf-8', mode: 0o600 })
        renameSync(tmp, file)
      } catch {
        // Quitting goes on; the file keeps its last good version.
      }
    }
  }
  all.push(saved)
  return saved
}

/** Writes every kept file that has a write pending (on quit). */
export function saveKeptFilesNow(): void {
  for (const saved of all) saved.saveNow()
}
