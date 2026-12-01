/**
 * A raster node: one shader on one canvas, painted inside the same tree as every other node.
 *
 * The rules this file exists to keep, each of them learned from the platform rather than invented:
 *
 * - **A lost context is a state, not a failure.** Android WebView drops GL contexts under memory
 *   pressure far more often than a program fails to compile. `webglcontextlost` is prevented and the
 *   still holds the look; `webglcontextrestored` recompiles and resumes. The states a gate can read
 *   are `init`, `running`, `still` (one frame drawn, motion off), `fallback` (no WebGL2), `lost` and
 *   `failed` (a program that will not compile).
 * - **The read-back happens in the frame callback.** `readPixels` outside the callback returns zeros
 *   unless `preserveDrawingBuffer` is on, and that option costs frame time on a phone. So the checksum
 *   is taken immediately after the draw, in the same callback, and written as
 *   `data-shader-frame="<count>:<checksum>"` — the counter and the hash travel together, so a gate
 *   cannot mistake two reads of one frame for two frames.
 * - **The backing store is capped.** The face is 948 px wide and the device pixel ratio is 2.6; a
 *   full-rate canvas that size is 6.7 Mpx per frame. Grain is low-frequency, so the canvas renders at
 *   the device ratio up to 1.5 and at most a million pixels, then scales.
 * - **Motion is opt-out.** `prefers-reduced-motion: reduce` draws one frame and stops; a hidden tab and
 *   an off-screen canvas pause the loop; unmount releases the context.
 */
import { useEffect, useRef } from 'react'

import type { RasterNode } from '../contracts/render'

const VERTEX = `#version 300 es
out vec2 v_uv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  v_uv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`

/* Four octaves of value noise at the still's own base frequency (0.28 per px, 120 px tile), drifting
   along the same 120 px / 14 s path the CSS still rides. Grey value is the noise, alpha the grain. */
const FRAGMENT = `#version 300 es
precision highp float;

in vec2 v_uv;
uniform vec2 u_resolution;
uniform float u_grain;
uniform float u_seed;
uniform float u_time;
out vec4 outColour;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21) + u_seed * 0.137);
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float value(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(cell);
  float b = hash(cell + vec2(1.0, 0.0));
  float c = hash(cell + vec2(0.0, 1.0));
  float d = hash(cell + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

void main() {
  vec2 px = v_uv * u_resolution + vec2(u_time * 8.571428, u_time * 8.571428);
  float grain = 0.0;
  float amplitude = 0.5;
  float frequency = 0.28;
  for (int octave = 0; octave < 4; octave += 1) {
    grain += amplitude * value(px * frequency);
    frequency *= 2.0;
    amplitude *= 0.5;
  }
  outColour = vec4(vec3(grain), u_grain);
}
`

/** One frame's checksum, over the pixels read back in the same callback that drew them. */
function checksum(pixels: Uint8Array): string {
  let hash = 2166136261
  for (let index = 0; index < pixels.length; index += 1) {
    hash ^= pixels[index] as number
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)
  if (!shader) throw new Error('shader allocation failed')
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? 'no shader log'
    gl.deleteShader(shader)
    throw new Error(log)
  }
  return shader
}

function link(gl: WebGL2RenderingContext): WebGLProgram {
  const program = gl.createProgram()
  if (!program) throw new Error('program allocation failed')
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX)
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT)
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  gl.deleteShader(vertex)
  gl.deleteShader(fragment)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program) ?? 'no program log'
    gl.deleteProgram(program)
    throw new Error(log)
  }
  return program
}

const MAX_PIXELS = 1_000_000

