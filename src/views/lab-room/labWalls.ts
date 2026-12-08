import * as THREE from 'three'

/**
 * 学校化学实验室的一角：白瓷砖墙裙 + 浅色乳胶漆上墙 + 深灰踢脚。
 *
 * 只保留需要看的三面（左 / 里 / 底），另三面敞开，方便相机从斜上方看进去。
 * 尺寸按中学化学实验室取：开间 12m、净高 3.2m、进深 6.5m。
 */
export const ROOM = {
  /** 内腔宽度（x 方向） */
  width: 12,
  /** 内腔净高（y 方向） */
  height: 3.2,
  /** 内腔进深（z 方向） */
  depth: 6.5,
} as const

/** 墙板厚度：贴砖 + 抹灰，比建筑剖面那种 120 墙薄 */
const WALL_THICKNESS = 0.08
/** 踢脚高度，向室内凸出 10mm，让墙脚有一道细阴影 */
const SKIRTING_HEIGHT = 0.14
/** 瓷砖墙裙顶面标高（从地面算起） */
const TILE_TOP = 1.4
/** 墙裙压顶收边条高度，压住瓷砖与涂料的接缝 */
const TRIM_HEIGHT = 0.04
/** 单块瓷砖边长：实验室墙裙常见 200×200 方砖 */
const TILE_SIZE = 0.2
/** 一张贴图铺 2×2 块砖 */
const TILES_PER_TEXTURE = 2
/** 一张贴图代表的世界尺寸，用来把 repeat 换算成砖的块数 */
const TEXTURE_SPAN = TILE_SIZE * TILES_PER_TEXTURE

/** 上部涂料按墙板拼缝，一块板 1.2m，一张贴图铺 4 块 */
const PANEL_WIDTH = 1.2
const PANELS_PER_TEXTURE = 4
const WALL_TEXTURE_SPAN = PANEL_WIDTH * PANELS_PER_TEXTURE

/**
 * 板岩地砖贴图（Poliigon SlateFloorTile_7657，2K）。
 * 一张贴图里是 4×4 块 600 砖，铺 2.4m 见方；换别的贴图改这个跨度就行。
 */
const FLOOR_TILE_SPAN = 2.4
const FLOOR_TEXTURE_DIR = 'textures/floor/'
const FLOOR_TEXTURE_FILES = {
  baseColor: 'slate-floor-basecolor.jpg',
  // 法线原本是 4.2MB 的 2K PNG，转成 4:4:4 的 JPEG 后 641KB，砖缝的凹凸看不出差别
  normal: 'slate-floor-normal.jpg',
  roughness: 'slate-floor-roughness.jpg',
} as const

/* ------------------------------ 程序化贴图 ------------------------------ */

let tileTexture: THREE.CanvasTexture | null = null
let floorTexture: THREE.CanvasTexture | null = null
let wallTexture: THREE.CanvasTexture | null = null

/**
 * 白瓷砖：深色砖缝 + 每块砖极轻的明度差。
 * 只画 2×2 块，靠 repeat 铺满整面墙，纹理尺寸与墙面大小无关。
 */
function getTileTexture(): THREE.CanvasTexture {
  if (tileTexture) return tileTexture

  const SIZE = 256
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE

  const ctx = canvas.getContext('2d')
  if (ctx) {
    const cell = SIZE / TILES_PER_TEXTURE
    const gap = 3

    // 先用砖缝色铺满，再把瓷砖面盖上去，缝就自然留出来了
    ctx.fillStyle = '#c2c6bf'
    ctx.fillRect(0, 0, SIZE, SIZE)

    for (let row = 0; row < TILES_PER_TEXTURE; row++) {
      for (let col = 0; col < TILES_PER_TEXTURE; col++) {
        // 纯白在室内光下发闷，压到 240 左右并给一点随机，避免整面死板
        const shade = 240 + Math.round((Math.random() - 0.5) * 8)
        ctx.fillStyle = `rgb(${shade}, ${shade + 1}, ${shade - 2})`
        ctx.fillRect(
          col * cell + gap,
          row * cell + gap,
          cell - gap * 2,
          cell - gap * 2,
        )
      }
    }
  }

  tileTexture = new THREE.CanvasTexture(canvas)
  tileTexture.colorSpace = THREE.SRGBColorSpace
  tileTexture.wrapS = THREE.RepeatWrapping
  tileTexture.wrapT = THREE.RepeatWrapping
  tileTexture.anisotropy = 8
  return tileTexture
}

/**
 * 环氧地坪：深灰底 + 细骨料 + 轻微色差。
 * 配方来自浮选演示的 floorTex：它那片地是 20×13 的大厂房，repeat [5,3]，
 * 换算过来一张贴图约 4m 见方，这里保持同样的疏密。
 */
