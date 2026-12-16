<template>
  <section class="shader-quad">
    <div ref="container" class="shader-quad__canvas"></div>
    <p class="shader-quad__hint">全屏片元着色器 · 无交互</p>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import * as THREE from 'three'
import { useThree } from '@/utils/3DUtils/useThree'
import vert from './shader.vert.glsl'
import frag from './shader.frag.glsl'

/**
 * 全屏 quad 着色器实验场。
 *
 * 跟 /shader 的区别：那边是场景里放一个 2×2 的平面、走透视相机 + 轨道控制，
 * 所以平面只占屏幕中间一块；这里平面顶点直接写进裁剪空间（见 shader.vert.glsl），
 * 不管窗口多大都铺满整块画布，片元里拿 gl_FragCoord / uResolution 就是真正的全屏 0..1。
 */
const container = ref<HTMLElement | null>(null)

const resolution = new THREE.Vector2(1, 1)
let rendererRef: THREE.WebGLRenderer | null = null
const debugObj = {
  surfaceColor: '#257098',
  depthColor: '#6db6e3',
}

const material = new THREE.RawShaderMaterial({
  vertexShader: vert,
  fragmentShader: frag,
  // 全屏面片贴着屏幕，不需要深度
  depthTest: false,
  depthWrite: false,
  uniforms: {
    uColor: { value: new THREE.Color('#ffffff') },
    uTime: { value: 0 },
    uResolution: { value: resolution },
    uFrequency: { value: new THREE.Vector2(4.0, 1.5) },
    uElevation: { value: 0.1 },
    uDepthColor: { value: new THREE.Color(debugObj.depthColor) },
    uSurfaceColor: { value: new THREE.Color(debugObj.surfaceColor) },
    uColorOffset: { value: 0.08 },
    uColorMultiplier: { value: 5.0 },
  },
})

const { onReady, onBeforeRender } = useThree(container, {
  bgColor: 0x000000,
  // 全屏 quad 不依赖相机，轨道控制只会让画面纹丝不动，关掉
  controls: false,
  onResize: () => {
    // onResize 只给 { width, height }（CSS 像素），像素缓冲尺寸得问 renderer
    rendererRef?.getDrawingBufferSize(resolution)
  },
})

onReady(({ scene, renderer }) => {
  rendererRef = renderer
  renderer.getDrawingBufferSize(resolution)

  // 2×2 的 quad：position.xy 正好是 ±1 的 NDC。
  // 必须分段（默认 1×1 只有 4 个顶点，elevation 只在 4 个角算，插值出来是一整块斜坡）
  const geometry = new THREE.PlaneGeometry(2, 2, 128, 128)
  const mesh = new THREE.Mesh(geometry, material)
  // 顶点着色器不走相机矩阵，视锥体剔除会误判，直接关掉
  mesh.frustumCulled = false
  scene.add(mesh)
})

onBeforeRender(({ elapsed }) => {
  material.uniforms.uTime.value = elapsed
})
</script>

<style scoped lang="scss">
.shader-quad {
  position: relative;
  width: 100%;
  height: 100%;
  background: var(--bg);
}

.shader-quad__canvas {
  width: 100%;
  height: 100%;
}

.shader-quad__hint {
  position: absolute;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  margin: 0;
  padding: 6px 12px;
  border-radius: 999px;
  background: rgb(0 0 0 / 45%);
  color: rgb(255 255 255 / 80%);
  font-size: 13px;
  white-space: nowrap;
  pointer-events: none;
}
</style>
