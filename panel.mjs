// The big screen: a close-up of a monitor, where every pixel is three small lights (red, green, blue).
// The apps' real 32-pixel icons are drawn on it. It only redraws while something is moving.

const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'

const FRAGMENT = `
precision highp float;
uniform vec2 uRes, uGrid, uOff, uOrigin, uFocus, uLens, uRip;
uniform float uCell, uT, uTime, uZoom, uVoice, uRipAge, uPower, uLensOn, uMicA, uMicB;
uniform sampler2D uA, uB;
uniform vec3 uPA[3];
uniform vec3 uPB[3];

vec3 paper(vec2 c, vec3 p0, vec3 p1, vec3 p2, float mic) {
  vec2 q = (c - uGrid * .5) / min(uGrid.x, uGrid.y);
  float t = uTime;
  float a = sin(q.x * 3.4 + t * .33 + sin(q.y * 2.9 - t * .21) * 1.7);
  float b = sin(q.y * 4.6 - t * .27 + sin(q.x * 3.9 + t * .3) * 1.4 + a);
  float m = .5 + .5 * a, h = pow(.5 + .5 * b, 2.6);
  vec3 col = mix(p0, p1, smoothstep(.12, .95, m));
  col = mix(col, p2, h * smoothstep(.1, .62, length(q)) * .85);
  if (mic > .5) {
    float x = floor(c.x);
    float swell = abs(sin(x * .83 + t * 6.1) * sin(x * .31 - t * 3.7)) * .75 + abs(sin(x * 1.7 - t * 9.)) * .25;
    float tall = .6 + swell * uVoice * uGrid.y * .27;
    float bar = step(abs(floor(c.y) + .5 - floor(uGrid.y * .5)), tall) * step(.5, mod(x, 2.));
    col = mix(col * .5, vec3(1., 1., .82) * .35 + p2 * .9, bar);
  }
  return col;
}

vec4 icon(sampler2D s, vec2 c) { return texture2D(s, (c + .5) / uGrid); }

vec3 shown(vec2 c) {
  float k = smoothstep(0., .16, uT * 1.2 - distance(c, uOrigin) / length(uGrid));
  vec3 col = vec3(0.);
  if (k < 1.) { vec4 i = icon(uA, c); col += (paper(c, uPA[0], uPA[1], uPA[2], uMicA) * (1. - i.a) + i.rgb) * (1. - k); }
  if (k > 0.) { vec4 i = icon(uB, c); col += (paper(c, uPB[0], uPB[1], uPB[2], uMicB) * (1. - i.a) + i.rgb) * k; }
  return col + k * (1. - k) * 2.6;
}

float light(vec2 f, float n, float soft) {
  vec2 d = abs(vec2((f.x * 3. - n - .5) / 3., f.y - .5)) - vec2(.14, .445) + .08;
  return smoothstep(soft, -soft, length(max(d, 0.)) + min(max(d.x, d.y), 0.) - .08);
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  float size = uZoom;
  px = uFocus + (px - uFocus) / uZoom;
  if (uLensOn > .001) {
    float r = distance(px, uLens) / (uCell * 11.);
    float pull = mix(mix(1., .3, uLensOn), 1., smoothstep(.55, 1., r));
    px = uLens + (px - uLens) * pull;
    size /= pull;
  }
  if (uRipAge < 1.) {
    vec2 to = px - uRip;
    float far = length(to) / uCell;
    float push = sin(far * .75 - uRipAge * 26.) * exp(-abs(far - uRipAge * 34.) * .16) * (1. - uRipAge);
    px += to / max(length(to), 1.) * push * uCell * 1.5;
  }
  vec2 at = (px - uOff) / uCell, c = floor(at), f = fract(at);
  vec3 col = shown(c);
  float soft = .8 / (uCell * size);
  vec3 lights = vec3(light(f, 0., soft), light(f, 1., soft), light(f, 2., soft));
  vec3 glow = vec3(0.);
  for (int i = 0; i < 6; i++) {
    float turn = float(i) * 1.0472;
    vec2 near = at - .5 + vec2(cos(turn), sin(turn)) * 2.1;
    vec4 a = uT < 1. ? mix(icon(uA, near), icon(uB, near), uT) : icon(uB, near);
    glow += a.rgb * .1;
  }
  vec3 outc = col * (lights * (1.5 + .45 * (1. - f.y)) + .5) + glow * .42;
  float edge = distance(c, uGrid * .5) / length(uGrid * .5);
  outc *= smoothstep(-.02, .1, uPower * 1.15 - edge);
  gl_FragColor = vec4(1. - exp(-outc * 1.7), 1.);
}`

