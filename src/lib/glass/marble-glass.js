/**
 * LOOKING GLASS — MARBLE GLASS ENGINE
 *
 * Adapted from the Fabric Kit "Marble" component
 * (https://fabrickit.org/docs/marble) — MIT licensed,
 * Copyright (c) 2026 Fabric Kit contributors.
 *
 * The original renders a clear glass marble rolling on a page of text,
 * ray-traced in WebGL: each pixel of the ball refracts into the glass, out
 * through the far side and down onto the table, so the words under it come
 * up magnified and bent round its edge. The glass is clear — nothing inside
 * it, no tint. It reflects a dark studio (a window up to the left, its bars
 * showing, a bare bulb's glint, a strip light low on the right) and casts a
 * soft shadow with the bright spot a glass ball focuses into it.
 *
 * This module keeps that optics and exposes it two ways:
 *
 *   • "panel" — the same material laid over a rounded rectangle, so every
 *     Liquid Glass component (sidebar, bottom sheet, dialogs, the orb) gets
 *     the marble's studio reflections, its rim and its dispersion.
 *   • "ball"  — the marble itself: a ray-traced sphere over a page of text.
 *
 * WebGL2 is used deliberately. Safari ships WebGL2 everywhere and WebGPU
 * nowhere it can be relied on, which is the whole reason the old WebGPU
 * tier was replaced rather than kept.
 */

export const IOR = [1.3575, 1.36, 1.3625]; // red, green, blue: a little dispersion at the edge

// The room's lamps, as directions (y is down the page).
const LAMP = norm([-0.45, -0.55, 0.7]);   // the light that casts the shadow: up and to the left
const WINDOW = norm([-0.5, -0.62, 0.62]); // the window it reflects (a little lower, so it sits out towards the rim)
const BULB = norm([-0.08, -0.62, 0.78]);  // a bare bulb: the glint
const STRIP = norm([0.84, 0.42, 0.26]);   // a strip light, low on the right

function norm(v) { const l = Math.hypot(...v); return v.map(x => x / l); }
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/* ═══════════════════════════════════════════════════════════════════
   SHADERS
   ═══════════════════════════════════════════════════════════════════ */

const VS = `#version 300 es
in vec2 a;
uniform vec4 u_box;     // the quad: x, y, w, h in css px
uniform vec2 u_size;    // the surface, css px
out vec2 v_p;
void main() {
  v_p = u_box.xy + a * u_box.zw;
  gl_Position = vec4(v_p / u_size * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}`;

/* The marble's room, for a flat panel: the same window, bulb and strip the
   ball reflects, seen in the direction the surface throws the eye. */
