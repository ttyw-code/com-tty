<template>
  <section class="shader-quad">
    <div ref="container" class="shader-quad__canvas"></div>
    <div
      v-show="cursorVisible"
      ref="cursorEl"
      class="shader-quad__cursor"
      :class="{ 'is-down': pressed }"
      aria-hidden="true"
    ></div>
    <p class="shader-quad__hint">
      移动鼠标拨开液态铬 · 按住来回用力搓可磨穿到底层终端
    </p>
  </section>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import * as THREE from 'three'
import { useThree, type FrameContext } from '@/utils/3DUtils/useThree'
import quadVert from './ferroQuad.vert.glsl'
import simFrag from './ferroSim.frag.glsl'
import renderFrag from './ferroRender.frag.glsl'
import { createFerroUnderlay } from './ferroUnderlay'

/**
 * 全屏磁流体（液态金属）实验：
 * - 模拟 pass（ferroSim.frag.glsl）：CPU 不参与，30k 格高度场在 GPU 上 ping-pong 步进。
 *   R=h 高度，G=v 速度，B=agitation 搅动/磨损，A=细涟漪。
 * - 渲染 pass（ferroRender.frag.glsl）：屏幕空间高度场求法线 → 解析摄影棚反射 + 薄膜干涉；
 *   当原始高度被指针搓到 -0.56 以下，混合到预先画好的“玻璃底层终端”（ferroUnderlay.ts）。
 *
 * 指针像手指一样只下压、堆岸、按速度平方推船头波；反复摩擦会累积 agitation，
 * 让沟槽目标深度降到 -0.52 以下（直到 FLOOR_H = -0.62），“擦穿”才真正发生。
 */
const container = ref<HTMLElement | null>(null)
const cursorEl = ref<HTMLElement | null>(null)
const cursorVisible = ref(false)
const pressed = ref(false)

type PointerState = {
  x: number
  y: number
  px: number
  py: number
  vx: number
  vy: number
  inside: boolean
  down: boolean
  fresh: boolean
  grip: number
}

// 坐标统一用“屏幕高度”归一化：y ∈ [0,1]，x ∈ [0,aspect]
const pointer: PointerState = {
  x: 0,
  y: 0,
  px: 0,
  py: 0,
  vx: 0,
  vy: 0,
  inside: false,
  down: false,
  fresh: true,
  grip: 0,
}

let rendererRef: THREE.WebGLRenderer | null = null
let underlayTexture: THREE.CanvasTexture | null = null
let stateRead: THREE.WebGLRenderTarget | null = null
let stateWrite: THREE.WebGLRenderTarget | null = null
let removeListeners: (() => void) | null = null
let simWidth = 0
let simHeight = 0
let aspect = 1

const simScene = new THREE.Scene()
const simCamera = new THREE.Camera()

const simMaterial = new THREE.RawShaderMaterial({
  vertexShader: quadVert,
  fragmentShader: simFrag,
  depthTest: false,
  depthWrite: false,
  uniforms: {
    uState: { value: null as THREE.Texture | null },
    uSimSize: { value: new THREE.Vector2(1, 1) },
    uDt: { value: 1 / 60 },
    uPointer: { value: new THREE.Vector2(0.5, 0.5) },
    uPointerVel: { value: new THREE.Vector2(0, 0) },
    uGrip: { value: 0 },
    uPressed: { value: 0 },
    uAspect: { value: 1 },
  },
})

const renderMaterial = new THREE.RawShaderMaterial({
  vertexShader: quadVert,
  fragmentShader: renderFrag,
  depthTest: false,
  depthWrite: false,
  uniforms: {
    uState: { value: null as THREE.Texture | null },
    uUnderlay: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uSimSize: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 },
    uAspect: { value: 1 },
  },
})

const simGeometry = new THREE.PlaneGeometry(2, 2)
const simMesh = new THREE.Mesh(simGeometry, simMaterial)
simMesh.frustumCulled = false
simScene.add(simMesh)

const displayGeometry = new THREE.PlaneGeometry(2, 2)
const displayMesh = new THREE.Mesh(displayGeometry, renderMaterial)
displayMesh.frustumCulled = false