const C = (...v) => v
// Three colours behind each icon: deep, middle, bright. All taken from the icon itself.
export const PAPERS = {
  'micmute-on': [C(.0, .035, .15), C(.0, .36, .56), C(1, .66, .2)],
  'micmute-off': [C(.12, 0, .05), C(.55, .02, .05), C(1, .42, .06)],
  'syncthingpause-on': [C(0, .06, .16), C(.0, .36, .72), C(.5, 1, .82)],
  'syncthingpause-off': [C(.05, .06, .07), C(.16, .2, .23), C(.5, .56, .58)],
  'capsnumtray-on': [C(.0, .12, .08), C(.1, .5, .04), C(1, .95, .2)],
  'capsnumtray-off': [C(.05, .05, .05), C(.2, .21, .2), C(.72, .74, .7)],
  'mwbtoggle-on': [C(.02, .05, .2), C(.02, .3, .74), C(1, .5, .26)],
  'mwbtoggle-off': [C(.02, .05, .2), C(.02, .3, .74), C(1, .5, .26)],
  'displayoff-on': [C(.03, .015, .09), C(.24, .05, .22), C(1, .52, .1)],
  'eqswitch-on': [C(0, .08, .07), C(.0, .34, .2), C(1, .74, .16)],
}

const TILES = ['syncthingpause-on', 'capsnumtray-on', 'mwbtoggle-on', 'micmute-on']
const TILE_FILL = ['#01141f', '#0a1a04', '#0a0f2a', '#1f0606']

