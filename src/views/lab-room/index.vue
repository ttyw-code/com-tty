<template>
  <div ref="container" class="lab-room">
    <!-- 指针锁定时隐藏；pointer-events: none 让点击穿透到 canvas 上触发锁定 -->
    <div
      v-if="mode === 'fps'"
      class="lab-room__hint"
      :class="{ 'is-hidden': locked }"
    >
      <p class="lab-room__title">点击进入实验室</p>
      <p class="lab-room__keys">
        W A S D 移动 · 按住 Shift 快走 · ESC 退出 · V 切回俯瞰
      </p>
    </div>

    <!-- 模式切换：锁定时点不到按钮，所以同时支持 V 键 -->
    <div class="lab-room__switch">
      <button
        type="button"
        class="lab-room__btn"
        :class="{ 'is-active': mode === 'orbit' }"
        @click="setMode('orbit')"
      >
        俯瞰
      </button>
      <button
        type="button"
        class="lab-room__btn"
        :class="{ 'is-active': mode === 'fps' }"
        @click="setMode('fps')"
      >
        漫游
      </button>
    </div>

    <!-- 加载遮罩：贴图、着色器、阴影图都就绪前盖住画布，避免先看到孤零零的灯 -->
    <div
      v-if="loading"
      class="lab-room__loading"
      role="status"
      aria-live="polite"
    >
      实验室加载中…
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onBeforeUnmount } from 'vue'
import * as THREE from 'three'
import { useThree } from '@/utils/3DUtils/useThree'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createWalls } from './labWalls'
import { createLabLightRig } from './labLights'
import { createLabProps } from './labProps'
import {
  FPS_POSE,
  ORBIT_POSE,
  quaternionLookingAt,
  type CameraPose,
} from './cameraPoses'
import { useOrbitView } from './useOrbitView'
import { useFpsView } from './useFpsView'

type ViewMode = 'orbit' | 'fps'

/** 用户要求减少动态效果时把补间压成瞬时，避免镜头扫过引起不适 */
const prefersReducedMotion =
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** 视角切换的过渡时长（秒） */
const TRANSITION = prefersReducedMotion ? 0.001 : 0.7
/** 只在漫游模式下需要显示的封闭墙体 */
const ENCLOSURE_NAMES = ['lab-wall-right', 'lab-wall-front', 'lab-ceiling']

const container = ref<HTMLElement | null>(null)
const mode = ref<ViewMode>('orbit')
/** 首次完整场景渲染出来之前保持遮罩（贴图/着色器/阴影都在遮罩后面准备） */
const loading = ref(true)

const orbitView = useOrbitView(ORBIT_POSE)
const fpsView = useFpsView(FPS_POSE)
const locked = fpsView.locked

const { onReady, onBeforeRender, start } = useThree(container, {
  bgColor: 0x15171c,
  cameraPosition: {
    x: ORBIT_POSE.position.x,
    y: ORBIT_POSE.position.y,
    z: ORBIT_POSE.position.z,
  },
  fov: ORBIT_POSE.fov,
  // 俯瞰控制器自己建，理由见 useOrbitView 顶部注释
  controls: false,
  // 不在初始化完成时立刻开渲染循环：等贴图、compileAsync、预渲染阴影都做完再 start
  autoStart: false,
})

/** 等浏览器真正画完一帧：撤加载遮罩必须等渲染循环接管之后 */
function nextFrame() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve())
  })
}

let sceneCamera: THREE.PerspectiveCamera | null = null
let canvasEl: HTMLCanvasElement | null = null
let enclosureObjects: THREE.Object3D[] = []

/** 视角切换的补间；不为 null 时独占相机，两个控制器都让位 */
let tween: {
  fromPosition: THREE.Vector3
  toPosition: THREE.Vector3
  fromQuaternion: THREE.Quaternion
  toQuaternion: THREE.Quaternion
  fromFov: number
  toFov: number
  elapsed: number
  onDone: (() => void) | null
} | null = null

function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}

