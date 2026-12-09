import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { CameraPose } from './cameraPoses'

/**
 * 俯瞰视角：轨道相机，绕着房间中心转。
 *
 * ⚠️ 这里**故意不用** `useThree` 自带的那套 OrbitControls —— 它的内部循环每帧都会调
 * `controls.update()`，而 `OrbitControls.update()` 根本不看 `enabled`，末尾还会
 * `lookAt(target)`。漫游时那一下会把 PointerLockControls 刚转好的朝向掰回去，
 * 表现就是走着走着镜头晃。所以自己 new 一个，只在俯瞰模式下才 update。
 */
export function useOrbitView(pose: CameraPose) {
  let controls: OrbitControls | null = null

  function attach(camera: THREE.PerspectiveCamera, domElement: HTMLElement) {
    controls = new OrbitControls(camera, domElement)
    controls.minDistance = 0.1
    controls.maxDistance = 10
    controls.maxPolarAngle = Math.PI / 2
    controls.enableDamping = true
    controls.target.copy(pose.target)
    controls.update()
  }

  /** 切进/切出俯瞰模式。进入时把 target 复位，避免被上次拖动带偏 */
  function setActive(active: boolean) {
    if (!controls) return
    controls.enabled = active
    if (active) {
      controls.target.copy(pose.target)
      controls.update()
    }
  }

  /** 每帧调用。阻尼需要连续 update 才会平滑停下 —— 但漫游时绝不能调 */
  function update() {
    controls?.update()
  }

  function dispose() {
    controls?.dispose()
    controls = null
  }

  return { attach, setActive, update, dispose }
}