const PANEL_FS = `#version 300 es
precision highp float;
in vec2 v_p;
out vec4 o;

uniform vec2  u_size;    // css px
uniform vec2  u_half;    // half-size, css px
uniform float u_radius;  // corner radius, css px
uniform float u_px;      // css px per device pixel
uniform float u_a;       // master opacity
uniform float u_spec;    // specular strength
uniform float u_rim;     // rim strength
uniform float u_disp;    // chromatic dispersion
uniform float u_bevel;   // how hard the edge rolls over
uniform float u_lt;      // 1 on a light surface
uniform vec3  u_win;     // where the room's lamps are
uniform vec3  u_bulb;
uniform vec3  u_strip;

float sdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec2 boxGrad(vec2 p, vec2 b, float r) {
  const float e = 0.75;
  return vec2(
    sdBox(p + vec2(e, 0.0), b, r) - sdBox(p - vec2(e, 0.0), b, r),
    sdBox(p + vec2(0.0, e), b, r) - sdBox(p - vec2(0.0, e), b, r)
  ) / (2.0 * e);
}

// The room the glass reflects: a window of four panes up and to the left, a
// bare bulb's glint, a strip light low on the right.
vec3 room(vec3 R) {
  vec3 c = vec3(0.010, 0.012, 0.017);

  float w = dot(R, u_win);
  vec3 up = abs(u_win.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 tx = normalize(cross(up, u_win));
  vec3 ty = cross(u_win, tx);
  vec2 q = vec2(dot(R, tx), dot(R, ty)) / max(w, 1e-3);
  float kb = length(max(abs(q) - vec2(0.26, 0.18), 0.0)) - 0.04;
  float bars = smoothstep(0.02, 0.055, abs(q.x)) * smoothstep(0.02, 0.055, abs(q.y));
  float key = (1.0 - smoothstep(-0.01, 0.02, kb)) * bars * step(0.0, w);
  c += vec3(1.0, 0.985, 0.96) * key * mix(1.8, 0.30, u_lt);

  float b = dot(R, u_bulb);
  c += vec3(1.0, 0.97, 0.92) * (smoothstep(0.9975, 0.9995, b) * mix(3.2, 0.7, u_lt));

  float s = dot(R, u_strip);
  vec3 su = abs(u_strip.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 stx = normalize(cross(su, u_strip));
  float sl = abs(dot(R, stx)) / max(s, 1e-3);
  float strip = smoothstep(0.12, 0.0, sl) * smoothstep(0.88, 0.995, s);
  c += vec3(0.86, 0.91, 1.0) * strip * mix(1.0, 0.22, u_lt);

  return c;
}

void main() {
  vec2 p = v_p;
  vec2 d = p - u_size * 0.5;
  float sd = sdBox(d, u_half, u_radius);
  float inside = smoothstep(0.5 * u_px, -0.5 * u_px, sd);
  if (inside <= 0.0) { o = vec4(0.0); return; }

  // The edge rolls over: a tight bevel that catches the light. The band is
  // a fixed distance, not a fraction of the radius — scaled by the radius it
  // swallowed the whole surface on small panels and the rim never read.
  float band = min(u_radius * 0.55, 10.0 * u_px) + 3.0 * u_px;
  float edge = 1.0 - smoothstep(0.0, band, -sd);
  vec2 g = boxGrad(d, u_half, u_radius);
  vec3 N = normalize(vec3(g * edge * u_bevel * 4.0, 1.0));
  vec3 I = vec3(0.0, 0.0, -1.0);
  vec3 R = reflect(I, N);
  float F = 0.04 + 0.96 * pow(1.0 - clamp(N.z, 0.0, 1.0), 5.0);

  // a little dispersion: each colour bends a touch differently at the edge
  vec3 cr = room(normalize(R + N * u_disp * 0.03));
  vec3 cg = room(R);
  vec3 cb = room(normalize(R - N * u_disp * 0.03));
  vec3 spec = vec3(cr.r, cg.g, cb.b) * u_spec;

  // The rim: the bright line of light along a glass edge.
  float rim = pow(1.0 - clamp(N.z, 0.0, 1.0), 2.2) * u_rim;
  // A faint sheen across the whole face, so the glass reads as a surface
  // even where no lamp happens to fall.
  float sheen = 0.035 * u_spec;
  vec3 col = spec * F * 3.2 + vec3(1.0, 0.99, 0.97) * rim + vec3(0.72, 0.80, 1.0) * sheen;

  float a = clamp(max(max(col.r, col.g), col.b), 0.0, 1.0) * u_a * inside;
  o = vec4(col * a, a);   // premultiplied
}`;

