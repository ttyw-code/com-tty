<template>
  <div class="home_page">
    <div ref="container" class="home_background"></div>
    <div class="home_page__content">
      <section v-for="i in 3" :key="i" class="sec">
        <h1 v-if="i === 1">graph {{ i }}</h1>
        <h2 v-else>graph {{ i }}</h2>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useThree } from '@/utils/3DUtils/useThree'
import * as THREE from 'three'
import vert from '../shader/shader.vert.glsl'
import frag from '../shader/shader.frag.glsl'

const container = ref<HTMLElement | null>(null)
let box: THREE.Mesh<THREE.BufferGeometry, THREE.RawShaderMaterial> | null = null

const { onReady, onBeforeRender } = useThree(container, {
  cameraPosition: { x: 0, y: 0, z: 5 },
  controls: false,
})

onReady(({ scene }) => {
  const debugObj = {
    surfaceColor: '#186691',
    depthColor: '#9bd8ff',
  }

  const mesh = new THREE.Mesh(
    new THREE.TorusKnotGeometry(1, 0.3, 128, 32),
    // map 会和 color 相乘，所以这里不能再留 0xffff00，否则整张贴图被染黄
    new THREE.RawShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      side: THREE.DoubleSide,
      // wireframe: true,
      uniforms: {
        // 片元里暂时没用，留着方便试色
        uColor: { value: new THREE.Color('#fff') },
        uTime: { value: 0 },

        uFrequency: { value: new THREE.Vector2(4.0, 1.5) },
        uElevation: { value: 0.1 },
        uDepthColor: { value: new THREE.Color(debugObj.depthColor) },
        uSurfaceColor: { value: new THREE.Color(debugObj.surfaceColor) },
        uColorOffset: { value: 0.08 },
        uColorMultiplier: { value: 5.0 },
        // uTexture: {
        //   value: new THREE.TextureLoader().load(
        //     `${import.meta.env.BASE_URL}textures/chelsea-crest-1024.png`,
        //   ),
        // },
      },
    }),
  )
  scene.add(mesh)
  box = mesh
})

// 动画交给 useThree 的帧循环：不再自己开 requestAnimationFrame（卸载时会漏 cancellation）
onBeforeRender(({ elapsed }) => {
  if (!box) return
  box.material.uniforms.uTime.value = elapsed
  box.rotation.x = elapsed * 0.1
  box.rotation.y = elapsed * 0.12
})
</script>

<style scoped lang="scss">
.home_background {
  position: sticky;
  top: 0;
  width: 100%;
  height: 100vh;
}

.home_page__content {
  position: absolute;
  inset: 0;

  .sec {
    min-height: calc(100dvh - 64px);
    display: flex;
    flex-direction: column;
    justify-content: flex-start; // 顶部
    align-items: flex-start; // 左侧
    padding: clamp(5px, 1vh, 48px) clamp(16px, 1vw, 120px);
    box-sizing: border-box;
  }
}

.home_page {
  position: relative;
  width: 100%;
  height: 300vh;

  h1,
  h2 {
    font-size: 3rem;
    margin: 2rem 0;
    white-space: nowrap;
  }
}
</style>