function startTransition(pose: CameraPose, onDone?: () => void) {
  if (!sceneCamera) return
  tween = {
    fromPosition: sceneCamera.position.clone(),
    toPosition: pose.position.clone(),
    fromQuaternion: sceneCamera.quaternion.clone(),
    toQuaternion: quaternionLookingAt(pose.position, pose.target),
    fromFov: sceneCamera.fov,
    toFov: pose.fov,
    elapsed: 0,
    onDone: onDone ?? null,
  }
}

/** 封闭墙体只对漫游可见：俯瞰时它们会挡住从外面看进去的视线 */
function setEnclosureVisible(visible: boolean) {
  for (const object of enclosureObjects) object.visible = visible
}

function setMode(next: ViewMode) {
  if (mode.value === next || !sceneCamera) return
  mode.value = next

  if (next === 'orbit') {
    // 锁定时鼠标被浏览器吞掉，先解锁再切
    fpsView.setActive(false)
    orbitView.setActive(false)
    setEnclosureVisible(false)
    startTransition(ORBIT_POSE, () => orbitView.setActive(true))
  } else {
    orbitView.setActive(false)
    // 打开漫游后才响应 canvas 点击；不自动锁定，浏览器要求由用户手势触发
    fpsView.setActive(true)
    setEnclosureVisible(true)
    startTransition(FPS_POSE)
  }
}

/** V 键在两种模式下都生效：锁定时点不到按钮，只能靠键盘切回来 */
function onModeKey(event: KeyboardEvent) {
  if (event.code === 'KeyV') {
    setMode(mode.value === 'fps' ? 'orbit' : 'fps')
  }
}

onReady(async ({ scene, camera, renderer }) => {
  // 本页固定用透视相机（useThree 的默认值），正交相机不支持这里的 fov 过渡
  if (!(camera instanceof THREE.PerspectiveCamera)) return
  sceneCamera = camera

  // 阴影 + 电影感色调映射：必须赶在任何材质创建之前设置，
  // 后面的材质编译 shader 时才会带上阴影宏，运行时改要逐个 needsUpdate
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  // 房间、灯具、台子全部静态：12 盏投影灯只在下面预渲染时烘一次阴影图，
  // 不能每帧重算（那是切页后持续掉帧的元凶）。以后加可移动投影物要手动置 needsUpdate
  renderer.shadowMap.autoUpdate = false
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.0

  // 先把贴图请求发出去，让下载/解码和下面的 PMREM、灯具构建并行
  const wallsPromise = createWalls({
    anisotropy: renderer.capabilities.getMaxAnisotropy(),
    enclosed: true,
  })

  const pmrem = new THREE.PMREMGenerator(renderer)
  try {
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    // 环境贴图只留一点点，负责釉面地板的反射；漫反射照明交给顶灯
    scene.environmentIntensity = 0.12
  } catch (error) {
    // 环境贴图失败的机器（比如无 GPU 的软件渲染）不该让整个场景黑掉，退回直接光
    console.error('create environment map failed:', error)
  } finally {
    pmrem.dispose()
  }

  // 环境光只负责兜底：让阴影里的墙面不至于死黑，明暗关系全部交给顶灯
  scene.add(new THREE.HemisphereLight(0xdfe8f2, 0x7c756c, 0.24))
  scene.add(new THREE.AmbientLight(0xffffff, 0.06))

  // 前上方一点冷色天光（不投影）给朝向镜头的墙面一点层次，避免纯平的灰
  const fill = new THREE.DirectionalLight(0xcdd8e3, 0.18)
  fill.position.set(2, 6, 6)
  scene.add(fill)

  // 顶灯、占位实验台先建好，但先不进场景
  const lightRig = createLabLightRig()
  const props = createLabProps()
  // 等墙/地/顶贴图到位（失败会各自退回纯色，不会 reject）
  const { group: room } = await wallsPromise

  // 一次性入场景：加载期间不会先冒出四盏灯悬在空背景里
  scene.add(room, lightRig.lights, lightRig.fixtures, props)

  enclosureObjects = ENCLOSURE_NAMES.map((name) =>
    room.getObjectByName(name),
  ).filter((object): object is THREE.Object3D => Boolean(object))
  // 灯具吊在天花板下面，俯瞰时跟着天花板一起隐藏，灯本身（lights）始终保留
  enclosureObjects.push(lightRig.fixtures)
  setEnclosureVisible(mode.value === 'fps')

  canvasEl = renderer.domElement
  orbitView.attach(camera, canvasEl)
  fpsView.attach(camera, canvasEl)
  window.addEventListener('keydown', onModeKey)

  // 首帧的大开销全放在遮罩后面：
  // 1) compileAsync 异步编译 12 灯 + 阴影的大 shader（不冻结主线程做同步编译）
  // 2) 手动预渲染一帧：上传 2K 贴图 + 烘 12 张阴影图（shadowMap.autoUpdate=false 后仅此一次）
  // 3) 再启动渲染循环、等两帧确认画面出过，最后撤遮罩
  try {
    await renderer.compileAsync(scene, camera)
  } catch (error) {
    console.error('compile lab room materials failed:', error)
  }
  renderer.shadowMap.needsUpdate = true
  renderer.render(scene, camera)
  start()

  await nextFrame()
  await nextFrame()
  loading.value = false
})