/* The marble itself: the ball, ray-traced over the page's text. */
const BALL_FS = `#version 300 es
precision highp float;
in vec2 v_p;
out vec4 o;
uniform sampler2D u_page;   // the text's coverage, drawn white on black
uniform vec2 u_size;        // css px
uniform float u_fade;       // px the text fades over at the top and bottom
uniform vec3 u_c;           // the ball's centre (x, y down the page, z up off it = radius)
uniform float u_r;
uniform vec3 u_L;           // towards the lamp that casts the shadow, from the ball
uniform vec3 u_mid;         // the middle of the page (css px; z 0)
uniform vec3 u_win, u_bulb, u_strip;
uniform vec3 u_bg, u_ink, u_lens;
uniform float u_lt;         // 1 on a light page
uniform float u_px;         // css px per device pixel
uniform float u_a;          // opacity

float ink(vec2 p) {
  float on = step(0.0, p.x) * step(0.0, p.y) * step(p.x, u_size.x) * step(p.y, u_size.y);
  float f = clamp(p.y / u_fade, 0.0, 1.0) * clamp((u_size.y - p.y) / u_fade, 0.0, 1.0);
  return texture(u_page, p / u_size).r * on * f;
}

vec2 land(vec3 p, vec3 d) { return p.xy + d.xy * (p.z / max(-d.z, 1e-3)); }

float rbox(vec2 q, vec2 b, float r) { return length(max(abs(q) - b + r, 0.0)) - r; }

vec3 panel(vec3 c, vec3 p, vec3 d) {
  vec3 n = normalize(u_mid - c);
  float dn = dot(d, n);
  float t = dot(c - p, n) / min(dn, -1e-4);
  vec3 h = p + d * t, U = normalize(cross(n, vec3(0.0, 0.0, 1.0))), V = cross(U, n);
  return vec3(dot(h - c, U), dot(h - c, V), step(dn, -1e-4) * step(0.0, t));
}

vec3 env(vec3 p, vec3 d) {
  float up = smoothstep(-0.1, 1.0, d.z);
  vec3 c = mix(mix(vec3(0.004), vec3(0.022), up), mix(vec3(0.42), vec3(0.9), up), u_lt);
  vec3 w = panel(u_win, p, d);
  vec2 q = w.xy / length(u_win - u_mid);
  float kb = rbox(q, vec2(0.3, 0.2), 0.05);
  float bars = smoothstep(0.012, 0.022, abs(q.x)) * smoothstep(0.012, 0.022, abs(q.y));
  float key = (1.0 - smoothstep(-0.02, 0.02, kb)) * bars * w.z;
  c += vec3(1.0, 0.985, 0.96) * (key * mix(30.0, 10.0, u_lt) + exp(-max(kb, 0.0) * 7.0) * w.z * mix(0.45, 0.15, u_lt));
  float b = dot(d, normalize(u_bulb - p));
  c += vec3(1.0, 0.97, 0.92) * (smoothstep(0.99955, 0.99992, b) * 60.0 + smoothstep(0.985, 1.0, b) * mix(1.2, 0.3, u_lt));
  vec3 sp = panel(u_strip, p, d);
  vec2 sq = sp.xy / length(u_strip - u_mid);
  float strip = (1.0 - smoothstep(-0.02, 0.03, rbox(sq, vec2(0.035, 0.5), 0.035))) * sp.z;
  c += vec3(0.88, 0.92, 1.0) * strip * mix(9.0, 1.5, u_lt);
  return c;
}

vec2 shade(vec2 p) {
  vec3 d = u_c - vec3(p, 0.0);
  float t = dot(d, u_L);
  float m = length(d - u_L * t) / u_r;
  float soft = 0.05 + 0.1 * t / u_r;
  float occ = (1.0 - smoothstep(1.0 - soft, 1.0 + soft, m)) * step(0.0, t);
  float f = 1.889 * u_r;
  float spread = max(0.2, abs(t - f) / f + 0.08);
  float caus = occ * exp(-(m * m) / (spread * spread)) / (spread * spread);
  float rr = length(p - u_c.xy) / u_r;
  float ao = 0.55 * exp(-max(rr - 0.92, 0.0) * 7.0);
  return vec2(max(occ * mix(0.5, 0.16, u_lt) * (1.0 - clamp(caus * 0.12, 0.0, 1.0)), ao * mix(0.8, 0.3, u_lt)), caus);
}

vec3 tone(vec3 c) {
  vec3 k = 0.82 + 0.18 * (1.0 - exp(-(c - 0.82) / 0.18));
  return mix(c, k, step(0.82, c));
}

void main() {
  vec2 p = v_p;
  vec3 C = u_c;
  float R = u_r;
  vec2 dp = p - C.xy;
  float r = length(dp);

  vec2 sh = shade(p);
  float ca = clamp(sh.y * mix(0.03, 0.0, u_lt), 0.0, 0.42);
  float dark = sh.x;
  vec4 under = vec4(vec3(1.0, 0.96, 0.88) * ca, 1.0 - (1.0 - dark) * (1.0 - ca));

  float cover = clamp((R - r) / u_px + 0.5, 0.0, 1.0);
  vec4 ball;
  {
    vec2 rp = dp * min(1.0, (R - 0.02) / max(r, 1e-4));
    vec3 P = vec3(C.xy + rp, C.z + sqrt(max(R * R - dot(rp, rp), 0.0)));
    vec3 N = (P - C) / R;
    vec3 I = vec3(0.0, 0.0, -1.0);
    float F = 0.04 + 0.96 * pow(1.0 - clamp(N.z, 0.0, 1.0), 5.0);

    vec3 Rf = reflect(I, N);
    vec2 rl = land(P, Rf);
    vec3 tab = mix(u_bg, u_ink, ink(rl)) * (1.0 - shade(rl).x);
    vec3 refl = mix(env(P, Rf), tab, smoothstep(0.02, -0.06, Rf.z));

    vec3 thru;
    for (int k = 0; k < 3; k++) {
      float n = k == 0 ? ${IOR[0]} : k == 1 ? ${IOR[1]} : ${IOR[2]};
      vec3 T1 = refract(I, N, 1.0 / n);
      vec3 P2 = P + T1 * (-2.0 * dot(T1, P - C));
      vec3 T2 = refract(T1, -(P2 - C) / R, n);
      vec2 at = land(P2, T2);
      vec2 jx = dFdx(at), jy = dFdy(at);
      float squeeze = abs(jx.x * jy.y - jx.y * jx.x) / max(length(vec4(jx, jy)), 1e-5) / u_px;
      float w = ink(at) * smoothstep(0.07, 0.2, squeeze) * smoothstep(-0.06, -0.32, T2.z);
      thru[k] = mix(u_bg, u_lens, w)[k];
    }

    vec3 col = thru * (1.0 - F) + refl * F;
    float edge = smoothstep(R - 1.6 * u_px, R - 0.2 * u_px, r);
    col = mix(col, mix(vec3(0.16), u_bg * 0.6, u_lt), edge * 0.8);
    col = pow(tone(col), vec3(1.0 / 2.2));
    ball = vec4(col, 1.0);
  }

  o = mix(under, ball, cover) * u_a;
}`;

