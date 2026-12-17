import * as THREE from 'three'

/**
 * 实验室的壳：四面混凝土墙 + 混凝土天花板 + 浅色釉面陶瓷地面。
 *
 * 只保留需要看的三面（左 / 里 / 底），另三面敞开，方便相机从斜上方看进去；
 * 第一人称漫游时传 `enclosed: true` 把右墙、前墙和天花板补上。
 * 尺寸按实验室取：开间 12m、净高 4m、进深 6.65m。
 */
export const ROOM = {
  /** 内腔宽度（x 方向） */
  width: 12,
  /** 内腔净高（y 方向） */
  height: 4,
  /** 内腔进深（z 方向） */
  depth: 7.6,
} as const

/** 墙板厚度：比建筑剖面那种 120 墙薄 */
const WALL_THICKNESS = 0.08

/**
 * 墙面 / 天花板贴图：Poliigon ConcreteWorn_8690（2K）。
 * 一张贴图铺 3m 见方，每面墙和天花板都按自己的实际尺寸换算 repeat。
 */
const CONCRETE_SPAN = 3
const CONCRETE_DIR = 'textures/concrete/'
const CONCRETE_FILES = {
  baseColor: 'concrete-worn-basecolor.jpg',
  // 原图是 4MB 的 2K PNG，转成 4:4:4 JPEG 后 761KB，凹凸细节没有明显损失
  normal: 'concrete-worn-normal.jpg',
  roughness: 'concrete-worn-roughness.jpg',
} as const

/**
 * 地面贴图：Poliigon CeramicPotteryGlazed_10861（2K）。
 * 釉面陶瓷：底色是浅米灰、只有细小斑点，没有砖缝，按斑点密度一张铺 2m 见方。
 */
const FLOOR_SPAN = 2
const FLOOR_TEXTURE_DIR = 'textures/floor/'
const FLOOR_TEXTURE_FILES = {
  baseColor: 'ceramic-floor-basecolor.jpg',
  // 原图是 2.3MB 的 2K PNG，转成 4:4:4 JPEG 后 197KB（釉面法线很平，压得动）
  normal: 'ceramic-floor-normal.jpg',
  roughness: 'ceramic-floor-roughness.jpg',
} as const

/* ------------------------------ 贴图加载 ------------------------------ */

interface PbrTextures {
  map: THREE.Texture
  normalMap: THREE.Texture
  roughnessMap: THREE.Texture
}

const textureLoader = new THREE.TextureLoader()

/** TextureLoader 是回调式的，包成 Promise 才能在外部统一 await */
function loadTexture(
  url: string,
  colorSpace: THREE.ColorSpace,
  anisotropy: number,
): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => {
    textureLoader.load(
      url,
      (texture) => {
        texture.colorSpace = colorSpace
        texture.wrapS = THREE.RepeatWrapping
        texture.wrapT = THREE.RepeatWrapping
        texture.anisotropy = anisotropy
        resolve(texture)
      },
      undefined,
      reject,
    )
  })
}

/**
 * 贴图要按每面墙各自的尺寸设置 repeat，只能 clone。
 * clone 共享同一张 image，但采样参数独立，必须标记重传。
 */
function cloneWithRepeat(texture: THREE.Texture, x: number, y: number) {
  const clone = texture.clone()
  clone.needsUpdate = true
  clone.repeat.set(x, y)
  return clone
}

/**
 * 加载一组 PBR 贴图。
 * BaseColor 走 sRGB，normal / roughness 必须保持线性（NoColorSpace），
 * 设错会让贴图偏色、凹凸方向失真。
 */
async function loadPbrTextures(
  dir: string,
  files: { baseColor: string; normal: string; roughness: string },
  anisotropy: number,
): Promise<PbrTextures> {
  const base = `${import.meta.env.BASE_URL}${dir}`
  const [map, normalMap, roughnessMap] = await Promise.all([
    loadTexture(`${base}${files.baseColor}`, THREE.SRGBColorSpace, anisotropy),
    loadTexture(`${base}${files.normal}`, THREE.NoColorSpace, anisotropy),
    loadTexture(`${base}${files.roughness}`, THREE.NoColorSpace, anisotropy),
  ])
  return { map, normalMap, roughnessMap }
}