onBeforeRender(({ delta }) => {
  const camera = sceneCamera
  if (!camera) return

  // 补间期间独占相机：两个控制器都别插手，否则会和补间抢位置
  if (tween) {
    tween.elapsed += delta
    const raw = Math.min(1, tween.elapsed / TRANSITION)
    const k = easeInOutCubic(raw)

    camera.position.lerpVectors(tween.fromPosition, tween.toPosition, k)
    camera.quaternion.slerpQuaternions(
      tween.fromQuaternion,
      tween.toQuaternion,
      k,
    )
    const fov = THREE.MathUtils.lerp(tween.fromFov, tween.toFov, k)
    if (Math.abs(camera.fov - fov) > 1e-4) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }

    if (raw >= 1) {
      const onDone = tween.onDone
      tween = null
      onDone?.()
    }
    return
  }

  if (mode.value === 'orbit') {
    orbitView.update()
    return
  }

  fpsView.update(camera, delta)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onModeKey)
  orbitView.dispose()
  fpsView.dispose()
  sceneCamera = null
  canvasEl = null
  enclosureObjects = []
  tween = null
})
</script>

<style scoped>
.lab-room {
  position: relative;
  margin: auto;
  width: 100%;
  height: 100%;
}

/* 加载遮罩：盖住画布与右上角切换按钮，等完整场景首帧出来才撤 */
.lab-room__loading {
  position: absolute;
  inset: 0;
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #15171c;
  color: rgb(255 255 255 / 72%);
  font-size: 14px;
  letter-spacing: 0.08em;
}

.lab-room__hint {
  position: absolute;
  inset: 0;
  /* canvas 是后插入的绝对定位元素，不给层级会被盖住 */
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  /* 点击要穿透到 canvas 上，否则 PointerLock 拿不到用户手势 */
  pointer-events: none;
  color: rgb(255 255 255 / 88%);
  background: rgb(10 12 14 / 42%);
  backdrop-filter: blur(2px);
  transition: opacity 220ms ease;
}

.lab-room__hint.is-hidden {
  opacity: 0;
}

.lab-room__title {
  margin: 0;
  font-size: 16px;
  letter-spacing: 0.08em;
}

.lab-room__keys {
  margin: 0;
  font:
    12px/1.6 ui-monospace,
    consolas,
    monospace;
  color: rgb(255 255 255 / 55%);
}

.lab-room__switch {
  position: absolute;
  top: 16px;
  right: 16px;
  /* 要比 canvas 和提示层都高，否则点不到 */
  z-index: 2;
  display: flex;
  gap: 2px;
  padding: 3px;
  border-radius: 999px;
  background: rgb(10 12 14 / 55%);
  backdrop-filter: blur(6px);
}

.lab-room__btn {
  padding: 6px 16px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: rgb(255 255 255 / 55%);
  font-size: 12px;
  letter-spacing: 0.05em;
  cursor: pointer;
  transition:
    background 160ms ease,
    color 160ms ease;
}

.lab-room__btn:hover {
  color: rgb(255 255 255 / 88%);
}

.lab-room__btn.is-active {
  background: rgb(255 255 255 / 88%);
  color: rgb(16 18 20);
}
</style>