/* ═══════════════════════════════════════════════════════════════════
   GL PLUMBING
   ═══════════════════════════════════════════════════════════════════ */

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error(`[marble-glass] shader compile failed: ${log}`);
  }
  return s;
}

function link(gl, vsSrc, fsSrc, uniformNames) {
  const p = gl.createProgram();
  const vs = compile(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc);
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.bindAttribLocation(p, 0, 'a');
  gl.linkProgram(p);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(p);
    gl.deleteProgram(p);
    throw new Error(`[marble-glass] program link failed: ${log}`);
  }
  const u = {};
  for (const n of uniformNames) u[n] = gl.getUniformLocation(p, n);
  return { prog: p, u };
}

function makeQuad(gl) {
  const b = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
}

function makeTexture(gl) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const an = gl.getExtension('EXT_texture_filter_anisotropic');
  if (an) {
    gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT,
      Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  }
  return t;
}

/** Parse an sRGB colour into linear 0–1. */
function parseColour(s, g) {
  g.clearRect(0, 0, 1, 1);
  g.fillStyle = '#000';
  g.fillStyle = s;
  g.fillRect(0, 0, 1, 1);
  const d = g.getImageData(0, 0, 1, 1).data;
  return [d[0] / 255, d[1] / 255, d[2] / 255];
}
const lin = c => c.map(x => Math.pow(x, 2.2));

function isLightTheme() {
  return document.documentElement.getAttribute('data-theme') === 'light';
}

