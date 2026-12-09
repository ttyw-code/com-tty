import { ref } from 'vue'
import * as THREE from 'three'
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js'
import { ROOM } from './labWalls'
import type { CameraPose } from './cameraPoses'

/** 与墙面保持的距离，避免贴脸时看到墙板厚度和背面 */
const WALL_MARGIN = 0.5
const WALK_SPEED = 2
const RUN_SPEED = 4.2
/** 加减速的平滑系数，越大越"跟手"、越小越滑 */
const ACCEL_LAMBDA = 12

const UP = new THREE.Vector3(0, 1, 0)

/**
 * 漫游视角：指针锁定 + WASD 走动，人关在房间内。
 *
 * 只管"怎么走"，不管"怎么切视角" —— 模式切换和补间交给调用方，
 * 这样这个 composable 可以独立复用。
 */
export function useFpsView(pose: CameraPose) {
  /** 指针是否已锁定：页面用它控制"点击进入"提示层的显隐 */
  const locked = ref(false)

  /**
   * 当前是否处于漫游模式。
   * 这个 flag 必须有：canvas 的 click 监听在两种模式下都挂着，
   * 不加判断的话俯瞰时点一下左键（本来只想拖拽转视角）也会把指针锁掉。
   */
  let active = false

  let controls: PointerLockControls | null = null
  let domElement: HTMLElement | null = null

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

  function resetKeys() {
    keys.forward = false
    keys.backward = false
    keys.left = false
    keys.right = false
    keys.run = false
    velocity.set(0, 0, 0)
  }

  function onKeyDown(event: KeyboardEvent) {
    // 没锁定时不接管按键，免得抢走页面其它快捷键
    if (!controls?.isLocked) return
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

  function onClick() {
    // 只有漫游模式下才响应点击锁定
    if (!active) return
    controls?.lock()
  }

  function attach(camera: THREE.PerspectiveCamera, element: HTMLElement) {
    domElement = element
    controls = new PointerLockControls(camera, element)
    controls.pointerSpeed = 0.9
    controls.addEventListener('lock', () => {
      locked.value = true
    })
    controls.addEventListener('unlock', () => {
      locked.value = false
      // 解锁时按键复位，否则按着 W 退出、再进来会自己往前走
      resetKeys()
    })

    element.addEventListener('click', onClick)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
  }

  /**
   * 切进/切出漫游模式。
   * 切出时顺手解锁并复位按键 —— 否则按着 W 切走，再切回来会自己往前走。
   */
  function setActive(next: boolean) {
    active = next
    if (!next) {
      controls?.unlock()
      resetKeys()
    }
  }

  /** 每帧调用。没锁定时直接跳过，不动相机 */
  function update(camera: THREE.PerspectiveCamera, delta: number) {
    if (!controls?.isLocked) return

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

    // 把人关在房间里：只在水平面上夹紧，y 由眼高固定
    const halfWidth = ROOM.width / 2 - WALL_MARGIN
    camera.position.x = THREE.MathUtils.clamp(
      camera.position.x,
      -halfWidth,
      halfWidth,
    )
    camera.position.z = THREE.MathUtils.clamp(
      camera.position.z,
      -ROOM.depth + WALL_MARGIN,
      -WALL_MARGIN,
    )
    camera.position.y = pose.position.y
  }

  function dispose() {
    domElement?.removeEventListener('click', onClick)
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
    controls?.disconnect()
    controls?.unlock()
    controls = null
    domElement = null
    resetKeys()
  }

  return { locked, attach, setActive, update, dispose }
}
