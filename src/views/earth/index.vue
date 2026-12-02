<template>
  <div ref="container" class="earth_view"></div>
</template>

<script setup lang="ts">
import { useBottomGrid } from '@/utils/3DUtils'
import { useThree } from '@/utils/3DUtils/useThree'
import { createEarth } from './earth'
import * as THREE from 'three'

const container = ref<HTMLElement | null>(null)

const { onReady, onBeforeRender } = useThree(container, {
  cameraPosition: { x: 2.4, y: 2, z: 5 },
  controls: false,
})

onReady(async ({ scene, renderer, controls }) => {
  // 环境光只负责让夜面不全黑，压得很低，明暗主要交给太阳
  scene.add(new THREE.AmbientLight(0xffffff, 0.08))

  // 太阳位置决定晨昏线落在哪条经线上：现在是 (5, 2, 3)，从右上打过来
  const sun = new THREE.DirectionalLight(0xffffff, 3)
  sun.position.set(5, 2, 3)
  scene.add(sun)

  const earth = await createEarth({
    sun,
    // 不开各向异性，球体边缘的贴图会糊成一片
    anisotropy: renderer.capabilities.getMaxAnisotropy(),
  })
  earth.group.position.set(0, 2, 0)

  const timer = new THREE.Clock()
  function tick() {
    const elapsedTime = timer.getElapsedTime()
    earth.group.rotation.y = elapsedTime * 0.1
    requestAnimationFrame(tick)
  }

  tick()
  scene.add(earth.group)

  useBottomGrid(scene)

  // 视线对准球心
  if (controls) {
    controls.target.set(0, 2, 0)
    controls.update()
  }

  // 云层自转 + 同步太阳方向，夜景遮罩依赖它
  onBeforeRender(({ delta, camera }) => earth.update(delta, camera))
})
</script>

<style scoped>
.earth_view {
  position: relative;
  margin: auto;
  width: 100%;
  height: 100%;
}
</style>
