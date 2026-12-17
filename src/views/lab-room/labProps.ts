import * as THREE from 'three'

/**
 * 实验室里的占位陈设：两张实验台（黑色环氧台面 + 钢架 + 下层置物板），
 * 台面上各放一台小仪器和一只烧杯，用来给顶灯提供明确的投影对象。
 *
 * 全部程序化几何，不依赖外部模型；不想要时把 createLabProps 从 index.vue 去掉即可。
 */

const BENCH_LENGTH = 2.6
const BENCH_WIDTH = 0.9
const BENCH_HEIGHT = 0.85
/** 圆管桌腿半径：圆腿投出来的影子带弧度，比方管自然 */
const LEG_RADIUS = 0.024

const LEG_POSITIONS: Array<[number, number]> = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
]

function buildBench() {
  const bench = new THREE.Group()

  const topMat = new THREE.MeshStandardMaterial({
    color: 0x24282b,
    roughness: 0.5,
    metalness: 0.05,
    envMapIntensity: 0.5,
  })
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x8a9094,
    roughness: 0.38,
    metalness: 0.85,
    envMapIntensity: 0.7,
  })
  const shelfMat = new THREE.MeshStandardMaterial({
    color: 0x3d4245,
    roughness: 0.6,
    metalness: 0.3,
    envMapIntensity: 0.4,
  })
  const deviceMat = new THREE.MeshStandardMaterial({
    color: 0x2f3438,
    roughness: 0.45,
    metalness: 0.35,
    envMapIntensity: 0.5,
  })
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xd6e6e8,
    roughness: 0.08,
    metalness: 0,
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
  })

  // 环氧台面
  const top = new THREE.Mesh(
    new THREE.BoxGeometry(BENCH_LENGTH, 0.05, BENCH_WIDTH),
    topMat,
  )
  top.position.y = BENCH_HEIGHT - 0.025
  bench.add(top)

  // 四条圆管钢腿
  const legHeight = BENCH_HEIGHT - 0.05
  const legGeo = new THREE.CylinderGeometry(
    LEG_RADIUS,
    LEG_RADIUS,
    legHeight,
    16,
  )
  for (const [sx, sz] of LEG_POSITIONS) {
    const leg = new THREE.Mesh(legGeo, steelMat)
    leg.position.set(
      sx * (BENCH_LENGTH / 2 - 0.08),
      legHeight / 2,
      sz * (BENCH_WIDTH / 2 - 0.08),
    )
    bench.add(leg)
  }

  // 下层置物板
  const shelf = new THREE.Mesh(
    new THREE.BoxGeometry(BENCH_LENGTH - 0.2, 0.03, BENCH_WIDTH - 0.14),
    shelfMat,
  )
  shelf.position.y = 0.18
  bench.add(shelf)

  // 台面仪器：给阴影一个够高的遮挡物
  const device = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.26, 0.28),
    deviceMat,
  )
  device.position.set(-0.55, BENCH_HEIGHT + 0.13, 0.05)
  bench.add(device)

  // 玻璃烧杯
  const beaker = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.07, 0.18, 24, 1, true),
    glassMat,
  )
  beaker.position.set(0.35, BENCH_HEIGHT + 0.09, -0.05)
  bench.add(beaker)

  bench.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true
      object.receiveShadow = true
    }
  })

  return bench
}

export function createLabProps(): THREE.Group {
  const group = new THREE.Group()
  group.name = 'lab-props'

  const placements = [
    { x: -3.2, z: -3.8 },
    { x: 3.2, z: -3.8 },
  ]

  for (const { x, z } of placements) {
    const bench = buildBench()
    bench.position.set(x, 0, z)
    group.add(bench)
  }

  return group
}