function getFloorTexture(): THREE.CanvasTexture {
  if (floorTexture) return floorTexture

  const SIZE = 512
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE

  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#6a6d6a'
    ctx.fillRect(0, 0, SIZE, SIZE)

    // 细骨料：9000 个 1~3px 的小点，灰度 90~150
    for (let i = 0; i < 9000; i++) {
      const v = 90 + Math.floor(Math.random() * 60)
      const alpha = (0.05 + Math.random() * 0.16).toFixed(2)
      ctx.fillStyle = `rgba(${v}, ${v}, ${v - 3}, ${alpha})`
      ctx.fillRect(
        Math.random() * SIZE,
        Math.random() * SIZE,
        1 + Math.random() * 2,
        1 + Math.random() * 2,
      )
    }

    // 轻微色差：几块淡斑，避免整面死平
    for (let i = 0; i < 26; i++) {
      const x = Math.random() * SIZE
      const y = Math.random() * SIZE
      const radius = 12 + Math.random() * 52
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
      gradient.addColorStop(0, 'rgba(120, 124, 120, 0.1)')
      gradient.addColorStop(1, 'rgba(120, 124, 120, 0)')
      ctx.fillStyle = gradient
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
    }
  }

  floorTexture = new THREE.CanvasTexture(canvas)
  floorTexture.colorSpace = THREE.SRGBColorSpace
  floorTexture.wrapS = THREE.RepeatWrapping
  floorTexture.wrapT = THREE.RepeatWrapping
  floorTexture.anisotropy = 8
  return floorTexture
}

/* -------------------------------- 材质 -------------------------------- */

/**
 * 上部涂料墙板：灰色乳胶漆 + 细颗粒噪点 + 竖向拼缝。
 * 参数照搬浮选演示里那面墙（同款噪点密度、缝色、灰度），只是去掉了它那条
 * 70% 高度的横缝 —— 那是 4.6m 高厂房墙的收边，3.2m 实验室用不上。
 */
function getWallTexture(): THREE.CanvasTexture {
  if (wallTexture) return wallTexture

  const SIZE = 512
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE

  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#8e9295'
    ctx.fillRect(0, 0, SIZE, SIZE)

    // 滚涂的橘皮感：不真做凹凸，一层低透明度噪点就够
    for (let i = 0; i < 4200; i++) {
      const v = 120 + Math.floor(Math.random() * 40)
      ctx.fillStyle = `rgba(${v}, ${v}, ${v}, 0.08)`
      ctx.fillRect(Math.random() * SIZE, Math.random() * SIZE, 2, 2)
    }

    // 竖向板缝：纹理内 4 条，对应 1.2m 一块板
    ctx.strokeStyle = 'rgba(60, 66, 70, 0.22)'
    ctx.lineWidth = 2
    for (let i = 0; i <= PANELS_PER_TEXTURE; i++) {
      const x = (SIZE / PANELS_PER_TEXTURE) * i
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, SIZE)
      ctx.stroke()
    }
  }

  wallTexture = new THREE.CanvasTexture(canvas)
  wallTexture.colorSpace = THREE.SRGBColorSpace
  wallTexture.wrapS = THREE.RepeatWrapping
  wallTexture.wrapT = THREE.RepeatWrapping
  wallTexture.anisotropy = 8
  return wallTexture
}

/**
 * 踢脚：深灰蓝。
 * 比参考的 0x4a5157 压深一档，但仍要比地面亮一点 —— 参考场景里墙脚是能从地坪里
 * "浮出来"的一条，跟地面同亮度就糊成一整块了。
 */
const skirtingMaterial = new THREE.MeshStandardMaterial({
  color: 0x444b52,
  roughness: 0.7,
  metalness: 0.12,
  envMapIntensity: 0.2,
})

/** 墙裙压顶：哑光铝合金收边条，跟着灰墙压深一档 */
const trimMaterial = new THREE.MeshStandardMaterial({
  color: 0x9ba2a5,
  roughness: 0.45,
  metalness: 0.35,
  envMapIntensity: 0.8,
})

/**
 * 天花板：浅灰乳胶漆，比墙更亮一点。
 * 第一人称视角下它占了画面上半部分，颜色压太深会显得房间低矮压抑。
 */
const ceilingMaterial = new THREE.MeshStandardMaterial({
  color: 0xcfd2cd,
  roughness: 0.95,
  metalness: 0,
  envMapIntensity: 0.15,
})

/**
 * 上墙材质：贴图给颗粒和分缝，颜色用来把整体压到工业灰。
 * 参考演示是「贴图 #8e9295 × color 0x7c8386」，但那面墙顶上有 2.2 倍强度的灯箱环境，
 * 这里环境光弱得多，直接照抄会黑成一片，所以 color 提亮到 0xa9b0b3 做补偿。
 */