/* ═══════════════════════════════════════════════════════════════════
   PANEL — the marble's material over a rounded rectangle
   ═══════════════════════════════════════════════════════════════════ */

export class MarblePanel {
  /**
   * @param {HTMLElement} host      the element the glass sits on
   * @param {object}      [options]
   * @param {number}      [options.radius]  corner radius, px (read from CSS if absent)
   * @param {number}      [options.spec=1]  specular strength
   * @param {number}      [options.rim=0.5] rim strength
   * @param {number}      [options.dispersion=1]
   * @param {number}      [options.bevel=1]
   */
  constructor(host, options = {}) {
    this.host = host;
    this.opts = options;
    this.dead = false;

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'lg-marble-glass';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:-1;';
    host.appendChild(this.canvas);

    this.gl = this.canvas.getContext('webgl2', {
      alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
    });
    if (!this.gl) {
      this.canvas.remove();
      this.dead = true;
      this.supported = false;
      return;
    }
    this.supported = true;

    const { prog, u } = link(this.gl, VS, PANEL_FS, [
      'u_box', 'u_size', 'u_half', 'u_radius', 'u_px', 'u_a',
      'u_spec', 'u_rim', 'u_disp', 'u_bevel', 'u_lt', 'u_win', 'u_bulb', 'u_strip',
    ]);
    this.prog = prog;
    this.u = u;
    makeQuad(this.gl);

    this.gl.enable(this.gl.BLEND);
    this.gl.blendFunc(this.gl.ONE, this.gl.ONE_MINUS_SRC_ALPHA); // premultiplied

    this.w = 0; this.h = 0; this.d = 1;
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.theme = new MutationObserver(() => this.draw());
    this.theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    this.onPointer = (e) => {
      const r = host.getBoundingClientRect();
      const px = (e.clientX - r.left) / (r.width || 1) - 0.5;
      const py = (e.clientY - r.top) / (r.height || 1) - 0.5;
      this.light = [-0.5 + px * 0.5, -0.62 + py * 0.35, 0.62];
      this.draw();
    };
    window.addEventListener('pointermove', this.onPointer, { passive: true });
    this.light = WINDOW;

    this.resize();
  }

  resize() {
    if (this.dead || !this.supported) return;
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    const d = Math.min(2, window.devicePixelRatio || 1);
    if (w === this.w && h === this.h && d === this.d) return;
    this.w = w; this.h = h; this.d = d;
    this.canvas.width = Math.round(w * d);
    this.canvas.height = Math.round(h * d);
    this.draw();
  }

  draw() {
    if (this.dead || !this.supported || !this.w) return;
    const gl = this.gl, u = this.u;
    const cs = getComputedStyle(this.host);
    let radius = this.opts.radius;
    if (radius == null) {
      const br = cs.borderRadius || '';
      radius = parseFloat(br.split(' ')[0]) || 16;
    }
    const spec = this.opts.spec ?? 1;
    const rim = this.opts.rim ?? 0.55;
    const disp = this.opts.dispersion ?? 1;
    const bevel = this.opts.bevel ?? 1;
    const lt = isLightTheme() ? 1 : 0;

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.prog);
    gl.uniform4f(u.u_box, 0, 0, this.w, this.h);
    gl.uniform2f(u.u_size, this.w, this.h);
    gl.uniform2f(u.u_half, this.w / 2, this.h / 2);
    gl.uniform1f(u.u_radius, radius);
    gl.uniform1f(u.u_px, 1 / this.d);
    gl.uniform1f(u.u_a, 1);
    gl.uniform1f(u.u_spec, spec);
    gl.uniform1f(u.u_rim, rim);
    gl.uniform1f(u.u_disp, disp);
    gl.uniform1f(u.u_bevel, bevel);
    gl.uniform1f(u.u_lt, lt);
    gl.uniform3fv(u.u_win, this.light);
    gl.uniform3fv(u.u_bulb, BULB);
    gl.uniform3fv(u.u_strip, STRIP);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /**
   * Draw and read the pixels back in the same frame — the only way to see
   * what a WebGL canvas holds, since the drawing buffer is cleared once the
   * frame has been composited.
   * @returns {{ lit: number, maxAlpha: number, avg: number } | null}
   */
  probe() {
    if (this.dead || !this.supported || !this.w) return null;
    this.draw();
    const gl = this.gl;
    const px = new Uint8Array(this.canvas.width * this.canvas.height * 4);
    gl.readPixels(0, 0, this.canvas.width, this.canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let lit = 0, maxAlpha = 0, sum = 0;
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] > 8) lit++;
      if (px[i + 3] > maxAlpha) maxAlpha = px[i + 3];
      sum += px[i] + px[i + 1] + px[i + 2];
    }
    const n = px.length / 4;
    return { lit, maxAlpha, avg: Math.round(sum / (n * 3)) };
  }

  destroy() {
    this.dead = true;
    this.ro?.disconnect();
    this.theme?.disconnect();
    window.removeEventListener('pointermove', this.onPointer);
    if (this.gl) {
      this.gl.deleteProgram(this.prog);
      const ext = this.gl.getExtension('WEBGL_lose_context');
      ext?.loseContext();
    }
    this.canvas.remove();
  }
}

