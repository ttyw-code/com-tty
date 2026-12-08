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
  </div>
</template>

<script setup lang="ts">
import { ref, onBeforeUnmount } from 'vue'
import * as THREE from 'three'
// 指到具体文件，不走 Addons.js 桶文件（r168 那个 SkyMesh 会让 build 挂掉）
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { useThree } from '@/utils/3DUtils/useThree'
import { ROOM, createWalls } from './labWalls'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

type ViewMode = 'orbit' | 'fps'

/** 眼高：按成年人站着 1.62m，看实验台刚好俯视一点 */
const EYE_HEIGHT = 1.62
/** 与墙面保持的距离，避免贴脸时看到墙板厚度和背面 */
const WALL_MARGIN = 0.5
const WALK_SPEED = 2
const RUN_SPEED = 4.2
/** 加减速的平滑系数，越大越"跟手"、越小越滑 */
const ACCEL_LAMBDA = 12
/** 视角切换的过渡时长（秒） */
const TRANSITION = 0.7

/** 俯瞰机位：站在房间右前方外侧斜看进去。房间 12×6.5，机位要拉到 11m 外才装得下 */
const ORBIT_POSE = {
  position: new THREE.Vector3(5.2, 2.9, 7.2),
  target: new THREE.Vector3(0, 1.5, -3),
  fov: 50,
}
/** 漫游机位：站在房间靠门口，面朝里墙 */
const FPS_POSE = {
  position: new THREE.Vector3(0, EYE_HEIGHT, -1.4),
  target: new THREE.Vector3(0, EYE_HEIGHT, -ROOM.depth),
  fov: 65,
}

const container = ref<HTMLElement | null>(null)
const mode = ref<ViewMode>('orbit')
/** 指针锁定状态：只用来控制提示层显隐 */
const locked = ref(false)

const { onReady, onBeforeRender } = useThree(container, {
  bgColor: 0x15171c,
  cameraPosition: {
    x: ORBIT_POSE.position.x,
    y: ORBIT_POSE.position.y,
    z: ORBIT_POSE.position.z,
  },
  fov: ORBIT_POSE.fov,
  // 必须自己建 OrbitControls：useThree 的循环每帧都调 controls.update()，
  // 而 OrbitControls.update() 不看 enabled，末尾还会 lookAt(target)，
  // 会把 PointerLockControls 刚转好的朝向每帧掰回去 → 漫游时镜头抖
  controls: false,
})

const keys = {
  forward: false,
  backward: false,
  left: false,
  right: false,
  run: false,
}

// 每帧复用的临时向量，避免在渲染循环里 new
const velocity = new THREE.Vector3()
const forwardDir = new THREE.Vector3()
const rightDir = new THREE.Vector3()
const wishDir = new THREE.Vector3()
const UP = new THREE.Vector3(0, 1, 0)

let sceneCamera: THREE.PerspectiveCamera | null = null
let orbitControls: OrbitControls | null = null
let fpsControls: PointerLockControls | null = null
let canvasEl: HTMLCanvasElement | null = null
/** 只在漫游时需要显示的封闭墙体 */
let enclosureObjects: THREE.Object3D[] = []

/** 视角切换的补间；不为 null 时独占相机，其它控制都让位 */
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

/** 把"站在某处看向某点"换算成四元数，补间用 */
function quaternionLookingAt(position: THREE.Vector3, target: THREE.Vector3) {
  const probe = new THREE.Object3D()
  probe.position.copy(position)
  probe.lookAt(target)
  return probe.quaternion.clone()
}

function startTransition(pose: typeof ORBIT_POSE, onDone?: () => void) {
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
    // 锁定时鼠标被吞掉，先解锁再切
    fpsControls?.unlock()
    resetKeys()
    if (orbitControls) orbitControls.enabled = false
    setEnclosureVisible(false)
    startTransition(ORBIT_POSE, () => {
      if (!orbitControls) return
      orbitControls.target.copy(ORBIT_POSE.target)
      orbitControls.enabled = true
      orbitControls.update()
    })
  } else {
    if (orbitControls) orbitControls.enabled = false
    setEnclosureVisible(true)
    // 漫游不自动锁定指针，等用户点一下 canvas —— 浏览器要求用户手势
    startTransition(FPS_POSE)
  }
}

function onKeyDown(event: KeyboardEvent) {
  // V 键在两种模式下都生效：锁定时点不到按钮，只能靠键盘切回来
  if (event.code === 'KeyV') {
    setMode(mode.value === 'fps' ? 'orbit' : 'fps')
    return
  }
  if (!fpsControls?.isLocked) return
  switch (event.code) {
    case 'KeyW':
      keys.forward = true
      break
    case 'KeyS':
      keys.backward = true
      break
    case 'KeyA':
      keys.left = true
      break
    case 'KeyD':
      keys.right = true
      break
    case 'ShiftLeft':
    case 'ShiftRight':
      keys.run = true
      break
  }
}

function onKeyUp(event: KeyboardEvent) {
  switch (event.code) {
    case 'KeyW':
      keys.forward = false
      break
    case 'KeyS':
      keys.backward = false
      break
    case 'KeyA':
      keys.left = false
      break
    case 'KeyD':
      keys.right = false
      break
    case 'ShiftLeft':
    case 'ShiftRight':
      keys.run = false
      break
  }
}

/** 所有按键复位：解锁后如果还按着 W，再进来会自己往前走 */
function resetKeys() {
  keys.forward = false
  keys.backward = false
  keys.left = false
  keys.right = false
  keys.run = false
  velocity.set(0, 0, 0)
}