const { onReady, onBeforeRender, size } = useThree(container, {
  bgColor: 0x000000,
  controls: false,
  onResize: () => applySize(),
})

function makeStateTarget(w: number, h: number) {
  return new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    depthBuffer: false,
    stencilBuffer: false,
    generateMipmaps: false,
  })
}

/** 分辨率变化时重建模拟纹理并清零；模拟格数保持 ~30k */
function applySize() {
  const renderer = rendererRef
  const width = size.value.width
  const height = size.value.height
  if (!renderer || !width || !height) return

  aspect = width / height
  const targetH = Math.round(Math.sqrt(60000 / Math.max(aspect, 0.35)))
  const nextH = Math.max(96, Math.min(260, targetH))
  const nextW = Math.max(64, Math.round(nextH * aspect))

  const drawing = renderer.getDrawingBufferSize(new THREE.Vector2())
  renderMaterial.uniforms.uResolution.value.copy(drawing)
  renderMaterial.uniforms.uAspect.value = aspect
  simMaterial.uniforms.uAspect.value = aspect

  if (stateRead && stateWrite && nextW === simWidth && nextH === simHeight) {
    return
  }

  simWidth = nextW
  simHeight = nextH
  stateRead?.dispose()
  stateWrite?.dispose()
  stateRead = makeStateTarget(nextW, nextH)
  stateWrite = makeStateTarget(nextW, nextH)

  // 新纹理清零：静止液面 h=0、速度/搅动/涟漪都为 0
  renderer.setRenderTarget(stateRead)
  renderer.clear()
  renderer.setRenderTarget(stateWrite)
  renderer.clear()
  renderer.setRenderTarget(null)

  simMaterial.uniforms.uSimSize.value.set(nextW, nextH)
  renderMaterial.uniforms.uSimSize.value.set(nextW, nextH)
}

function readPointer(ev: PointerEvent) {
  const el = rendererRef?.domElement
  if (!el) return
  const rect = el.getBoundingClientRect()
  if (!rect.width || !rect.height) return

  const x = (ev.clientX - rect.left) / rect.height
  const y = 1 - (ev.clientY - rect.top) / rect.height
  if (pointer.fresh) {
    pointer.px = x
    pointer.py = y
    pointer.vx = 0
    pointer.vy = 0
    pointer.fresh = false
  }
  pointer.x = x
  pointer.y = y
  pointer.inside = true

  if (cursorEl.value && ev.pointerType !== 'touch') {
    const cx = ev.clientX - rect.left
    const cy = ev.clientY - rect.top
    cursorEl.value.style.transform = `translate3d(${cx}px, ${cy}px, 0)`
    cursorVisible.value = true
  }
}

onReady(({ scene, renderer }) => {
  rendererRef = renderer

  underlayTexture = createFerroUnderlay()
  renderMaterial.uniforms.uUnderlay.value = underlayTexture

  scene.add(displayMesh)

  const canvasEl = renderer.domElement
  canvasEl.style.cursor = 'none'
  canvasEl.style.touchAction = 'none'

  const onMove = (ev: PointerEvent) => readPointer(ev)

  const onDown = (ev: PointerEvent) => {
    pointer.down = true
    pressed.value = true
    if (ev.pointerType !== 'mouse') {
      pointer.fresh = true
      pointer.inside = true
    }
    readPointer(ev)
  }

  const onUp = (ev: PointerEvent) => {
    pointer.down = false
    pressed.value = false
    if (ev.pointerType !== 'mouse') {
      pointer.inside = false
      pointer.fresh = true
      cursorVisible.value = false
    }
  }

  const onCancel = () => {
    pointer.down = false
    pointer.inside = false
    pointer.fresh = true
    pressed.value = false
    cursorVisible.value = false
  }

  const onLeave = () => {
    pointer.down = false
    pointer.inside = false
    pointer.fresh = true
    pressed.value = false
    cursorVisible.value = false
  }

  canvasEl.addEventListener('pointermove', onMove)
  canvasEl.addEventListener('pointerdown', onDown)
  canvasEl.addEventListener('pointerleave', onLeave)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onCancel)

  removeListeners = () => {
    canvasEl.removeEventListener('pointermove', onMove)
    canvasEl.removeEventListener('pointerdown', onDown)
    canvasEl.removeEventListener('pointerleave', onLeave)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onCancel)
  }
  canvasEl.style.cursor = 'none'

  applySize()
})

