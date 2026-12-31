// What the page does. Everything readable is already in the HTML, so the page still works if none of this runs.
import { makePanel } from './panel.mjs'

const $ = (s, from = document) => from.querySelector(s)
const $$ = (s, from = document) => [...from.querySelectorAll(s)]
const root = document.documentElement
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const data = JSON.parse($('#facts').textContent)
const words = data.apps

const state = {
  picked: 'micmute',
  front: 0,
  on: { micmute: true, syncthingpause: !still, capsnumtray: false, mwbtoggle: true, displayoff: true, eqswitch: true },
}
const iconOf = id => `${id}-${state.on[id] ? 'on' : 'off'}`

// ---- The small bubble above the tray, like the one the apps show
const bubble = $('#bubble')
let bubbleTimer
function say(text, tone = 'on') {
  bubble.textContent = text
  bubble.dataset.tone = tone
  bubble.classList.add('up')
  clearTimeout(bubbleTimer)
  bubbleTimer = setTimeout(() => bubble.classList.remove('up'), 2600)
}

// ---- The screen
const icons = Object.fromEntries($$('#icons img').map(i => [i.dataset.icon, i]))
let panel = null
async function startPanel() {
  await Promise.all(Object.values(icons).map(i => i.decode().catch(() => {})))
  const box = $('.panel')
  try { panel = makePanel($('canvas', box), icons) } catch (problem) { console.warn('The pixel screen could not start, showing the plain icon.', problem) }
  if (!panel) return
  box.classList.add('live')
  panel.resize()
  panel.move(state.on.syncthingpause)
  if (!still && scrollY < 40) panel.open()
}

function paint(from) {
  const id = state.picked, key = iconOf(id)
  panel?.show({ key, front: state.front }, { from, instant: !state.on.syncthingpause })
  $('.panel .plain').src = icons[key].src
  root.dataset.caps = state.on.capsnumtray ? 'on' : 'off'
  root.dataset.still = state.on.syncthingpause ? 'no' : 'yes'
  for (const b of $$('.tray button')) {
    const own = b.dataset.press
    b.classList.toggle('picked', own === id)
    if (b.hasAttribute('aria-pressed')) b.setAttribute('aria-pressed', String(own === 'capsnumtray' ? state.on[own] : !state.on[own]))
    $('img', b).src = icons[iconOf(own)].src
  }
  for (const i of $$('[data-face]')) i.src = icons[iconOf(i.dataset.face)].src
  for (const b of $$('.try')) {
    const own = b.dataset.press
    b.textContent = words[own].press[(own === 'capsnumtray') !== state.on[own] ? 0 : 1]
  }
}

function pick(id, from) {
  if (state.picked === id) return
  state.picked = id
  $('#lead-try').dataset.press = id
  paint(from)
}

const SAID = {
  micmute: on => on ? ['Mic is live', 'on'] : ['Mic is muted', 'off'],
  syncthingpause: on => on ? ['Moving again', 'on'] : ['Paused. Nothing on this page moves.', 'off'],
  capsnumtray: on => on ? ['Caps Lock is on', 'on'] : ['Caps Lock is off', 'plain'],
  mwbtoggle: on => on ? ['Sharing with your other PC', 'on'] : ['Sharing stopped', 'off'],
}

function press(id, from) {
  state.picked = id
  $('#lead-try').dataset.press = id
  if (id === 'displayoff') { paint(from); return screenOff() }
  if (id === 'eqswitch') {
    state.front = (state.front + 1) % 4
    say(`Window ${state.front + 1} of 4 is in front`)
  } else {
    state.on[id] = !state.on[id]
    if (id === 'syncthingpause') panel?.move(state.on[id])
    say(...SAID[id](state.on[id]))
  }
  paint(from)
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-press]')
  if (!b) return
  const r = b.getBoundingClientRect()
  const from = [r.left + r.width / 2, r.top + r.height / 2]
  press(b.dataset.press, from)
})
$('.panel canvas').addEventListener('click', e => {
  if (state.on.syncthingpause) panel?.ripple(e.clientX, e.clientY)
  press(state.picked, [e.clientX, e.clientY])
})

// ---- Caps Lock: the page follows the real key
function followCaps(e) {
  if (e.key !== 'CapsLock' || !e.getModifierState) return
  const on = e.getModifierState('CapsLock')
  if (on !== state.on.capsnumtray) press('capsnumtray')
}
addEventListener('keydown', followCaps)
addEventListener('keyup', followCaps)

// ---- Display Off: the page goes dark until you do something
const dark = $('#dark')
let offSince = 0, wokeAt = -9999
function screenOff() {
  offSince = performance.now()
  const quick = !state.on.syncthingpause
  panel?.power(false, quick)
  dark.hidden = false
  $('p', dark).textContent = 'Screen off. Move, tap or press a key to wake it.'
  requestAnimationFrame(() => dark.classList.add('down'))
}
function wake(e) {
  // Ignore the first moment, so the click that turned it off doesn't wake it straight away.
  if (dark.hidden || performance.now() - offSince < 900) return
  if (e?.type === 'keydown' && e.key !== 'Tab') e.preventDefault()
  if (e?.type === 'pointerdown' || e?.type === 'touchstart') wokeAt = performance.now()
  dark.classList.remove('down')
  dark.hidden = true
  $('p', dark).textContent = ''
  panel?.power(true, !state.on.syncthingpause)
  say('Screen is back on')
}
for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(type, wake, { passive: type !== 'keydown', capture: true })

