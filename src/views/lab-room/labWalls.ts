import * as THREE from 'three'

/**
 * 左、里、底三面墙围出的房间一角。
 *
 * 只保留需要看的三面，另三面敞开，方便相机从斜上方看进房间内部。
 * 内腔尺寸按"普通客厅一角"取，单位是世界单位（米）。
 */
export const ROOM = {
  /** 内腔宽度（x 方向） */
  width: 20,
  /** 内腔净高（y 方向） */
  height: 6.5,
  /** 内腔进深（z 方向） */
  depth: 12,
} as const

/**
 * 墙板厚度。
 * 用薄盒子而不是零厚度平面，墙角才有实体转折和边缘厚度；
 * 背面也不会因为单面渲染被剔除。
 */
const WALL_THICKNESS = 0.12

/**
 * 浅灰墙漆：粗糙度拉满、金属度为 0。
 * 高光一旦出现就会把浅灰洗成白斑，所以这里刻意做成纯哑光。
 */
export const wallMaterial = new THREE.MeshStandardMaterial({
  color: 0xd5d5d5,
  roughness: 0.95,
  metalness: 0,
})

export interface Walls {
  group: THREE.Group
  /** 墙面接缝可能要用到的材质，暴露出去方便统一改色 */
  material: THREE.MeshStandardMaterial
}

/**
 * 建三面墙并挂到同一个 Group。
 *
 * 坐标约定（内腔）：
 * - 左墙内表面 x = -width / 2，沿 z 从 -depth 铺到 0
 * - 里墙内表面 z = -depth，沿 x 铺满
 * - 地面顶面 y = 0
 *
 * 材质与几何体归 scene 所有，**不要单独 dispose**，
 * 由 useThree 的 disposeScene 递归释放。
 */
export function createWalls(): Walls {
  const { width, height, depth } = ROOM
  const t = WALL_THICKNESS
  const halfWidth = width / 2

  const group = new THREE.Group()
  group.name = 'three-walls'

  // 里墙：x 方向两端各多出 t，右端露出的截面正好当墙体厚度看
  const back = new THREE.Mesh(
    new THREE.BoxGeometry(width + t * 2, height, t),
    wallMaterial,
  )
  back.name = 'wall-back'
  back.position.set(0, height / 2, -depth - t / 2)

  // 左墙：贴着里墙的左侧，前端与地面前沿齐平
  const left = new THREE.Mesh(
    new THREE.BoxGeometry(t, height, depth),
    wallMaterial,
  )
  left.name = 'wall-left'
  left.position.set(-halfWidth - t / 2, height / 2, -depth / 2)

  // 地面：顶面在 y = 0，厚度往下长，不侵占室内净高
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(width + t * 2, t, depth),
    wallMaterial,
  )
  floor.name = 'wall-floor'
  floor.position.set(0, -t / 2, -depth / 2)

  group.add(back, left, floor)

  return { group, material: wallMaterial }
}