export function ShaderSurface({ node }: { node: RasterNode }) {
  const host = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const element = host.current
    const surface = canvas.current
    if (!element || !surface) return

    const still = node.still ? `url("${node.still}")` : ''
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let gl: WebGL2RenderingContext | null = null
    let program: WebGLProgram | null = null
    let grainUniform: WebGLUniformLocation | null = null
    let seedUniform: WebGLUniformLocation | null = null
    let timeUniform: WebGLUniformLocation | null = null
    let resolutionUniform: WebGLUniformLocation | null = null
    let raf = 0
    let frame = 0
    let started = 0
    let running = false
    const sample = new Uint8Array(16 * 16 * 4)

    /** The state the gate reads; one writer, so two attributes can never disagree. */
    const setState = (state: string, detail?: string) => {
      element.dataset.shaderState = state
      if (detail) element.dataset.shaderError = detail
      else delete element.dataset.shaderError
      /* Running or still: the canvas is the look, so the still underneath would double the grain. */
      element.style.backgroundImage = state === 'running' || state === 'still' ? 'none' : still
    }

    const stop = () => {
      running = false
      if (raf) cancelAnimationFrame(raf)
      raf = 0
    }

    const draw = (seconds: number) => {
      if (!gl || !program) return
      const begun = performance.now()
      gl.viewport(0, 0, surface.width, surface.height)
      gl.useProgram(program)
      gl.uniform2f(resolutionUniform, surface.clientWidth, surface.clientHeight)
      gl.uniform1f(grainUniform, Math.min(0.5, Math.max(0, node.params.grain) / 200))
      gl.uniform1f(seedUniform, node.params.seed)
      gl.uniform1f(timeUniform, seconds)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      /* The read-back is in this callback on purpose: outside it the drawing buffer is cleared and
         `readPixels` would return zeros, which is a false failure a gate would believe. */
      gl.readPixels(
        Math.max(0, Math.floor(surface.width / 2) - 8),
        Math.max(0, Math.floor(surface.height / 2) - 8),
        16,
        16,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        sample,
      )
      frame += 1
      element.dataset.shaderFrame = `${frame}:${checksum(sample)}`
      element.dataset.shaderMs = (performance.now() - begun).toFixed(2)
    }

    const resize = () => {
      const width = element.clientWidth || 1
      const height = element.clientHeight || 1
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5)
      const capped = Math.min(ratio, Math.sqrt(MAX_PIXELS / (width * height)))
      const scale = Math.max(0.5, capped)
      surface.width = Math.max(1, Math.round(width * scale))
      surface.height = Math.max(1, Math.round(height * scale))
      surface.dataset.shaderScale = scale.toFixed(2)
    }

    const tick = (now: number) => {
      if (!running) return
      draw((now - started) / 1000)
      raf = requestAnimationFrame(tick)
    }

    const resume = () => {
      if (!gl || !program) return
      if (reduced.matches) {
        /* One frame, and only ever one: the observer and the visibility listener both call `resume`, so a
           second draw here would make "reduced motion" mean "two frames". */
        if (frame === 0) draw(0)
        setState('still')
        return
      }
      if (!running) {
        running = true
        started = performance.now()
        raf = requestAnimationFrame(tick)
      }
      setState('running')
    }

    /** Build (or rebuild, after a restore) everything a frame needs. */
    const init = () => {
      resize()
      if (!gl) {
        gl = surface.getContext('webgl2', {
          alpha: true,
          antialias: false,
          premultipliedAlpha: false,
          preserveDrawingBuffer: false,
          powerPreference: 'low-power',
        })
      }
      if (!gl) {
        setState('fallback')
        return
      }
      try {
        if (!program) {
          program = link(gl)
          grainUniform = gl.getUniformLocation(program, 'u_grain')
          seedUniform = gl.getUniformLocation(program, 'u_seed')
          timeUniform = gl.getUniformLocation(program, 'u_time')
          resolutionUniform = gl.getUniformLocation(program, 'u_resolution')
        }
      } catch (error) {
        program = null
        setState('failed', error instanceof Error ? error.message : 'shader failed')
        return
      }
      resume()
    }

    const onLost = (event: Event) => {
      /* Preventing the default is what makes a restore possible at all. */
      event.preventDefault()
      stop()
      program = null
      setState('lost')
    }
    const onRestored = () => {
      init()
    }
    const onVisibility = () => {
      if (document.hidden) {
        stop()
        setState('running')
        return
      }
      resume()
    }
    const onMotionChange = () => {
      stop()
      resume()
    }
    const observer =
      typeof IntersectionObserver === 'undefined'
        ? null
        : new IntersectionObserver((entries) => {
            const visible = entries.some((entry) => entry.isIntersecting)
            if (!visible) stop()
            else if (element.dataset.shaderState === 'running' || element.dataset.shaderState === 'still') resume()
          })
    observer?.observe(element)

    surface.addEventListener('webglcontextlost', onLost)
    surface.addEventListener('webglcontextrestored', onRestored)
    document.addEventListener('visibilitychange', onVisibility)
    reduced.addEventListener('change', onMotionChange)
    const onResize = () => {
      stop()
      resize()
      resume()
    }
    window.addEventListener('resize', onResize)

    init()

    return () => {
      stop()
      observer?.disconnect()
      surface.removeEventListener('webglcontextlost', onLost)
      surface.removeEventListener('webglcontextrestored', onRestored)
      document.removeEventListener('visibilitychange', onVisibility)
      reduced.removeEventListener('change', onMotionChange)
      window.removeEventListener('resize', onResize)
      if (gl) {
        gl.getExtension('WEBGL_lose_context')?.loseContext()
        program = null
      }
    }
  }, [node.shader, node.params.grain, node.params.seed, node.still])

  return (
    <div
      ref={host}
      data-shader={node.shader}
      data-shader-state="init"
      data-shader-still={node.still ? 'seeded' : undefined}
      data-shader-seed={String(node.params.seed)}
      data-shader-grain={String(node.params.grain)}
      style={{
        position: 'absolute',
        left: `${node.rect.x}%`,
        top: `${node.rect.y}%`,
        width: `${node.rect.w}%`,
        height: `${node.rect.h}%`,
        backgroundImage: node.still ? `url("${node.still}")` : undefined,
        backgroundRepeat: node.still ? 'repeat' : undefined,
        backgroundSize: node.still ? '120px 120px' : undefined,
        pointerEvents: 'none',
        opacity: node.opacity,
        borderRadius: node.radius,
      }}
    >
      <canvas
        ref={canvas}
        aria-hidden
        data-shader-canvas
        style={{ position: 'absolute', inset: 0, display: 'block', width: '100%', height: '100%' }}
      />
    </div>
  )
}
