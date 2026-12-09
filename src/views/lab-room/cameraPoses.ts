import * as THREE from 'three'
import { ROOM } from './labWalls'

/** 眼高：按成年人站着 1.62m，看实验台刚好俯视一点 */
export const EYE_HEIGHT = 1.62

/** 一套机位：站在哪、看向哪、多大视场角 */
export interface CameraPose {
  position: THREE.Vector3
  target: THREE.Vector3
  fov: number
}

/** 俯瞰机位：站在房间右前方外侧斜看进去。房间 12×6.5，机位要拉到 11m 外才装得下 */
export const ORBIT_POSE: CameraPose = {
  position: new THREE.Vector3(5.2, 2.9, 7.2),
  target: new THREE.Vector3(0, 1.5, -3),
  fov: 50,
}

/** 漫游机位：站在房间靠门口，面朝里墙 */
export const FPS_POSE: CameraPose = {
  position: new THREE.Vector3(0, EYE_HEIGHT, -ROOM.depth + 0.1),
  target: new THREE.Vector3(0, EYE_HEIGHT, -ROOM.depth),
  fov: 65,
}

/**
 * 把"站在某处看向某点"换算成四元数。
 * 补间相机朝向时不能直接 lerp 欧拉角（会走怪路径），必须对四元数做 slerp。
 */
export function quaternionLookingAt(
  position: THREE.Vector3,
  target: THREE.Vector3,
): THREE.Quaternion {
  const probe = new THREE.Object3D()
  probe.position.copy(position)
  probe.lookAt(target)
  return probe.quaternion.clone()
}