function createPaintMaterial(length: number) {
  const map = getWallTexture().clone()
  map.needsUpdate = true
  // 高度方向不重复：贴图纵向就是整面墙，只保留竖向分缝
  map.repeat.set(length / WALL_TEXTURE_SPAN, 1)

  return new THREE.MeshStandardMaterial({
    map,
    color: 0xa9b0b3,
    roughness: 0.94,
    metalness: 0.02,
    envMapIntensity: 0.18,
  })
}

/** 瓷砖面：repeat 必须按墙的实际尺寸算，否则砖会被拉成长方形 */
/**
 * 瓷砖面：repeat 按墙的实际尺寸算，否则砖会被拉成长方形。
 *
 * 颜色交给材质的 color，而不是画死在贴图里 —— 贴图只负责砖缝和明度差，
 * 将来换成美术的无缝贴图时，这层调色逻辑不用改。
 * 现在压到 0xc2c7c2：白瓷砖在深灰墙下太抢眼，压成灰白才压得住。
 */
function createTileMaterial(length: number, height: number) {
  const map = getTileTexture().clone()
  // clone 共享同一张 image，但采样参数独立，必须标记重传
  map.needsUpdate = true
  map.repeat.set(length / TEXTURE_SPAN, height / TEXTURE_SPAN)

  return new THREE.MeshStandardMaterial({
    map,
    color: 0xb2b7b2,
    roughness: 0.35,
    metalness: 0.02,
    // 釉面反射在暗调场景里很跳，压到跟墙面同一量级
    envMapIntensity: 0.4,
  })
}

/* ------------------------------ 地砖贴图 ------------------------------ */

interface FloorTextures {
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
 * 板岩地砖材质。
 * BaseColor 走 sRGB，normal / roughness 必须保持线性（NoColorSpace），
 * 设错会让地砖偏色、凹凸方向失真。
 */
function createSlateFloorMaterial(textures: FloorTextures) {
  const { map, normalMap, roughnessMap } = textures
  const repeatX = ROOM.width / FLOOR_TILE_SPAN
  const repeatY = ROOM.depth / FLOOR_TILE_SPAN

  for (const texture of [map, normalMap, roughnessMap]) {
    texture.repeat.set(repeatX, repeatY)
  }

  return new THREE.MeshStandardMaterial({
    map,
    normalMap,
    roughnessMap,
    // 板岩是石材，金属度归零，否则整面地会泛灰
    metalness: 0,
    envMapIntensity: 0.35,
  })
}

/** 贴图加载失败时的兜底：程序化环氧地坪 */
function createFallbackFloorMaterial() {
  const map = getFloorTexture().clone()
  map.needsUpdate = true
  // 参考演示是一张贴图铺 4m 见方（20m 宽 repeat 5），这里按同样疏密换算
  map.repeat.set(ROOM.width / 4, ROOM.depth / 4)

  return new THREE.MeshStandardMaterial({
    map,
    // 参考是 0x8f938f，但那是在 2.2 倍灯箱环境下；这里提亮一档才能看清骨料
    color: 0xb0b4b0,
    roughness: 0.86,
    metalness: 0.04,
    envMapIntensity: 0.22,
  })
}

/**
 * 优先用 Poliigon 的板岩贴图，任意一张失败都退回程序化地坪 ——
 * 不能因为贴图 404 就让整个房间没有地面。
 */
async function loadFloorMaterial(anisotropy: number) {
  const base = `${import.meta.env.BASE_URL}${FLOOR_TEXTURE_DIR}`

  try {
    const [map, normalMap, roughnessMap] = await Promise.all([
      loadTexture(
        `${base}${FLOOR_TEXTURE_FILES.baseColor}`,
        THREE.SRGBColorSpace,
        anisotropy,
      ),
      loadTexture(
        `${base}${FLOOR_TEXTURE_FILES.normal}`,
        THREE.NoColorSpace,
        anisotropy,
      ),
      loadTexture(
        `${base}${FLOOR_TEXTURE_FILES.roughness}`,
        THREE.NoColorSpace,
        anisotropy,
      ),
    ])

    return createSlateFloorMaterial({ map, normalMap, roughnessMap })
  } catch (error) {
    console.error('load slate floor textures failed:', error)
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
  /** 上部涂料材质，暴露出去方便整体调色 */
  paint: THREE.MeshStandardMaterial
}

/**
 * 一面墙由四段竖向叠起来：踢脚 → 瓷砖墙裙 → 压顶条 → 上部涂料。
 *
 * 局部坐标：内表面贴 z = 0，墙体向 -z 延伸，沿 +x 从 0 铺到 length。
 */
function buildWall(
  length: number,
  { x, z, rotationY = 0 }: WallPlacement,
): BuiltWall {
  const t = WALL_THICKNESS
  const tileHeight = TILE_TOP - SKIRTING_HEIGHT
  const paintHeight = ROOM.height - TILE_TOP - TRIM_HEIGHT

  const group = new THREE.Group()
  group.name = 'lab-wall'

  const tile = new THREE.Mesh(
    new THREE.BoxGeometry(length, tileHeight, t),
    createTileMaterial(length, tileHeight),
  )
  tile.name = 'wall-tile'
  tile.position.set(length / 2, SKIRTING_HEIGHT + tileHeight / 2, -t / 2)

  const skirting = new THREE.Mesh(
    new THREE.BoxGeometry(length, SKIRTING_HEIGHT, t + 0.01),
    skirtingMaterial,
  )
  skirting.name = 'wall-skirting'
  skirting.position.set(length / 2, SKIRTING_HEIGHT / 2, (0.01 - t) / 2)

  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(length, TRIM_HEIGHT, t + 0.012),
    trimMaterial,
  )
  trim.name = 'wall-trim'
  trim.position.set(length / 2, TILE_TOP + TRIM_HEIGHT / 2, (0.012 - t) / 2)

  const paintMat = createPaintMaterial(length)
  const paint = new THREE.Mesh(
    new THREE.BoxGeometry(length, paintHeight, t),
    paintMat,
  )
  paint.name = 'wall-paint'
  paint.position.set(
    length / 2,
    TILE_TOP + TRIM_HEIGHT + paintHeight / 2,
    -t / 2,
  )

  group.add(tile, skirting, trim, paint)
  group.position.set(x, 0, z)
  group.rotation.y = rotationY
  return { group, paint: paintMat }
}

/**
 * 建三面墙 + 地面。
 *
 * 坐标约定（内腔）：
 * - 左墙内表面 x = -width / 2，沿 z 从 0 铺到 -depth
 * - 里墙内表面 z = -depth，沿 x 铺满
 * - 地面顶面 y = 0
 *
 * 瓷砖材质按墙分别创建（每面墙 repeat 不同），几何体归 scene 所有，
 * **不要单独 dispose**，由 useThree 的 disposeScene 递归释放。
 */
export interface WallsOptions {
  /** 渲染器支持的最大各向异性；贴图斜视时靠它保住砖缝细节，默认 8 */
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