/* ═══════════════════════════════════════════════════════════════════
   BALL — the marble itself, over a page of text
   ═══════════════════════════════════════════════════════════════════ */

export class MarbleBall {
  /**
   * @param {HTMLElement} host   the element the marble sits in
   * @param {object}      [options]
   * @param {number}      [options.size=140] the marble's width, px
   * @param {(ctx: CanvasRenderingContext2D, w: number, h: number) => void} [options.painter]
   *        paints the page's coverage (white on black) for the glass to refract
   * @param {number}      [options.depth=0]  0 = resting, 1 = pressed in
   */
  constructor(host, options = {}) {
    this.host = host;
    this.opts = options;
    this.size = options.size ?? 140;
    this.depth = options.depth ?? 0;
    this.dead = false;

    // The marble needs a page around it: the table it sits on, the shadow
    // it casts and the room's lamps are all drawn on the same canvas. The
    // page is larger than the host and centred on it, so the ball never
    // fills the frame and the studio has somewhere to be.
    this.pageScale = options.pageScale ?? 2.6;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'lg-marble-ball';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.style.cssText = 'pointer-events:none;';
    host.appendChild(this.canvas);

    this.pc = document.createElement('canvas');
    this.pg = this.pc.getContext('2d', { willReadFrequently: true });

    this.gl = this.canvas.getContext('webgl2', {
      alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
    });
    if (!this.gl) {
      this.canvas.remove();
      this.dead = true;
      this.supported = false;
      return;
    }
    this.supported = true;

    const { prog, u } = link(this.gl, VS, BALL_FS, [
      'u_box', 'u_size', 'u_page', 'u_fade', 'u_c', 'u_r', 'u_L', 'u_mid',
      'u_win', 'u_bulb', 'u_strip', 'u_bg', 'u_ink', 'u_lens', 'u_lt', 'u_px', 'u_a',
    ]);
    this.prog = prog;
    this.u = u;
    makeQuad(this.gl);
    this.tex = makeTexture(this.gl);
    this.gl.enable(this.gl.BLEND);
    this.gl.blendFunc(this.gl.ONE, this.gl.ONE_MINUS_SRC_ALPHA);

    this.w = 0; this.h = 0; this.d = 1; this.dirty = true;
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.theme = new MutationObserver(() => { this.colours = null; this.draw(); });
    this.theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'], subtree: true });
    this.canvas.addEventListener('webglcontextlost', e => e.preventDefault());
    this.resize();
  }

  set({ size, depth } = {}) {
    if (size != null && size !== this.size) { this.size = size; this.dirty = true; }
    if (depth != null) this.depth = depth;
    this.draw();
  }