/* -------------------------------- 材质 -------------------------------- */

/**
 * 混凝土墙 / 天花板。
 * textures 为 null（贴图加载失败）时退回纯色混凝土，不让墙变成空洞。
 */
function createConcreteMaterial(
  textures: PbrTextures | null,
  repeatX: number,
  repeatY: number,
) {
  if (!textures) {
    return new THREE.MeshStandardMaterial({
      color: 0x9c9f9a,
      roughness: 0.88,
      metalness: 0,
    })
  }

  return new THREE.MeshStandardMaterial({
    map: cloneWithRepeat(textures.map, repeatX, repeatY),
    normalMap: cloneWithRepeat(textures.normalMap, repeatX, repeatY),
    roughnessMap: cloneWithRepeat(textures.roughnessMap, repeatX, repeatY),
    // 混凝土是绝缘石材，金属度归零
    metalness: 0,
    envMapIntensity: 0.3,
  })
}

/** 釉面陶瓷地面：粗糙度贴图负责局部釉面反光差异 */
function createFloorMaterial(textures: PbrTextures) {
  const repeatX = ROOM.width / FLOOR_SPAN
  const repeatY = ROOM.depth / FLOOR_SPAN

  return new THREE.MeshStandardMaterial({
    map: cloneWithRepeat(textures.map, repeatX, repeatY),
    normalMap: cloneWithRepeat(textures.normalMap, repeatX, repeatY),
    roughnessMap: cloneWithRepeat(textures.roughnessMap, repeatX, repeatY),
    // 陶瓷是绝缘材料，金属度归零；釉面的反射交给环境贴图
    metalness: 0,
    envMapIntensity: 0.6,
  })
}

/** 贴图加载失败时的兜底：纯色浅米灰地面 */
function createFallbackFloorMaterial() {
  return new THREE.MeshStandardMaterial({
    color: 0xb8b6b2,
    roughness: 0.45,
    metalness: 0,
    envMapIntensity: 0.4,
  })
}

/** 墙面 / 天花板：任意一张失败都退回纯色，继续建房间 */
async function loadConcreteTextures(anisotropy: number) {
  try {
    return await loadPbrTextures(CONCRETE_DIR, CONCRETE_FILES, anisotropy)
  } catch (error) {
    console.error('load concrete textures failed:', error)
    return null
  }
}

/**
 * 地面：Poliigon 釉面陶瓷贴图，任意一张失败都退回纯色地坪 ——
 * 不能因为贴图 404 就让整个房间没有地面。
 */
async function loadFloorMaterial(anisotropy: number) {
  try {
    const textures = await loadPbrTextures(
      FLOOR_TEXTURE_DIR,
      FLOOR_TEXTURE_FILES,
      anisotropy,
    )
    return createFloorMaterial(textures)
  } catch (error) {
    console.error('load concrete floor textures failed:', error)
    return createFallbackFloorMaterial()
  }
}

/* -------------------------------- 构建 -------------------------------- */

interface WallPlacement {
  /** 墙内表面左下角的世界坐标 */
  x: number
  z: number
  /** 绕 Y 轴的旋转，决定墙沿哪个方向铺开 */
  rotationY?: number
}

interface BuiltWall {
  group: THREE.Group
  /** 墙面材质，暴露出去方便整体调色 */
  material: THREE.MeshStandardMaterial
}

/**
 * 一面通高混凝土墙。
 *
 * 局部坐标：内表面贴 z = 0，墙体向 -z 延伸，沿 +x 从 0 铺到 length。
 */
function buildWall(
  length: number,
  { x, z, rotationY = 0 }: WallPlacement,
  concrete: PbrTextures | null,
): BuiltWall {
  const t = WALL_THICKNESS
  const group = new THREE.Group()
  group.name = 'lab-wall'

  const material = createConcreteMaterial(
    concrete,
    length / CONCRETE_SPAN,
    ROOM.height / CONCRETE_SPAN,
  )
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(length, ROOM.height, t),
    material,
  )
  wall.name = 'wall-concrete'
  wall.position.set(length / 2, ROOM.height / 2, -t / 2)
  // 墙要接住顶灯的阴影，也参与遮挡（墙外若有光源，不会被穿墙）
  wall.castShadow = true
  wall.receiveShadow = true

  group.add(wall)
  group.position.set(x, 0, z)
  group.rotation.y = rotationY
  return { group, material }
}

