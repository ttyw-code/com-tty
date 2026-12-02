import * as THREE from 'three'
import { SCENE_COLORS, createGridMaterial } from './threeMaterials'

/**
 * 底部参考地面 + 同色雾：远处自然淡出，不出现网格边界。
 *
 * 为什么用「平面贴网格纹理 + 雾」而不是 GridHelper：
 * 1. GridHelper 用的是 LineSegments，线宽在多数平台被 WebGL 限制为 1px，
 *    远处永远是一根锐利细线，还会闪烁；纹理则走 mipmap，远处自然糊成柔和一片。
 * 2. GridHelper 不受雾影响（LineBasicMaterial 虽支持 fog，但细线被雾吞没的过程
 *    会出现「时隐时现」的莫尔纹），而整张平面被雾均匀过渡，过渡更干净。
 *
 * ⚠️ 三个必须对齐的量，否则地平线会露馅：
 * - **雾色 = 背景色**。封面色和背景色不一致时，网格淡出的位置会浮出一条色带。
 *   这里默认从 scene.background 取色，就是为了不让调用方手抄两遍颜色。
 * - **平面尺寸 ≥ 雾 far 的 4 倍**。雾在 far 处才完全遮蔽，若平面比 far 近，
 *   就会先看到平面的直边再看到雾。所以 size 默认由 fogFar 推导，不用手填。
 * - **相机 far 要大于 fog far**，否则远景直接被裁掉，雾还没有机会过渡。
 *   见 useThree 的 far 选项（默认 1000，一般无需改）。
 */

/** 平面默认尺寸 = 雾 far × 该倍数，保证视野内看不到平面边界 */
const GRID_SIZE_TO_FOG_FAR_RATIO = 4

const DEFAULT_FOG_NEAR = 2
const DEFAULT_FOG_FAR = 60
const DEFAULT_FOG_COLOR = 0x15171c

export interface BottomGridFogOptions {
  /** 雾色。默认跟随 scene.background，避免地平线出现色带 */
  color?: number
  /** 雾开始生效的相机距离，默认 2。建议略大于相机 near */
  near?: number
  /** 完全被雾吞没的相机距离，默认 60。平面尺寸由它反推 */
  far?: number
}

export interface UseBottomGridOptions {
  /** 平面边长（世界单位）。默认 fogFar × 4，通常不用指定 */
  size?: number
  /** 每格的世界单位长度，默认 1 */
  cell?: number
  /** 线条不透明度，默认 0.32。值越大网格越抢眼 */
  opacity?: number
  /** 网格线颜色，默认 SCENE_COLORS.grid */
  color?: number
  /** 平面所在高度，默认 0。地面低于模型时传负值，避免与底面 z-fighting */
  y?: number
  /** 雾配置；传 false 则只建网格、不改动 scene.fog */
  fog?: BottomGridFogOptions | false
}

export interface BottomGrid {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  /** 本次创建的雾；fog: false 时为 null */
  fog: THREE.Fog | null
  material: THREE.MeshBasicMaterial
}

/**
 * 在 scene 底部铺一层网格地面，并配置同色雾。
 *
 * 直接挂到 scene 上，返回值只用于后续微调（改雾距离、临时隐藏等）。
 * **不要手动 dispose**：材质与几何体归 scene 所有，由 useThree 的 disposeScene
 * 递归释放，提前释放会把它们从场景里抽走。
 *
 * @example
 * useThree(el, {
 *   bgColor: 0x15171c,
 *   cameraPosition: { x: 0, y: 3, z: 8 },
 *   onInit: ({ scene }) => {
 *     useBottomGrid(scene, { cell: 1 })
 *     // 想拉开远景纵深，只调 fog 即可，平面会自动跟着变大
 *     // useBottomGrid(scene, { fog: { near: 4, far: 90 } })
 *   },
 * })
 */
export function useBottomGrid(
  scene: THREE.Scene,
  options: UseBottomGridOptions = {},
): BottomGrid {
  const { cell = 1, opacity = 0.32, color = SCENE_COLORS.grid, y = 0 } = options

  // fog: false 表示完全不碰 scene.fog；未传则按默认值建雾
  const fogOptions = options.fog === false ? null : (options.fog ?? {})

  // 背景可能还没设（alpha 透明场景），此时退回默认深色
  const background = scene.background
  const fogColor =
    fogOptions?.color ??
    (background instanceof THREE.Color
      ? background.getHex()
      : DEFAULT_FOG_COLOR)

  const fogNear = fogOptions?.near ?? DEFAULT_FOG_NEAR
  const fogFar = fogOptions?.far ?? DEFAULT_FOG_FAR

  // 由雾的 far 反推平面尺寸：雾在 far 处才吞没一切，平面必须比它更远
  const size = options.size ?? fogFar * GRID_SIZE_TO_FOG_FAR_RATIO

  const material = createGridMaterial(size, { cell, opacity })
  // createGridMaterial 的颜色写死成 SCENE_COLORS.grid，这里按需覆盖。
  // 材质是本次新建的、不共享，改色不会影响其它场景。
  if (color !== SCENE_COLORS.grid) material.color.set(color)

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material)
  // PlaneGeometry 默认立在 XY 平面，转到 XZ 才是地面
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = y
  // 名字留给调试与按名查找用
  mesh.name = 'bottom-grid'
  scene.add(mesh)

  let fog: THREE.Fog | null = null
  if (fogOptions) {
    fog = new THREE.Fog(fogColor, fogNear, fogFar)
    scene.fog = fog
  }

  return { mesh, fog, material }
}