export function makePanel(canvas, icons) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' })
  if (!gl) return null
  const shader = (type, text) => {
    const s = gl.createShader(type)
    gl.shaderSource(s, text)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
    return s
  }
  const program = gl.createProgram()
  gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX))
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT))
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.bindAttribLocation(program, 0, 'p')
  gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0)
  const at = {}
  const u = name => (at[name] ??= gl.getUniformLocation(program, name))
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  for (const unit of [0, 1]) {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
  }

  const sheet = document.createElement('canvas')
  const pen = sheet.getContext('2d', { willReadFrequently: true })
  const old = document.createElement('canvas')
  const oldPen = old.getContext('2d')
  let cols = 1, rows = 1, cell = 1, offX = 0, offY = 0
  let picture = { key: 'micmute-on', front: 0 }, before = picture
  let time = 12, moving = true, visible = true, raf = 0, last = 0, drawn = 0
  let turn = { from: 0, long: 1, origin: [0, 0] }, zoom = null, ripple = -9, voice = 1, power = 1, powerTo = 1
  const lens = { x: 0, y: 0, on: 0, to: 0 }, rip = { x: 0, y: 0 }

  function compose(ctx, { key, front }) {
    ctx.clearRect(0, 0, cols, rows)
    const mid = [Math.floor(cols / 2), Math.floor(rows / 2)]
    if (key === 'eqswitch-on') {
      const w = Math.min(20, Math.floor(cols / 2) - 4), h = Math.min(20, Math.floor(rows / 2) - 3)
      TILES.forEach((name, i) => {
        const x = mid[0] + (i % 2 ? 1 : -w - 1), y = mid[1] + (i > 1 ? 1 : -h - 1)
        const lit = i === front
        ctx.globalAlpha = 1
        ctx.fillStyle = '#000'
        ctx.fillRect(x, y, w, h)
        ctx.globalAlpha = lit ? 1 : .34
        ctx.fillStyle = TILE_FILL[i]
        ctx.fillRect(x, y, w, h)
        ctx.fillStyle = lit ? '#fff' : '#8a948f'
        ctx.fillRect(x, y, w, 2)
        ctx.fillStyle = lit ? '#e33b2e' : '#5a625e'
        ctx.fillRect(x + w - 3, y, 3, 2)
        ctx.imageSmoothingEnabled = true
        ctx.drawImage(icons[name], x + Math.floor((w - 16) / 2), y + 2 + Math.floor((h - 18) / 2), 16, 16)
      })
      ctx.globalAlpha = 1
      return
    }
    if (key.startsWith('mwbtoggle')) {
      ctx.fillStyle = '#000'
      if (key.endsWith('off')) { ctx.globalAlpha = .93; ctx.fillRect(mid[0], 0, cols, rows); ctx.globalAlpha = 1 }
      ctx.fillRect(mid[0] - 1, 0, 2, rows)
    }
    ctx.imageSmoothingEnabled = false
    const size = Math.min(32, cols - 2, rows - 2), x = mid[0] - size / 2 | 0, y = mid[1] - size / 2 | 0
    // A dark edge around the icon keeps it readable over the moving colours.
    const shade = document.createElement('canvas')
    shade.width = shade.height = 32
    const s = shade.getContext('2d')
    s.drawImage(icons[key], 0, 0)
    s.globalCompositeOperation = 'source-in'
    s.fillRect(0, 0, 32, 32)
    ctx.globalAlpha = .55
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) ctx.drawImage(shade, x + dx, y + dy, size, size)
    ctx.globalAlpha = 1
    ctx.drawImage(icons[key], x, y, size, size)
  }

  function upload() {
    gl.activeTexture(gl.TEXTURE0)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, old)
    gl.activeTexture(gl.TEXTURE1)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet)
  }

  function resize() {
    const box = canvas.getBoundingClientRect()
    if (!box.width || !box.height) return
    const sharp = Math.min(devicePixelRatio || 1, 2)
    canvas.width = Math.round(box.width * sharp)
    canvas.height = Math.round(box.height * sharp)
    cell = Math.max(6, Math.round(Math.min(canvas.width, canvas.height) / (box.width < 700 ? 40 : 46)))
    cols = Math.ceil(canvas.width / cell / 2) * 2 + 2
    rows = Math.ceil(canvas.height / cell / 2) * 2 + 2
    offX = Math.round((canvas.width - cols * cell) / 2)
    offY = Math.round((canvas.height - rows * cell) / 2)
    for (const c of [sheet, old]) { c.width = cols; c.height = rows }
    compose(pen, picture)
    compose(oldPen, before)
    upload()
    gl.viewport(0, 0, canvas.width, canvas.height)
    ask()
  }

  const ease = t => 1 - (1 - t) ** 4
  function frame(now) {
    raf = 0
    const quick = now - turn.from < turn.long || (zoom && now - zoom.from < zoom.long) || now - ripple < 900 || Math.abs(lens.to - lens.on) > .01 || power !== powerTo
    if (!quick && moving && now - drawn < 30) return ask()
    const step = Math.min(.05, (now - last) / 1000)
    last = drawn = now
    if (moving) time += step
    lens.on += (lens.to - lens.on) * Math.min(1, step * 12)
    const wanted = picture.key === 'micmute-off' ? 0 : 1
    voice = moving ? voice + (wanted - voice) * Math.min(1, step * 9) : wanted
    power = Math.abs(powerTo - power) < step * 2.4 ? powerTo : power + Math.sign(powerTo - power) * step * 2.4
    const t = Math.min(1, Math.max(0, (now - turn.from) / turn.long))
    const z = zoom ? 1 + (zoom.by - 1) * (1 - ease(Math.min(1, Math.max(0, (now - zoom.from) / zoom.long)))) : 1
    if (zoom && now - zoom.from >= zoom.long) zoom = null
    gl.uniform2f(u('uRes'), canvas.width, canvas.height)
    gl.uniform2f(u('uGrid'), cols, rows)
    gl.uniform2f(u('uOff'), offX, offY)
    gl.uniform2f(u('uOrigin'), ...turn.origin)
    gl.uniform2f(u('uFocus'), canvas.width * .5 - cell * 5.5, canvas.height * .5 - cell * 6)
    gl.uniform2f(u('uLens'), lens.x, lens.y)
    gl.uniform2f(u('uRip'), rip.x, rip.y)
    for (const [name, value] of Object.entries({ uCell: cell, uT: t, uTime: time, uZoom: z, uVoice: voice, uRipAge: Math.min(1, (now - ripple) / 900), uPower: power, uLensOn: lens.on, uMicA: +before.key.startsWith('micmute'), uMicB: +picture.key.startsWith('micmute') })) gl.uniform1f(u(name), value)
    gl.uniform1i(u('uA'), 0)
    gl.uniform1i(u('uB'), 1)
    gl.uniform3fv(u('uPA'), PAPERS[before.key].flat())
    gl.uniform3fv(u('uPB'), PAPERS[picture.key].flat())
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (quick || moving) ask()
  }
  function ask() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame) }

  const place = (x, y) => { const b = canvas.getBoundingClientRect(), s = canvas.width / b.width; return [(x - b.left) * s, (y - b.top) * s] }
  new ResizeObserver(resize).observe(canvas)
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; last = performance.now(); ask() }).observe(canvas)
  document.addEventListener('visibilitychange', () => { last = performance.now(); ask() })
  canvas.addEventListener('webglcontextlost', () => canvas.closest('.panel').classList.remove('live'))
  if (matchMedia('(hover: hover)').matches) {
    canvas.addEventListener('pointermove', e => { [lens.x, lens.y] = place(e.clientX, e.clientY); lens.to = 1; ask() })
    canvas.addEventListener('pointerleave', () => { lens.to = 0; ask() })
  }

  return {
    // Changes the picture. `from` is where on the screen the change starts, in page pixels.
    show(next, { from, instant } = {}) {
      if (next.key === picture.key && next.front === picture.front) return
      before = picture
      picture = next
      compose(oldPen, before)
      compose(pen, picture)
      upload()
      const p = from ? place(...from) : [canvas.width / 2, canvas.height / 2]
      turn = { from: instant ? -9999 : performance.now(), long: 620, origin: [(p[0] - offX) / cell, (p[1] - offY) / cell] }
      ask()
    },
    open() { zoom = { from: performance.now(), long: 1900, by: 15 }; ask() },
    ripple(x, y) { [rip.x, rip.y] = place(x, y); ripple = performance.now(); ask() },
    move(on) { moving = on; if (!on) { zoom = null; ripple = -9999 } last = performance.now(); ask() },
    power(on, instant) { powerTo = on ? 1 : 0; if (instant) power = powerTo; last = performance.now(); ask() },
    resize,
  }
}
