import * as THREE from 'three'
import { ROOM } from './labWalls'

/**
 * 实验室的顶灯：4 盏吊装线型灯。
 *
 * 每盏灯用 3 个错位的小 SpotLight 沿灯管方向排开，而不是一个点光源：
 * 3 个点各自投一套影子，叠起来就是半影（中间深、两边渐浅），
 * 光斑也从"一个圆"变成"一条长条柔光"。
 *
 * 四盏灯不再完全对称：位置、亮度、色温都带一点差异，模拟灯管老化/镇流器个体差，
 * 否则四个一模一样的光斑和影子会显得像程序批量生成。
 */

/** 灯壳尺寸：2.2m 长的线型吊灯 */
const FIXTURE_LENGTH = 2.2
const FIXTURE_WIDTH = 0.16
/** 灯壳中心高度（净高 4m，吊下来 38cm） */
const HANG_Y = 3.62

/** 单盏灯的总光强（三个子光源均分），cd */
const FIXTURE_INTENSITY = 28
/** 子光源沿灯管长度方向的错位（m） */
const SUB_LIGHT_OFFSETS = [-0.72, 0, 0.72]
/** 基准下照锥半角 */
const BASE_SPREAD = Math.PI / 2.6
const BASE_PENUMBRA = 0.85

interface FixtureConfig {
  x: number
  z: number
  /** 相对基准亮度的倍率（模拟灯管老化差异） */
  power: number
  /** 单盏灯的色温 */
  color: number
  /** 下照锥角度倍率，稍微错开光斑大小 */
  spread: number
}

const FIXTURES: FixtureConfig[] = [
  { x: -3.32, z: -2.06, power: 1.0, color: 0xfff1de, spread: 1.0 },
  { x: 3.04, z: -1.86, power: 0.84, color: 0xf8f2e6, spread: 0.97 },
  { x: -3.04, z: -5.66, power: 0.92, color: 0xfff4e4, spread: 1.02 },
  { x: 3.28, z: -5.44, power: 0.74, color: 0xedf3ff, spread: 0.95 },
]

export interface LabLightRig {
  /** 灯具本体（外壳 + 发光罩 + 吊杆），俯瞰时随天花板一起隐藏 */
  fixtures: THREE.Group
  /** 真正参与照明的聚光灯组，含各自的 target；两种视角都保留 */
  lights: THREE.Group
}

export function createLabLightRig(): LabLightRig {
  const fixtures = new THREE.Group()
  fixtures.name = 'lab-light-fixtures'

  const lights = new THREE.Group()
  lights.name = 'lab-lights'

  const housingMat = new THREE.MeshStandardMaterial({
    color: 0x2c3033,
    roughness: 0.45,
    metalness: 0.55,
    envMapIntensity: 0.4,
  })
  const rodMat = new THREE.MeshStandardMaterial({
    color: 0x3a3e42,
    roughness: 0.5,
    metalness: 0.6,
    envMapIntensity: 0.3,
  })

  const housingGeo = new THREE.BoxGeometry(FIXTURE_LENGTH, 0.06, FIXTURE_WIDTH)
  const diffuserGeo = new THREE.BoxGeometry(
    FIXTURE_LENGTH - 0.12,
    0.012,
    FIXTURE_WIDTH - 0.05,
  )
  const rodLen = ROOM.height - HANG_Y - 0.06
  const rodGeo = new THREE.CylinderGeometry(0.006, 0.006, rodLen, 6)

  for (const config of FIXTURES) {
    const { x, z, power, color, spread } = config

    // 发光罩：按该灯的亮度/色温调自发光，泛光颜色也跟着略有差别
    const diffuserMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(color),
      emissiveIntensity: 2.4 + power * 1.1,
      roughness: 0.4,
      metalness: 0,
    })

    const fixture = new THREE.Group()
    fixture.position.set(x, HANG_Y, z)

    const housing = new THREE.Mesh(housingGeo, housingMat)
    const diffuser = new THREE.Mesh(diffuserGeo, diffuserMat)
    diffuser.position.y = -0.04
    fixture.add(housing, diffuser)

    // 两根吊杆，垂直连到天花板
    for (const dx of [-FIXTURE_LENGTH / 2 + 0.18, FIXTURE_LENGTH / 2 - 0.18]) {
      const rod = new THREE.Mesh(rodGeo, rodMat)
      rod.position.set(dx, 0.03 + rodLen / 2, 0)
      fixture.add(rod)
    }
    fixtures.add(fixture)

    // 一盏灯拆成 3 个错位子光源：每个负责 1/3 强度，各自投一份影子
    const perLight = (FIXTURE_INTENSITY * power) / SUB_LIGHT_OFFSETS.length
    for (const offset of SUB_LIGHT_OFFSETS) {
      const spot = new THREE.SpotLight(
        color,
        perLight,
        0,
        BASE_SPREAD * spread,
        BASE_PENUMBRA,
        2,
      )
      // 发光面在灯壳下方，光源也放在灯壳下面一点，避免被自身遮挡
      spot.position.set(x + offset, HANG_Y - 0.1, z)
      spot.target.position.set(x + offset, 0, z)
      spot.castShadow = true
      // 12 盏阴影灯：单张 512，和之前 4×1024 的总纹素量持平
      spot.shadow.mapSize.set(512, 512)
      spot.shadow.camera.near = 0.4
      spot.shadow.camera.far = 10
      spot.shadow.bias = -0.0005
      spot.shadow.normalBias = 0.02
      lights.add(spot, spot.target)
    }
  }

  return { fixtures, lights }
}
