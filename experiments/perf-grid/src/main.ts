import { createAitopoDriver } from './engines/aitopo.ts'
import { createLeaferDriver } from './engines/leafer.ts'
import { createTwaverDriver, loadTwaver } from './engines/twaver.ts'
import type { EngineDriver, EngineId } from './engines/types.ts'
import { startFps } from './fps.ts'
import { GRID_SIZES } from './scenario.ts'

const view = mustEl('#view')
const hud = mustEl('#hud')
const fpsEl = mustEl('#fps')
const rowsSelect = mustEl('#rows') as HTMLSelectElement
const colsSelect = mustEl('#cols') as HTMLSelectElement
const withLinksChk = mustEl('#with-links') as HTMLInputElement
const createBtn = mustEl('#create') as HTMLButtonElement
const clearBtn = mustEl('#clear') as HTMLButtonElement
const tabs = mustEl('#engine-tabs')
withLinksChk.checked = false

startFps(fps => {
  fpsEl.innerHTML = `<span>FPS · ${current?.label ?? '—'}</span>${fps}`
})

for (const size of GRID_SIZES) {
  rowsSelect.appendChild(option(size, size === '100'))
  colsSelect.appendChild(option(size, size === '100'))
}

const drivers: Record<EngineId, EngineDriver> = {
  aitopo: createAitopoDriver(),
  twaver: createTwaverDriver(),
  leafer: createLeaferDriver(),
}

let current: EngineDriver | null = null
let twaverAvailable: boolean | null = null

function option(value: string, selected = false): HTMLOptionElement {
  const o = document.createElement('option')
  o.value = value
  o.textContent = value
  o.selected = selected
  return o
}

function mustEl(sel: string): HTMLElement {
  const el = document.querySelector(sel)
  if (!(el instanceof HTMLElement)) throw new Error(`${sel} missing`)
  return el
}

function nextPaint(): Promise<number> {
  const t0 = performance.now()
  return new Promise(resolve => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        resolve(performance.now() - t0)
      })
    })
  })
}

function renderHud(lines: {
  engine: string
  createMs?: number
  paintMs?: number
  nodes?: number
  links?: number
  note?: string
}): void {
  const parts = [
    `<strong>${lines.engine}</strong>`,
    lines.createMs !== undefined ? `create ${lines.createMs.toFixed(1)} ms` : null,
    lines.paintMs !== undefined ? `paint ${lines.paintMs.toFixed(1)} ms` : null,
    lines.nodes !== undefined ? `nodes ${lines.nodes}` : null,
    lines.links !== undefined ? `links ${lines.links}` : null,
  ].filter(Boolean)
  hud.innerHTML = `${parts.join(' · ')}${lines.note ? `<br/><span>${lines.note}</span>` : ''}`
}

async function switchEngine(id: EngineId): Promise<void> {
  if (id === 'twaver' && twaverAvailable === false) {
    renderHud({
      engine: 'twaver',
      note: 'twaver.js not found. Set TWAVER_JS or place SDK at default path.',
    })
    return
  }

  current?.destroy()
  current = null
  view.replaceChildren()

  for (const btn of tabs.querySelectorAll('button')) {
    btn.classList.toggle('active', btn.getAttribute('data-engine') === id)
  }

  const driver = drivers[id]
  try {
    await driver.mount(view)
    current = driver
    renderHud({
      engine: driver.label,
      note: 'Choose Row/Column, then Create. Clear empties the scene.',
    })
  } catch (err) {
    if (id === 'twaver') twaverAvailable = false
    const message = err instanceof Error ? err.message : String(err)
    renderHud({ engine: driver.label, note: message })
  }
}

async function onCreate(): Promise<void> {
  if (!current) return
  const rows = Number(rowsSelect.value)
  const cols = Number(colsSelect.value)
  if (!Number.isFinite(rows) || !Number.isFinite(cols) || rows < 1 || cols < 1) return

  createBtn.disabled = true
  try {
    const t0 = performance.now()
    const result = current.create({
      rows,
      cols,
      withLinks: withLinksChk.checked,
    })
    const createMs = performance.now() - t0
    const paintMs = await nextPaint()
    renderHud({
      engine: current.label,
      createMs,
      paintMs,
      nodes: result.nodes,
      links: result.links,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    renderHud({ engine: current.label, note: message })
  } finally {
    createBtn.disabled = false
  }
}

function onClear(): void {
  if (!current) return
  current.clear()
  renderHud({ engine: current.label, nodes: 0, links: 0, note: 'cleared' })
}

for (const id of ['aitopo', 'twaver', 'leafer'] as const) {
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.textContent = id === 'leafer' ? 'LeaferUI' : id
  btn.dataset.engine = id
  btn.addEventListener('click', () => {
    void switchEngine(id)
  })
  tabs.appendChild(btn)
}

createBtn.addEventListener('click', () => {
  void onCreate()
})
clearBtn.addEventListener('click', onClear)

void (async () => {
  try {
    await loadTwaver()
    twaverAvailable = true
  } catch {
    twaverAvailable = false
    const twBtn = tabs.querySelector('button[data-engine="twaver"]')
    if (twBtn instanceof HTMLButtonElement) {
      twBtn.title = 'twaver.js missing — set TWAVER_JS'
      twBtn.textContent = 'twaver (missing)'
    }
  }
  await switchEngine('aitopo')
})()
