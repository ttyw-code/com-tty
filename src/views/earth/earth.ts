import * as THREE from 'three'

/**
 * 地球：贴图分层 + 昼夜遮罩 + 独立云层 + 大气边缘光。
 *
 * ## 五张贴图分别挂在哪
 *
 * | 文件                  | 材质槽        | 色彩空间 | 说明                          |
 * |-----------------------|---------------|---------|-------------------------------|
 * | 2k_earth_daymap       | map           | sRGB    | 漫反射底色                     |
 * | 2k_earth_nightmap     | emissiveMap   | sRGB    | 城市灯光，只在背光面点亮        |
 * | 2k_earth_clouds       | alphaMap      | Linear  | 黑底白云，白云处不透明          |
 * | 2k_earth_normal_map   | normalMap     | Linear  | 由高程求导，别当颜色图用        |
 * | 2k_earth_roughness    | roughnessMap  | Linear  | 海洋 ~0.12，陆地 1.0           |
 *
 * ## 三个必须做对的点
 *
 * 1. **色彩空间**：只有"给人看的图"（day / night）设 sRGB；
 *    normal / roughness / alpha 这类**数据图必须 NoColorSpace**。
 *    数据图误设 sRGB 会被做一次 gamma 变换，法线方向和粗糙度全歪。
 * 2. **emissive 颜色默认是黑**。只挂 emissiveMap 不把 emissive 设成白色，
 *    夜景一点都不亮 —— 这是最常见的"贴图挂了但没反应"。
 * 3. **roughnessMap 不能直接用 specular 图**。Solar System Scope 的
 *    specular 图是「白=海洋（反光强）」，而 roughness 语义相反，
 *    直接当 roughnessMap 用会变成"海面哑光、陆地反光"。
 *    这里用的 2k_earth_roughness.png 已经反相并重映射过。
 */

const DEFAULT_BASE_URL = '/earth2KTexture/'

const TEXTURE_FILES = {
  day: '2k_earth_daymap.jpg',
  night: '2k_earth_nightmap.jpg',
  clouds: '2k_earth_clouds.jpg',
  normal: '2k_earth_normal_map.png',
  roughness: '2k_earth_roughness.png',
} as const

/** 云层球壳相对地球的半径倍率。太小会和地表争深度，太大云会"飘"离表面 */
const CLOUD_SCALE = 1.012
const ATMOSPHERE_SCALE = 1.045

export interface EarthOptions {
  /** 太阳方向光源，决定晨昏线位置，也被夜景遮罩读取 */
  sun: THREE.DirectionalLight
  /** 纹理目录，默认 /earth2KTexture/ */
  baseUrl?: string
  /**
   * 各向异性过滤等级。
   * 传 `renderer.capabilities.getMaxAnisotropy()`，球面边缘的贴图才不会糊成一片。
   */
  anisotropy?: number
  /** 地球半径，默认 1 */
  radius?: number
  /** 法线强度，默认 0.6。2K 地形图放大到半径 1 的球上，太强会像橘子皮 */
  normalScale?: number
  /** 夜景亮度，默认 1.6 */
  nightIntensity?: number
  /** 云层自转速度（弧度/秒），默认 0.01。比地球自转略快才不显得粘在地表 */
  cloudSpeed?: number
  /** 是否加大气边缘光，默认 true */
  atmosphere?: boolean
}

export interface Earth {
  group: THREE.Group
  globe: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>
  clouds: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>
  /**
   * 每帧调用。
   * 云层自转 + 把太阳方向转到视图空间供夜景遮罩使用。
   * `delta` 为秒。
   */
  update: (delta: number, camera: THREE.Camera) => void
}

/**
 * 加载一张贴图并按用途设置色彩空间与过滤参数。
 *
 * `wrapS = RepeatWrapping` 是为了让 mipmap 在经度 180° 的接缝处能跨边界采样；
 * 用默认的 ClampToEdge 时接缝会有一条略暗的竖缝。
 */
