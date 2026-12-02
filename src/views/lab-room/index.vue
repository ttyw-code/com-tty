<template>
  <div ref="container" class="walls_view"></div>
</template>

<script setup lang="ts">
import { useThree } from '@/utils/3DUtils/useThree'
import { ROOM, createWalls } from './labWalls'
import * as THREE from 'three'
// import { creatForest } from './forest'

const container = ref<HTMLElement | null>(null)

const { onReady } = useThree(container, {
  bgColor: 0x15171c,
  // 站在房间右前方外侧，斜看进三面墙围出的角落；再近一点地面前沿会贴边
  cameraPosition: { x: 0, y: 12.8, z: 6.4 },
  fov: 50,
})

onReady(({ scene, camera, controls }) => {
  // 天光打底：天空偏白、地面反射偏灰，保证背光面不会死黑
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb0b4ba, 0.65))

  // 主光从右上前方来，三面墙自然分出三级明暗，立体感主要靠它
  const sun = new THREE.DirectionalLight(0xffffff, 1.1)
  sun.position.set(8, 9, 5)
  scene.add(sun)
  // creatForest(scene)
  const room = createWalls().group
  room.position.set(1.5, 0, 0)
  scene.add(room)
  // const gui = new GUI()
  // 绕墙角转着看；禁平移，免得把房间推出画面
  if (controls) {
    controls.enablePan = false
    // 初始机位距 target 约 11.7，把缩放卡在它两侧：
    // 拉到 7 以内相机会钻进墙角贴地面前沿，16 以外三面墙就缩成一小块了
    controls.minDistance = 7
    controls.maxDistance = 24
    controls.target.set(0, ROOM.height * 0.42, -ROOM.depth / 2)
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
