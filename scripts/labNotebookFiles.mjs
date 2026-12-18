import { createHash, randomUUID } from 'node:crypto'
import { lstat, mkdir, open, readFile, readdir, rename, rmdir, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { LAB_NOTE_NAMES, isDiskNote, isNotebookImageFile, noteImages, renderLabMarkdown } from '../src/lib/labNotebookFile.ts'

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')

function fail(status, message) {
  throw Object.assign(new Error(message), { status })
}

async function exists(path, directory = false) {
  let stat
  try { stat = await lstat(path) }
  catch (error) { if (error.code === 'ENOENT') return false; throw error }
  if (directory ? !stat.isDirectory() : !stat.isFile() || stat.nlink !== 1) fail(500, 'Unsafe notebook path')
  return true
}

async function readSnapshot(directory, lab) {
  if (!Object.hasOwn(LAB_NOTE_NAMES, lab)) fail(400, 'Unknown lab')
  const path = join(directory, 'notebook.json')
  if (!await exists(directory, true) || !await exists(path)) {
    return { revision: null, note: null, imageHashes: {}, lastImageNumber: 0 }
  }
  const bytes = await readFile(path)
  let data
  try { data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) }
  catch { fail(500, 'Invalid notebook.json') }
  if (data?.version !== 1 || data.lab !== lab || !isDiskNote(data.note)) fail(500, 'Invalid notebook.json')
  const { imageHashes = {}, lastImageNumber = 0 } = data
  if (!imageHashes || typeof imageHashes !== 'object' || Array.isArray(imageHashes) ||
      Object.entries(imageHashes).some(([file, hash]) => !isNotebookImageFile(file) || !/^[a-f0-9]{64}$/.test(hash)) ||
      !Number.isSafeInteger(lastImageNumber) || lastImageNumber < 0) fail(500, 'Invalid notebook image metadata')
  return { revision: sha256(bytes), note: data.note, imageHashes, lastImageNumber }
}

export async function readLabNotebook(directory, lab) {
  const { revision, note } = await readSnapshot(directory, lab)
  return { revision, note }
}