  // 先发起贴图请求，让 IO 和下面的墙体构建并行
  const floorMaterialPromise = loadFloorMaterial(options.anisotropy ?? 8)

  const group = new THREE.Group()
  group.name = 'lab-room'

  // 里墙：右端多出一个墙厚。地面两侧各多铺了一个 t 来盖住墙根，
  // 里墙若还是 width 长，就会比地面短一截，右侧露出阶梯状的错位。
  const back = buildWall(width + t, { x: -width / 2, z: -depth })
  group.add(back.group)

  // 左墙：局部 +x 要转到世界 -z，所以绕 Y 转 +90°
  group.add(
    buildWall(depth, { x: -width / 2, z: 0, rotationY: Math.PI / 2 }).group,
  )

  if (options.enclosed) {
    // 右墙：内表面 x = +width/2、朝 -x。局部 +x 同样要落到世界 -z，
    // 但墙厚得往 +x（室外侧）长，所以用 -90° —— 用 +90° 会长到房间里去
    const right = buildWall(depth, {
      x: width / 2,
      z: -depth,
      rotationY: -Math.PI / 2,
    }).group
    // 命名是为了让页面能在"俯瞰视角"下把它们藏起来，否则会挡住视线
    right.name = 'lab-wall-right'
    group.add(right)

    // 前墙：内表面 z = 0、朝 -z（房间在 z < 0 那一侧），墙厚往 +z 长
    const front = buildWall(width + t, {
      x: width / 2,
      z: 0,
      rotationY: Math.PI,
    }).group
    front.name = 'lab-wall-front'
    group.add(front)
  }

  // 地面往三侧各多铺一个墙厚：两侧盖住墙根，里侧托住里墙的底板，
  // 否则从右前方看，地面会比墙短一个 t，右下角出现台阶
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(width + t * 2, t, depth + t),
    await floorMaterialPromise,
  )
  floor.name = 'lab-floor'
  floor.position.set(0, -t / 2, -(depth + t) / 2)

  group.add(floor)

  if (options.enclosed) {
    const ceiling = new THREE.Mesh(
      // 与地面同尺寸，四边都盖住墙顶
      new THREE.BoxGeometry(width + t * 2, t, depth + t),
      ceilingMaterial,
    )
    ceiling.name = 'lab-ceiling'
    // 房间净高到 y = height，天花板底面贴在这个高度上
    ceiling.position.set(0, ROOM.height + t / 2, -(depth + t) / 2)
    group.add(ceiling)
  }

  return { group, material: back.paint }
}