async function loadTexture(
  loader: THREE.TextureLoader,
  url: string,
  options: { srgb: boolean; anisotropy: number },
): Promise<THREE.Texture> {
  const texture = await loader.loadAsync(url)
  texture.colorSpace = options.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  texture.anisotropy = options.anisotropy
  texture.wrapS = THREE.RepeatWrapping
  return texture
}

/**
 * 创建地球。
 *
 * 返回值挂到自己的 group 上即可，**不要在页面卸载时手动 dispose**：
 * 材质的贴图归 scene 所有，由 useThree 的 disposeScene 递归释放。
 *
 * @example
 * onReady(async ({ scene, renderer }) => {
 *   const sun = new THREE.DirectionalLight(0xffffff, 3)
 *   sun.position.set(5, 2, 3)
 *   scene.add(sun)
 *
 *   const earth = await createEarth({
 *     sun,
 *     anisotropy: renderer.capabilities.getMaxAnisotropy(),
 *   })
 *   scene.add(earth.group)
 *
 *   onBeforeRender(({ delta, camera }) => earth.update(delta, camera))
 * })
 */
export async function createEarth(options: EarthOptions): Promise<Earth> {
  const {
    sun,
    baseUrl = DEFAULT_BASE_URL,
    anisotropy = 1,
    radius = 1,
    normalScale = 0.6,
    nightIntensity = 1.6,
    cloudSpeed = 0.01,
    atmosphere = true,
  } = options

  const loader = new THREE.TextureLoader()

  let day: THREE.Texture
  let night: THREE.Texture
  let cloudMap: THREE.Texture
  let normal: THREE.Texture
  let roughness: THREE.Texture
  try {
    ;[day, night, cloudMap, normal, roughness] = await Promise.all([
      loadTexture(loader, baseUrl + TEXTURE_FILES.day, {
        srgb: true,
        anisotropy,
      }),
      loadTexture(loader, baseUrl + TEXTURE_FILES.night, {
        srgb: true,
        anisotropy,
      }),
      // alpha 是数据，误设 sRGB 会让云变淡
      loadTexture(loader, baseUrl + TEXTURE_FILES.clouds, {
        srgb: false,
        anisotropy,
      }),
      loadTexture(loader, baseUrl + TEXTURE_FILES.normal, {
        srgb: false,
        anisotropy,
      }),
      loadTexture(loader, baseUrl + TEXTURE_FILES.roughness, {
        srgb: false,
        anisotropy,
      }),
    ])
  } catch (error) {
    console.error(
      `[earth] 贴图加载失败，检查 ${baseUrl} 下是否缺少文件：` +
        Object.values(TEXTURE_FILES).join(' / '),
      error,
    )
    throw error
  }

  const group = new THREE.Group()
  group.name = 'earth'

  /* ---------------------------------------------------------------- *
   * 地球本体
   * ---------------------------------------------------------------- */

  const globeMaterial = new THREE.MeshStandardMaterial({
    map: day,
    normalMap: normal,
    normalScale: new THREE.Vector2(normalScale, normalScale),
    roughnessMap: roughness,
    // roughness / metalness 是 roughnessMap 的乘数，保持 1 才能让贴图原样生效
    roughness: 1,
    metalness: 0,
    // ⚠️ 必须给白色：emissive 默认是黑，乘上任何 emissiveMap 都还是黑
    emissive: new THREE.Color(0xffffff),
    emissiveMap: night,
    emissiveIntensity: nightIntensity,
  })

  /** 太阳方向（视图空间），供夜景遮罩使用 */
  const sunDirView = { value: new THREE.Vector3(0, 0, 1) }

  /**
   * 夜景遮罩：让城市灯光只出现在背光面。
   * 不注入的话 emissiveMap 是**全表面**自发光，白天的陆地也会亮着灯。
   *
   * 这里依赖 three 的着色器 chunk 名，升级大版本后需要复查。
   */
  globeMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.sunDirView = sunDirView
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 sunDirView;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // vNormal 是视图空间法线，太阳方向也已在 update() 里转到视图空间
        float sunFacing = dot(normalize(vNormal), sunDirView);
        // sunFacing = 1 正对太阳（白昼，熄灯）；-1 完全背光（夜晚，点亮）
        totalEmissiveRadiance *= 1.0 - smoothstep(-0.25, 0.08, sunFacing);`,
      )
  }
  // 改过 shader 就必须给独立缓存键，否则会和其它 Standard 材质共用已编译的 program
  globeMaterial.customProgramCacheKey = () => 'earth-night-mask'

  const globe = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 96, 48),
    globeMaterial,
  )
  globe.name = 'earth-globe'
  group.add(globe)

  /* ---------------------------------------------------------------- *
   * 云层：独立球壳，自己转
   * ---------------------------------------------------------------- */

  const cloudMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    // 云图是黑底白云，alphaMap 读绿色通道，白云处不透明、黑底处透明
    alphaMap: cloudMap,
    transparent: true,
    // 透明外壳不写深度，否则半透明像素会挡住后面的地球本体
    depthWrite: false,
    // 云是散射体，没有金属感和锐利高光
    roughness: 1,
    metalness: 0,
  })

  const clouds = new THREE.Mesh(
    new THREE.SphereGeometry(radius * CLOUD_SCALE, 96, 48),
    cloudMaterial,
  )
  clouds.name = 'earth-clouds'
  group.add(clouds)

  /* ---------------------------------------------------------------- *
   * 大气边缘光（可选）
   *
   * 注意：贴图图层只能解决"表面长什么样"，大气层是一条**轮廓光**，
   * 靠贴图做不出来，只能用 Fresnel 在着色器里算。
   * ---------------------------------------------------------------- */

  if (atmosphere) {
    const atmosphereMaterial = new THREE.ShaderMaterial({
      transparent: true,
      // 渲染球体内壁，才看得见"包在外面的壳"
      side: THREE.BackSide,
      // 叠加混合：不遮挡后面的东西，只往上加光
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      uniforms: {
        glowColor: { value: new THREE.Color(0x4a90d9) },
      },
      vertexShader: `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 glowColor;
        varying vec3 vNormal;
        void main() {
          // 正对相机处 dot≈1 → 不亮；轮廓边缘 dot≈0 → 最亮
          float rim = pow(1.0 - abs(dot(vNormal, vec3(0.0, 0.0, 1.0))), 3.0);
          gl_FragColor = vec4(glowColor, rim * 0.85);
        }
      `,
    })

    const atmosphereMesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius * ATMOSPHERE_SCALE, 64, 32),
      atmosphereMaterial,
    )
    atmosphereMesh.name = 'earth-atmosphere'
    group.add(atmosphereMesh)
  }

  /* ---------------------------------------------------------------- *
   * 每帧更新
   * ---------------------------------------------------------------- */

  const sunDirectionWorld = new THREE.Vector3()
  const inverseViewMatrix = new THREE.Matrix4()

  const update = (delta: number, camera: THREE.Camera) => {
    clouds.rotation.y += delta * cloudSpeed
    // globe.rotation.y += delta * cloudSpeed

    // 方向光的朝向 = target 指向 position，归一化后即"太阳在哪个方向"
    sunDirectionWorld.copy(sun.position).sub(sun.target.position).normalize()

    // 相机矩阵要先手动刷新：useThree 的 onBeforeRender 早于 renderer.render，
    // 此刻 matrixWorldInverse 还是上一帧的值
    camera.updateMatrixWorld()
    inverseViewMatrix.copy(camera.matrixWorld).invert()
    sunDirView.value
      .copy(sunDirectionWorld)
      .transformDirection(inverseViewMatrix)
      .normalize()
  }

  return { group, globe, clouds, update }
}