// The tap that wakes the page must not also press whatever was underneath.
addEventListener('click', e => { if (performance.now() - wokeAt < 500) { e.stopPropagation(); e.preventDefault() } }, true)

// ---- The screen shows the app you're reading about
const wide = matchMedia('(min-width: 900px)')
const seen = new IntersectionObserver(list => {
  if (!wide.matches) return
  for (const e of list) if (e.isIntersecting) pick(e.target.id)
}, { rootMargin: '-48% 0px -48% 0px' })
$$('.app').forEach(a => seen.observe(a))

// ---- The jump list marks the app you're reading, and closes once you've picked
const places = $$('.jumps a, #jump a')
const reading = new IntersectionObserver(list => {
  for (const e of list) for (const a of places) if (a.hash === `#${e.target.id}`) e.isIntersecting ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')
}, { rootMargin: '-48% 0px -48% 0px' })
$$('.app, main > section').forEach(s => reading.observe(s))
$('#jump').addEventListener('click', e => { if (e.target.closest('a')) $('#jump').hidePopover?.() })

// ---- Copy buttons
$$('[data-copy]').forEach(b => b.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(b.dataset.copy)
    say(state.on.mwbtoggle ? 'Copied. With sharing on, your other PC gets it too.' : 'Copied. It stays on this PC.')
  } catch { say('Your browser blocked copying. Select the text instead.', 'off') }
}))

// ---- On a phone, a Windows download is no use, so offer to send the page instead
if (navigator.share && !/Windows/.test(navigator.userAgent)) {
  $$('.send').forEach(b => {
    b.hidden = false
    b.addEventListener('click', () => navigator.share({ title: b.dataset.name, url: b.dataset.link }).catch(() => {}))
  })
}

// ---- Clock in the corner
const clock = $('#clock')
const tick = () => { clock.textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) }
tick()
setInterval(tick, 10000)

// ---- The wall: every release, as its app's icon, in the order it shipped
const wall = $('#wall'), slider = $('#when'), note = $('#release')
const pen = wall.getContext('2d')
const names = Object.keys(words)
// EQSwitch's icon is very dark, so the wall uses a brighter copy.
const tiles = names.map(n => {
  const c = document.createElement('canvas'), ctx = c.getContext('2d')
  c.width = c.height = 32
  if (n === 'eqswitch') ctx.filter = 'brightness(1.55)'
  return { draw: () => ctx.drawImage(icons[`${n}-on`], 0, 0), c }
})
let size = 30, across = 1, only = -1, lit = data.wall.length, spot = -1
const day = new Intl.DateTimeFormat('en-CA', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

function measure() {
  const box = wall.parentElement.clientWidth
  if (!box) return
  size = box < 600 ? 22 : box < 1500 ? 31 : Math.floor(box / 44)
  across = Math.floor(box / size)
  const s = Math.min(devicePixelRatio || 1, 2), down = Math.ceil(data.wall.length / across)
  wall.style.width = `${across * size}px`
  wall.style.height = `${down * size}px`
  wall.width = across * size * s
  wall.height = down * size * s
  pen.setTransform(s, 0, 0, s, 0, 0)
  drawWall()
}
function drawWall() {
  pen.clearRect(0, 0, wall.width, wall.height)
  pen.imageSmoothingQuality = 'high'
  const gap = size < 26 ? 3 : 5
  data.wall.forEach(([who], i) => {
    const x = (i % across) * size, y = Math.floor(i / across) * size
    pen.globalAlpha = i >= lit ? .1 : only >= 0 && who !== only ? .14 : 1
    pen.drawImage(tiles[who].c, x + gap / 2, y + gap / 2, size - gap, size - gap)
    if (i === spot) { pen.globalAlpha = 1; pen.strokeStyle = '#fff'; pen.lineWidth = 2; pen.strokeRect(x + 1, y + 1, size - 2, size - 2) }
  })
}
function tell(i) {
  spot = i
  const [who, tag, when] = data.wall[i]
  note.textContent = `${i + 1} of ${data.wall.length}: ${words[names[who]].name} ${tag.replace(/^v/, '')}, ${day.format(new Date(when))}`
}
slider.addEventListener('input', () => { lit = +slider.value; tell(lit - 1); drawWall() })
const under = e => {
  const r = wall.getBoundingClientRect(), i = Math.floor((e.clientY - r.top) / size) * across + Math.floor((e.clientX - r.left) / size)
  return i >= 0 && i < data.wall.length ? i : -1
}
for (const type of ['pointermove', 'pointerdown']) wall.addEventListener(type, e => { const i = under(e); if (i >= 0 && i !== spot) { tell(i); drawWall() } })
$$('[data-only]').forEach(b => b.addEventListener('click', () => {
  only = only === +b.dataset.only ? -1 : +b.dataset.only
  $$('[data-only]').forEach(o => o.setAttribute('aria-pressed', String(+o.dataset.only === only)))
  drawWall()
}))

function lightUp() {
  if (!state.on.syncthingpause) return
  const start = performance.now()
  const step = now => {
    const t = Math.min(1, (now - start) / 1700)
    lit = Math.round(data.wall.length * t)
    slider.value = lit
    drawWall()
    if (t < 1) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}

await startPanel()
tiles.forEach(t => t.draw())
paint()
root.classList.add('ready')
new ResizeObserver(measure).observe(wall.parentElement)
const once = new IntersectionObserver(([e]) => { if (e.isIntersecting) { once.disconnect(); lightUp() } }, { threshold: .25 })
once.observe(wall)