  resize() {
    if (this.dead || !this.supported) return;
    const hw = this.host.clientWidth, hh = this.host.clientHeight;
    if (!hw || !hh) return;
    const d = Math.min(2, window.devicePixelRatio || 1);
    // The page is the host scaled up, so the ball has a table around it.
    const w = Math.round(hw * this.pageScale);
    const h = Math.round(hh * this.pageScale);
    if (w === this.w && h === this.h && d === this.d) return;
    this.w = w; this.h = h; this.d = d;
    this.hostW = hw; this.hostH = hh;
    this.canvas.width = Math.round(w * d);
    this.canvas.height = Math.round(h * d);
    // Centre the page over the host.
    this.canvas.style.cssText =
      `position:absolute;left:${-((w - hw) / 2)}px;top:${-((h - hh) / 2)}px;` +
      `width:${w}px;height:${h}px;pointer-events:none;`;
    this.dirty = true;
    this.draw();
  }

  /** Repaint the page coverage the glass refracts. */
  repaint() {
    if (this.dead || !this.supported) return;
    const gl = this.gl, W = this.w, H = this.h;
    if (!W || !H) return;
    const max = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    const s = Math.min(3, max / W, max / H, Math.sqrt(10e6 / (W * H)));
    const pc = this.pc, g = this.pg;
    pc.width = Math.max(1, Math.round(W * s));
    pc.height = Math.max(1, Math.round(H * s));
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#000';
    g.fillRect(0, 0, pc.width, pc.height);
    g.setTransform(s, 0, 0, s, 0, 0);
    // The page's screen rect: the host's, expanded by the page scale and
    // centred on it. The painter draws the text under that rect.
    const hr = this.host.getBoundingClientRect();
    const region = {
      left: hr.left - (this.w - (this.hostW || hr.width)) / 2,
      top: hr.top - (this.h - (this.hostH || hr.height)) / 2,
      width: this.w,
      height: this.h,
    };
    this.opts.painter?.(g, W, H, region);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, pc);
    gl.generateMipmap(gl.TEXTURE_2D);
    pc.width = pc.height = 1;
    this.dirty = false;
  }

  draw() {
    if (this.dead || !this.supported || !this.w) return;
    const gl = this.gl, u = this.u;
    if (this.dirty) this.repaint();
    if (!this.colours) {
      const cs = getComputedStyle(this.host);
      const bg = lin(parseColour(cs.getPropertyValue('--marble-bg').trim() || '#0a0a0c', this.pg));
      this.colours = {
        bg,
        ink: lin(parseColour(cs.getPropertyValue('--marble-ink').trim() || '#e8e8ec', this.pg)),
        lens: lin(parseColour(cs.getPropertyValue('--marble-lens').trim() || '#ffffff', this.pg)),
        light: bg[0] * 0.3 + bg[1] * 0.59 + bg[2] * 0.11 > 0.5 ? 1 : 0,
      };
    }
    const C = this.colours;
    // The ball is the size of the host it sits in — the page around it is
    // the table it rests on.
    const R = Math.max(6, Math.min(this.hostW || this.w, this.hostH || this.h) / 2 - 1);
    const cx = this.w / 2, cy = this.h / 2;

    const S = Math.max(this.w, this.h);
    // The lamps sit a page's size away from the middle, so the highlights
    // slide across the glass as the ball moves rather than sticking to it.
    const at = v => [cx + v[0] * S * 0.62, cy + v[1] * S * 0.62, v[2] * S];
    const lamp = at(LAMP);
    const L = norm([lamp[0] - cx, lamp[1] - cy, lamp[2] - R]);
    const sx = cx - L[0] / L[2] * R, sy = cy - L[1] / L[2] * R, sr = R / L[2] + R * 0.8;
    // (the shadow and the caustic it focuses are drawn on the page)
    const x0 = Math.min(cx - R * 1.4, sx - sr), y0 = Math.min(cy - R * 1.4, sy - sr);
    const x1 = Math.max(cx + R * 1.4, sx + sr), y1 = Math.max(cy + R * 1.4, sy + sr);

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.prog);
    gl.uniform4f(u.u_box, x0, y0, x1 - x0, y1 - y0);
    gl.uniform2f(u.u_size, this.w, this.h);
    gl.uniform1i(u.u_page, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform1f(u.u_fade, 0.0001);
    gl.uniform3f(u.u_c, cx, cy, R);
    gl.uniform1f(u.u_r, R);
    gl.uniform3f(u.u_L, L[0], L[1], L[2]);
    gl.uniform3f(u.u_mid, this.w / 2, this.h / 2, 0);
    gl.uniform3fv(u.u_win, at(WINDOW));
    gl.uniform3fv(u.u_bulb, at(BULB));
    gl.uniform3fv(u.u_strip, at(STRIP));
    gl.uniform3fv(u.u_bg, C.bg);
    gl.uniform3fv(u.u_ink, C.ink);
    gl.uniform3fv(u.u_lens, C.lens);
    gl.uniform1f(u.u_lt, C.light);
    gl.uniform1f(u.u_px, 1 / this.d);
    gl.uniform1f(u.u_a, 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /** Draw and read the pixels back in the same frame. */
  probe() {
    if (this.dead || !this.supported || !this.w) return null;
    this.draw();
    const gl = this.gl;
    const px = new Uint8Array(this.canvas.width * this.canvas.height * 4);
    gl.readPixels(0, 0, this.canvas.width, this.canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, px);
    let lit = 0, maxAlpha = 0, sum = 0;
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] > 8) lit++;
      if (px[i + 3] > maxAlpha) maxAlpha = px[i + 3];
      sum += px[i] + px[i + 1] + px[i + 2];
    }
    const n = px.length / 4;
    return { lit, maxAlpha, avg: Math.round(sum / (n * 3)) };
  }

  destroy() {
    this.dead = true;
    this.ro?.disconnect();
    this.theme?.disconnect();
    if (this.gl) {
      this.gl.deleteProgram(this.prog);
      this.gl.deleteTexture(this.tex);
      this.gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
    this.canvas.remove();
  }
}