function onCanvasClick() {
  if (mode.value === 'fps') fpsControls?.lock()
}

/** 把人关在房间里：只在水平面上夹紧，y 由眼高固定 */
function clampInsideRoom(position: THREE.Vector3) {
  const halfWidth = ROOM.width / 2 - WALL_MARGIN
  position.x = THREE.MathUtils.clamp(position.x, -halfWidth, halfWidth)
  // 房间在 z ∈ [-depth, 0]，两头都留出 margin
  position.z = THREE.MathUtils.clamp(
    position.z,
    -ROOM.depth + WALL_MARGIN,
    -WALL_MARGIN,
  )
}

onReady(async ({ scene, camera, renderer }) => {
  // 本页固定用透视相机（useThree 的默认值），正交相机不支持这里的 fov 过渡
  sceneCamera = camera instanceof THREE.PerspectiveCamera ? camera : null

  // 实验室是顶部荧光灯均匀照明：环境贴图 + 半球光打底，
  // 方向光只留一点用来区分三面墙的朝向，不要摄影棚那种硬阴影
  const pmrem = new THREE.PMREMGenerator(renderer)
  try {
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    // RoomEnvironment 本身不是均匀的（有灯箱也有暗角），IBL 给太多会让
    // 两面朝向不同的墙一亮一灰，这里压到只负责一点点反射
    scene.environmentIntensity = 0.25
  } catch (error) {
    // 环境贴图失败的机器（比如无 GPU 的软件渲染）不该让整个场景黑掉，退回直接光
    console.error('create environment map failed:', error)
  } finally {
    pmrem.dispose()
  }

  // 顶灯当环境光用：半球光给大方向（天棚亮、地面反射暗），
  // 再补一层很弱的平行光区分三个面的朝向，避免浅色墙被推到纯白
  scene.add(new THREE.HemisphereLight(0xf7faff, 0xcfd4cf, 0.85))
  scene.add(new THREE.AmbientLight(0xffffff, 0.5))

  const lamp = new THREE.DirectionalLight(0xffffff, 0.15)
  lamp.position.set(4, 8, 3)
  scene.add(lamp)

  // 四面墙 + 天花板都建出来，俯瞰时再把挡视线的几面藏掉
  const { group: room } = await createWalls({
    anisotropy: renderer.capabilities.getMaxAnisotropy(),
    enclosed: true,
  })
  scene.add(room)

  enclosureObjects = ['lab-wall-right', 'lab-wall-front', 'lab-ceiling']
    .map((name) => room.getObjectByName(name))
    .filter((object): object is THREE.Object3D => Boolean(object))
  setEnclosureVisible(mode.value === 'fps')

  canvasEl = renderer.domElement

  // 俯瞰控制器自己建：只有 orbit 模式才调它的 update()（见 onBeforeRender）
  orbitControls = new OrbitControls(camera, canvasEl)
  orbitControls.enableDamping = true
  orbitControls.target.copy(ORBIT_POSE.target)
  orbitControls.update()

  fpsControls = new PointerLockControls(camera, canvasEl)
  fpsControls.pointerSpeed = 0.9
  fpsControls.addEventListener('lock', () => {
    locked.value = true
  })
  fpsControls.addEventListener('unlock', () => {
    locked.value = false
    resetKeys()
  })

  canvasEl.addEventListener('click', onCanvasClick)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
})

onBeforeRender(({ delta }) => {
  // 全程用收窄过的 sceneCamera，ctx 里的 camera 是透视/正交联合类型
  const camera = sceneCamera
  if (!camera) return

  // 补间期间独占相机：两个控制器都别插手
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
    // 阻尼需要每帧 update 才会平滑停下。
    // ⚠️ fps 模式下绝对不能调：update() 末尾会 lookAt(target)，把转头结果每帧掰回去
    orbitControls?.update()
    return
  }

  if (!fpsControls?.isLocked) return

  // 只用水平分量：抬头看天花板时不该走得比平视快
  camera.getWorldDirection(forwardDir)
  forwardDir.y = 0
  // 完全垂直时会退化成零向量，normalize 会得到 NaN
  if (forwardDir.lengthSq() < 1e-6) forwardDir.set(0, 0, -1)
  forwardDir.normalize()
  rightDir.crossVectors(forwardDir, UP).normalize()

  wishDir.set(0, 0, 0)
  if (keys.forward) wishDir.add(forwardDir)
  if (keys.backward) wishDir.sub(forwardDir)
  if (keys.right) wishDir.add(rightDir)
  if (keys.left) wishDir.sub(rightDir)
  if (wishDir.lengthSq() > 0) wishDir.normalize()

  const speed = keys.run ? RUN_SPEED : WALK_SPEED
  // 指数平滑：1 - e^(-λΔt) 与帧率无关，直接 lerp(0.1) 在高刷屏上会跑得更快
  const smoothing = 1 - Math.exp(-ACCEL_LAMBDA * delta)
  velocity.lerp(wishDir.multiplyScalar(speed), smoothing)

  camera.position.addScaledVector(velocity, delta)
  clampInsideRoom(camera.position)
  // 走路不做上下起伏，视线恒定在眼高
  camera.position.y = EYE_HEIGHT
})

onBeforeUnmount(() => {
  canvasEl?.removeEventListener('click', onCanvasClick)
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keyup', onKeyUp)
  fpsControls?.disconnect()
  fpsControls?.unlock()
  orbitControls?.dispose()
  fpsControls = null
  orbitControls = null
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