onBeforeRender((ctx: FrameContext) => {
  const renderer = rendererRef
  if (!renderer || !stateRead || !stateWrite) return

  const dt = ctx.delta > 0 ? Math.min(ctx.delta, 0.05) : 1 / 60
  const real = Math.min(Math.max(ctx.delta, 1 / 240), 0.25)

  // 指针速度与 grip 平滑（沿用原引擎的 28/s、8/s 松弛）
  const ivx = (pointer.x - pointer.px) / real
  const ivy = (pointer.y - pointer.py) / real
  const kv = 1 - Math.exp(-dt * 28)
  pointer.vx += (ivx - pointer.vx) * kv
  pointer.vy += (ivy - pointer.vy) * kv
  pointer.grip +=
    ((pointer.inside ? 1 : 0) - pointer.grip) * (1 - Math.exp(-dt * 8))

  const simU = simMaterial.uniforms
  simU.uAspect.value = aspect
  simU.uPointer.value.set(aspect > 0 ? pointer.x / aspect : 0.5, pointer.y)
  simU.uPointerVel.value.set(pointer.vx, pointer.vy)
  simU.uGrip.value = pointer.grip
  simU.uPressed.value = pointer.down ? 1 : 0

  // 低帧率时拆子步，单步不超过 1/60s
  const steps = Math.max(1, Math.min(4, Math.ceil(dt / (1 / 60) - 0.02)))
  const subDt = dt / steps
  let read = stateRead
  let write = stateWrite
  for (let i = 0; i < steps; i++) {
    simMaterial.uniforms.uDt.value = subDt
    simMaterial.uniforms.uState.value = read.texture
    renderer.setRenderTarget(write)
    renderer.render(simScene, simCamera)
    const tmp = read
    read = write
    write = tmp
  }
  stateRead = read
  stateWrite = write
  renderer.setRenderTarget(null)

  renderMaterial.uniforms.uState.value = read.texture
  renderMaterial.uniforms.uTime.value = ctx.elapsed

  pointer.px = pointer.x
  pointer.py = pointer.y
})

onBeforeUnmount(() => {
  removeListeners?.()
  removeListeners = null
  rendererRef?.setRenderTarget(null)
  stateRead?.dispose()
  stateWrite?.dispose()
  stateRead = null
  stateWrite = null
  underlayTexture?.dispose()
  underlayTexture = null
  simGeometry.dispose()
  displayGeometry.dispose()
  simMaterial.dispose()
  renderMaterial.dispose()
  rendererRef = null
})
</script>

<style scoped lang="scss">
.shader-quad {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #000;
}

.shader-quad__canvas {
  width: 100%;
  height: 100%;
}

/* 自定义指针：一个细环，按下时缩小 */
.shader-quad__cursor {
  position: absolute;
  top: 0;
  left: 0;
  width: 30px;
  height: 30px;
  margin: -15px 0 0 -15px;
  border: 1px solid rgb(255 255 255 / 62%);
  border-radius: 50%;
  box-shadow:
    0 0 12px rgb(150 240 255 / 22%),
    inset 0 0 8px rgb(150 240 255 / 16%);
  pointer-events: none;
  z-index: 2;
  transition:
    width 140ms ease,
    height 140ms ease,
    margin 140ms ease,
    border-color 140ms ease;
}

.shader-quad__cursor.is-down {
  width: 18px;
  height: 18px;
  margin: -9px 0 0 -9px;
  border-color: rgb(255 255 255 / 85%);
}

.shader-quad__hint {
  position: absolute;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  margin: 0;
  padding: 6px 12px;
  border-radius: 999px;
  background: rgb(0 0 0 / 45%);
  color: rgb(255 255 255 / 80%);
  font-size: 13px;
  white-space: nowrap;
  pointer-events: none;
  z-index: 3;
}
</style>