function imageExtension(bytes) {
  if (bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'png'
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'jpg'
  if (bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') return 'webp'
  if (['GIF87a', 'GIF89a'].includes(bytes.toString('latin1', 0, 6))) return 'gif'
}

export async function readLabNotebookImage(directory, lab, file) {
  if (!isNotebookImageFile(file)) fail(400, 'Invalid image path')
  const { note, imageHashes } = await readSnapshot(directory, lab)
  const path = join(directory, file)
  if (!note || !noteImages(note).some(image => image.file === file) ||
      !await exists(join(directory, 'images'), true) || !await exists(path)) fail(404, 'Image not found')
  const bytes = await readFile(path)
  const ext = imageExtension(bytes)
  if (!ext || !file.endsWith('.' + ext) || (imageHashes[file] && imageHashes[file] !== sha256(bytes))) {
    fail(500, 'Invalid notebook image')
  }
  return { bytes, type: ext === 'jpg' ? 'image/jpeg' : 'image/' + ext }
}

// A lock per document serializes revision checks and commits across Vite processes.
// Only remove a dead writer's unique marker, never a new writer's lock.
async function acquireLock(directory) {
  const lock = join(directory, '.notebook.lock')
  try { await mkdir(lock) }
  catch (error) {
    if (error.code !== 'EEXIST') throw error
    if (await exists(lock, true)) {
      const [owner] = await readdir(lock)
      if (/^\d+-[a-f0-9-]{36}$/.test(owner)) {
        try { process.kill(Number.parseInt(owner, 10), 0) }
        catch (probe) {
          if (probe.code === 'ESRCH') {
            await unlink(join(lock, owner))
            await rmdir(lock)
            return acquireLock(directory)
          }
        }
      }
    }
    fail(409, 'Notebook is being saved')
  }
  const marker = join(lock, process.pid + '-' + randomUUID())
  try { await writeFile(marker, '', { flag: 'wx' }) }
  catch (error) { await rmdir(lock); throw error }
  return async () => { await unlink(marker); await rmdir(lock) }
}

async function createFile(path, bytes, created) {
  const handle = await open(path, 'wx')
  created.add(path)
  try { await handle.writeFile(bytes) }
  finally { await handle.close() }
}

async function saveImages(directory, previous, note, uploads, created) {
  const oldFiles = new Map(previous.note ? noteImages(previous.note).map(image => [image.file, image]) : [])
  const images = noteImages(note)
  const folder = join(directory, 'images')
  const hasFolder = await exists(folder, true)
  const hashes = {}
  const pending = new Map()
  for (const image of images) {
    if (!image.file) pending.set(image.id, null)
    else if (!Object.hasOwn(hashes, image.file)) {
      const old = oldFiles.get(image.file)
      if (!old || old.name !== image.name || old.width !== image.width || old.height !== image.height) {
        fail(400, 'Unknown notebook image')
      }
      if (!hasFolder || !await exists(join(directory, image.file))) fail(500, 'Missing notebook image')
      oldFiles.delete(image.file)
      hashes[image.file] = previous.imageHashes[image.file]
    }
  }
  if (pending.size !== uploads.length) fail(400, 'Missing or unused image upload')
  // Deleted files may still appear in another tab's draft. Never reuse their numbers.
  let index = previous.lastImageNumber
  if (pending.size) {
    if (!hasFolder) await mkdir(folder)
    for (const filename of await readdir(folder)) {
      if (isNotebookImageFile('images/' + filename)) index = Math.max(index, Number.parseInt(filename, 10))
    }
    for (const upload of uploads) {
      if (pending.get(upload?.id) !== null || typeof upload.data !== 'string') fail(400, 'Invalid image upload')
      const bytes = Buffer.from(upload.data, 'base64')
      const ext = imageExtension(bytes)
      if (!ext || bytes.toString('base64') !== upload.data) fail(400, 'Invalid image data')
      const file = 'images/' + String(++index).padStart(3, '0') + '.' + ext
      await createFile(join(directory, file), bytes, created)
      hashes[file] = sha256(bytes)
      pending.set(upload.id, file)
    }
    for (const image of images) image.file ??= pending.get(image.id)
  }
  return { imageHashes: hashes, lastImageNumber: index, oldFiles: oldFiles.keys() }
}

async function removeUnusedImages(directory, oldFiles, hashes) {
  for (const file of oldFiles) {
    const path = join(directory, file)
    try {
      if (hashes[file] && await exists(join(directory, 'images'), true) && await exists(path)
          && hashes[file] === sha256(await readFile(path))) await unlink(path)
    } catch { /* A locked or externally modified file must not invalidate a committed save. */ }
  }
}

export async function writeLabNotebook(directory, lab, payload, kind = 'notebook') {
  if (!Object.hasOwn(LAB_NOTE_NAMES, lab) || !isDiskNote(payload?.note, true) || !Array.isArray(payload.images)
      || (payload.revision !== null && typeof payload.revision !== 'string')) fail(400, 'Invalid notebook request')
  const note = structuredClone(payload.note)
  if (!await exists(directory, true)) await mkdir(directory, { recursive: true })
  const unlock = await acquireLock(directory)
  const created = new Set()
  try {
    const previous = await readSnapshot(directory, lab)
    if (previous.revision !== payload.revision) fail(409, 'Notebook changed since last read')
    const markdown = join(directory, 'notebook.md')
    const oldMarkdown = await exists(markdown) ? await readFile(markdown) : null
    if (!previous.note && oldMarkdown) fail(500, 'Missing notebook.json')
    const { imageHashes, lastImageNumber, oldFiles } = await saveImages(directory, previous, note, payload.images, created)
    if (!isDiskNote(note)) fail(400, 'Invalid notebook images')
    const json = JSON.stringify({ version: 1, lab, note, imageHashes, lastImageNumber }, null, 2) + '\n'
    const temporary = join(directory, '.notebook-' + randomUUID())
    const jsonTemp = temporary + '.json'
    const mdTemp = temporary + '.md'
    await createFile(jsonTemp, json, created)
    await createFile(mdTemp, renderLabMarkdown(lab, note, kind), created)
    // JSON is authoritative. Publish it only once all referenced files are ready.
    await rename(mdTemp, markdown)
    try { await rename(jsonTemp, join(directory, 'notebook.json')) }
    catch (error) {
      if (oldMarkdown) {
        await createFile(mdTemp, oldMarkdown, created)
        await rename(mdTemp, markdown)
      } else await unlink(markdown)
      throw error
    }
    created.clear()
    await removeUnusedImages(directory, oldFiles, previous.imageHashes)
    return { revision: sha256(json), note }
  } finally {
    for (const file of created) await unlink(file).catch(() => {})
    await unlock()
  }
}