/**
 * 建四面墙（默认只亮三面）+ 地面 + 天花板（仅 enclosed）。
 *
 * 坐标约定（内腔）：
 * - 左墙内表面 x = -width / 2，沿 z 从 0 铺到 -depth
 * - 里墙内表面 z = -depth，沿 x 铺满
 * - 地面顶面 y = 0
 *
 * 贴图材质按墙分别创建（每面墙 repeat 不同），几何体归 scene 所有，
 * **不要单独 dispose**，由 useThree 的 disposeScene 递归释放。
 */
export interface WallsOptions {
  /** 渲染器支持的最大各向异性；贴图斜视时靠它保住细节，默认 8 */
  anisotropy?: number
  /**
   * 补全四面墙 + 天花板。
   * 默认 false：只留三面，方便相机从外面斜看进去（轨道视角）。
   * 第一人称漫游必须开 —— 否则转身就会看到房间外的虚空。
   */
  enclosed?: boolean
}

export async function createWalls(
  options: WallsOptions = {},
): Promise<{ group: THREE.Group; material: THREE.Material }> {
  const { width, depth } = ROOM
  const t = WALL_THICKNESS
  const anisotropy = options.anisotropy ?? 8

  // 两组贴图并发加载；各自内部都有 try/catch 兜底，Promise.all 不会 reject
  const [concrete, floorMaterial] = await Promise.all([
    loadConcreteTextures(anisotropy),
    loadFloorMaterial(anisotropy),
  ])

  const group = new THREE.Group()
  group.name = 'lab-room'

  // 里墙：右端多出一个墙厚。地面两侧各多铺了一个 t 来盖住墙根，
  // 里墙若还是 width 长，就会比地面短一截，右侧露出阶梯状的错位。
  const back = buildWall(width + t, { x: -width / 2, z: -depth }, concrete)
  group.add(back.group)

  // 左墙：局部 +x 要转到世界 -z，所以绕 Y 转 +90°
  group.add(
    buildWall(depth, { x: -width / 2, z: 0, rotationY: Math.PI / 2 }, concrete)
      .group,
  )

  if (options.enclosed) {
    // 右墙：内表面 x = +width/2、朝 -x。局部 +x 同样要落到世界 -z，
    // 但墙厚得往 +x（室外侧）长，所以用 -90° —— 用 +90° 会长到房间里去
    const right = buildWall(
      depth,
      { x: width / 2, z: -depth, rotationY: -Math.PI / 2 },
      concrete,
    ).group
    // 命名是为了让页面能在"俯瞰视角"下把它们藏起来，否则会挡住视线
    right.name = 'lab-wall-right'
    group.add(right)

    // 前墙：内表面 z = 0、朝 -z（房间在 z < 0 那一侧），墙厚往 +z 长
    const front = buildWall(
      width + t,
      { x: width / 2, z: 0, rotationY: Math.PI },
      concrete,
    ).group
    front.name = 'lab-wall-front'
    group.add(front)
  }

  // 地面往三侧各多铺一个墙厚：两侧盖住墙根，里侧托住里墙的底板，
  // 否则从右前方看，地面会比墙短一个 t，右下角出现台阶
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(width + t * 2, t, depth + t),
    floorMaterial,
  )
  floor.name = 'lab-floor'
  floor.position.set(0, -t / 2, -(depth + t) / 2)
  floor.receiveShadow = true
  group.add(floor)

  if (options.enclosed) {
    // 天花板同样用混凝土：尺寸与地面一致，底面贴在 y = height 上
    const ceiling = new THREE.Mesh(
      new THREE.BoxGeometry(width + t * 2, t, depth + t),
      createConcreteMaterial(
        concrete,
        (width + t * 2) / CONCRETE_SPAN,
        (depth + t) / CONCRETE_SPAN,
      ),
    )
    ceiling.name = 'lab-ceiling'
    ceiling.position.set(0, ROOM.height + t / 2, -(depth + t) / 2)
    ceiling.castShadow = true
    ceiling.receiveShadow = true
    group.add(ceiling)
  }

  return { group, material: back.material }
}
