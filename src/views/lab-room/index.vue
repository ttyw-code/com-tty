<template>
  <div ref="container" class="walls_view"></div>
</template>

<script setup lang="ts">
import { useThree } from '@/utils/3DUtils/useThree'
import { ROOM, createWalls } from './labWalls'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

// 森林模型暂时没接进实验室，先注释掉 import，接回时一起取消
// import { creatForest } from './forest'

const container = ref<HTMLElement | null>(null)

const { onReady } = useThree(container, {
  bgColor: 0x15171c,
  // 站在房间右前方外侧，斜看进三面墙围出的角落
  cameraPosition: { x: 4, y: 2.6, z: 4.4 },
  fov: 50,
})

onReady(async ({ scene, controls, renderer }) => {
  // 实验室是顶部荧光灯均匀照明：环境贴图 + 半球光打底，
  // 方向光只留一点用来区分三面墙的朝向，不要摄影棚那种硬阴影
  const pmrem = new THREE.PMREMGenerator(renderer)
  try {
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    // RoomEnvironment 本身不是均匀的（有灯箱也有暗角），IBL 给太多会让
    // 两面朝向不同的墙一亮一灰，这里压到只负责一点点反射
    scene.environmentIntensity = 0.25
  } catch (error) {
    // 环境贴图失败的机器（比如无 GPU 的软件渲染）不该让整个场景黑掉，退回直接光
    console.error('create environment map failed:', error)
  } finally {
    pmrem.dispose()
  }

  // 顶灯当环境光用：半球光给大方向（天棚亮、地面反射暗），
  // 再补一层很弱的平行光区分三个面的朝向，避免浅色墙被推到纯白
  scene.add(new THREE.HemisphereLight(0xf7faff, 0xcfd4cf, 0.85))
  scene.add(new THREE.AmbientLight(0xffffff, 0.5))

  const lamp = new THREE.DirectionalLight(0xffffff, 0.15)
  lamp.position.set(4, 8, 3)
  scene.add(lamp)

  // // 主光从右上前方来，三面墙自然分出三级明暗，立体感主要靠它
  // const sun = new THREE.DirectionalLight(0xffffff, 1.1)
  // sun.position.set(8, 9, 5)
  // scene.add(sun)
  // creatForest(scene)
  // 地面要等板岩贴图加载完，最长边靠渲染器的各向异性上限保住砖缝细节
  const { group: room } = await createWalls({
    anisotropy: renderer.capabilities.getMaxAnisotropy(),
  })
  scene.add(room)

  const colortestM = new THREE.MeshStandardMaterial({
    color: 0x3366ff,
  })
  const g1 = new THREE.SphereGeometry(1, 32, 32)
  const m1 = new THREE.Mesh(g1, colortestM)
  m1.position.set(-3, 3, -3)

  const emissiveM = new THREE.MeshStandardMaterial({
    color: 0x111111,
    emissive: 0xff3322,
    emissiveIntensity: 1,
  })

  const g2 = new THREE.SphereGeometry(1, 32, 32)
  const m2 = new THREE.Mesh(g2, emissiveM)
  m2.position.set(3, 3, -3)
  // scene.add(m1, m2)
  // const gui = new GUI()
  // 绕墙角转着看；禁平移，免得把房间推出画面
  if (controls) {
    // controls.enablePan = false
    // 房间改小后机位同步拉近：初始距离约 9.1，缩放卡在它两侧
    // controls.minDistance = 6
    // controls.maxDistance = 14
    controls.target.set(0, 1.5, -ROOM.depth / 2)
    controls.update()

    // // change 在拖动 / 滚轮时按帧触发，正好用来做实时输出
    // controls.addEventListener('change', () => reportCamera(camera))
    // reportCamera(camera)
  }
})
</script>

<style scoped>
.walls_view {
  position: relative;
  margin: auto;
  width: 100%;
  height: 100%;
}

.walls_hud {
  position: absolute;
  right: 16px;
  bottom: 16px;
  /* canvas 是后插入的绝对定位元素，不给层级会被盖住 */
  z-index: 1;
  padding: 8px 12px;
  border-radius: 8px;
  background: rgb(0 0 0 / 45%);
  color: rgb(255 255 255 / 85%);
  font:
    12px/1.6 ui-monospace,
    consolas,
    monospace;
  white-space: pre;
  pointer-events: none;
  backdrop-filter: blur(4px);
}
</style>
