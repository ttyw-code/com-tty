<template>
  <div class="earth_view">
    <div ref="container" class="earth_view__canvas"></div>
    <p v-if="status === 'loading'" class="earth_view__tip">地球贴图加载中…</p>
    <p v-else-if="status === 'error'" class="earth_view__tip is-error">
      地球加载失败，请刷新重试
    </p>
    <p v-else class="earth_view__tip">拖拽旋转 · 滚轮缩放</p>
  </div>
</template>

<script setup lang="ts">
import { useThree } from '@/utils/3DUtils/useThree'
import { createEarth } from './earth'
import { createStars } from './stars'
import * as THREE from 'three'

type EarthHandle = Awaited<ReturnType<typeof createEarth>>

const container = ref<HTMLElement | null>(null)
const status = ref<'loading' | 'ready' | 'error'>('loading')
let earth: EarthHandle | null = null

const { onReady, onBeforeRender } = useThree(container, {
  cameraPosition: { x: 2.4, y: 2, z: 5 },
  controls: false,
})

onReady(async ({ scene, renderer, controls }) => {
  try {
    // 环境光只负责让夜面不全黑，压得很低，明暗主要交给太阳
    scene.add(new THREE.AmbientLight(0xffffff, 0.08))

    // 太阳位置决定晨昏线落在哪条经线上：现在是 (5, 2, 3)，从右上打过来
    const sun = new THREE.DirectionalLight(0xffffff, 3)
    sun.position.set(5, 2, 3)
    scene.add(sun)

    const stars = await createStars()
    const globe = await createEarth({
      sun,
      // 不开各向异性，球体边缘的贴图会糊成一片
      anisotropy: renderer.capabilities.getMaxAnisotropy(),
    })
    earth = globe
    scene.add(globe.group, stars.group)

    // 视线对准球心
    if (controls) {
      controls.target.set(0, 2, 0)
      controls.update()
    }
    status.value = 'ready'
  } catch (error) {
    status.value = 'error'
    console.error('load earth scene failed:', error)
  }
})

// 自转和云层更新都放进 useThree 的帧循环里，不再自己另开一条 rAF
onBeforeRender(({ delta, elapsed, camera }) => {
  if (!earth) return
  earth.group.rotation.y = elapsed * 0.1
  // 云层自转 + 同步太阳方向，夜景遮罩依赖它
  earth.update(delta, camera)
})
</script>

<style scoped>
.earth_view {
  position: relative;
  margin: auto;
  width: 100%;
  height: 100%;
}

.earth_view__canvas {
  position: absolute;
  inset: 0;
}

.earth_view__tip {
  position: absolute;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  padding: 6px 12px;
  border-radius: 999px;
  background: rgb(0 0 0 / 45%);
  color: rgb(255 255 255 / 80%);
  font-size: 13px;
  white-space: nowrap;
  pointer-events: none;
}

.earth_view__tip.is-error {
  color: #ffb4a8;
}
</style>