/* ═══════════════════════════════════════════════════════════════════
   PAGE COVERAGE
   ═══════════════════════════════════════════════════════════════════ */

/**
 * Paint the text of `source` into a coverage mask (white on black), in the
 * coordinate space of `region` — the bit of the page the glass will magnify.
 *
 * @param {CanvasRenderingContext2D} g
 * @param {HTMLElement} source        the element whose text is painted
 * @param {DOMRect} region            where on the page the glass sits
 * @param {object}   [opts]
 * @param {number}   [opts.scale=1]
 */
export function paintTextCoverage(g, source, region, opts = {}) {
  if (!source) return;
  const scale = opts.scale ?? 1;
  const box = source.getBoundingClientRect();
  const walk = document.createTreeWalker(source, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const styles = new Map();
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const el = n.parentElement;
    if (!el) continue;
    if (!styles.has(el)) {
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none') { styles.set(el, null); continue; }
      const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      g.font = font;
      const spacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
      styles.set(el, { font, spacing, ascent: g.measureText('Hg').fontBoundingBoxAscent });
    }
    const st = styles.get(el);
    if (!st) continue;
    g.font = st.font;
    if ('letterSpacing' in g) g.letterSpacing = st.spacing;
    const str = n.textContent ?? '';
    for (const m of str.matchAll(/\S+/g)) {
      const i = m.index ?? 0;
      range.setStart(n, i);
      range.setEnd(n, i + m[0].length);
      const rects = range.getClientRects();
      if (!rects.length) continue;
      for (const r of rects) {
        const x = (r.left - region.left) * scale;
        const y = (r.top - region.top) * scale;
        const w = r.width * scale;
        const h = r.height * scale;
        if (x + w < 0 || y + h < 0 || x > region.width || y > region.height) continue;
        g.fillText(m[0], x, y + st.ascent * scale);
      }
    }
  }
  range.detach?.();
}

export { clamp };
