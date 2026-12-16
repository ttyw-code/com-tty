<template>
  <div class="home_page">
    <div class="home_backgroud" ref="container"></div>
    <div class="home_page__content">
      <section v-for="i in 3" :key="i" class="sec">
        <h1>this is a home paragraph {{ i }}</h1>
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
let scroller: HTMLElement | null = null

const { onReady, onBeforeRender } = useThree(container, {
  cameraPosition: { x: 0, y: 0, z: 5 },
  controls: false,
})

onReady(({ scene, renderer }) => {
  // // public/ 下的文件挂在站点根路径，用 BASE_URL 拼；写 '../../../public/...' 是磁盘路径会 404
  // const gradient = new THREE.TextureLoader().load(
  //   `${import.meta.env.BASE_URL}textures/gradient1.jpg`,
  // )
  // // 颜色贴图必须标成 sRGB，否则会被当成线性数据，整体发灰发暗
  // gradient.colorSpace = THREE.SRGBColorSpace
  // // 纽结是曲面，掠射角处纹理压缩得厉害，不给各向异性过滤会糊成一片
  // gradient.anisotropy = renderer.capabilities.getMaxAnisotropy()
  // // 想让它重复平铺时才需要这两行（默认 ClampToEdge 会把边缘拉成条纹）
  // gradient.wrapS = THREE.RepeatWrapping
  // gradient.wrapT = THREE.RepeatWrapping

  const debugObj = {
    surfaceColor: '#186691',
    depthColor: '#9bd8ff',
  }

  const box = new THREE.Mesh(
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
  scene.add(box)
  const timer = new THREE.Clock()

  function tick() {
    const elapsedTime = timer.getElapsedTime()
    box.material.uniforms.uTime.value = elapsedTime

    box.rotation.x = elapsedTime * 0.1
    box.rotation.y = elapsedTime * 0.12
    requestAnimationFrame(tick)
  }
  tick()
})

onBeforeRender((elapsed) => {})

onMounted(() => {
  scroller = document.querySelector('main')

  scroller?.addEventListener('scroll', calcScrollerProgress, { passive: true })

  calcScrollerProgress()
})

onUnmounted(() => {
  scroller?.removeEventListener('scroll', calcScrollerProgress)
})

function calcScrollerProgress() {
  console.log('scrollTop:', scroller?.scrollTop)
}
</script>

<style scoped lang="scss">
.home_backgroud {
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
  pointer-events: none;

  h1 {
    font-size: 3rem;
    margin: 2rem 0;
    white-space: nowrap;
  }
}
</style>
