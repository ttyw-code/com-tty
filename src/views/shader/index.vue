<template>
  <section class="shader-scene">
    <div ref="container" class="shader-scene__canvas"></div>
    <!-- <p class="shader-scene__hint">拖拽旋转 · 滚轮缩放 · 右上角面板调频率</p> -->
  </section>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import * as THREE from 'three'
import { GUI } from 'lil-gui'
import { useThree } from '@/utils/3DUtils/useThree'
import vert from './shader.vert.glsl'
import frag from './shader.frag.glsl'

/**
 * 自定义着色器场景（从原 small3d 页面拆出来）。
 *
 * 内容就是一张 32×32 段的平面 + RawShaderMaterial：
 * 顶点着色器按世界坐标做正弦波起伏（uFrequency 控制疏密），
 * 片元着色器拿纹理乘上起伏做明暗，所以能看出波峰波谷。
 *
 * 注意 RawShaderMaterial 不会自动注入 any 内置 uniform/attribute，
 * 所以 glsl 里要自己声明 projectionMatrix / modelMatrix / position / uv。
 */
const container = ref<HTMLElement | null>(null)

/** 平面边长（米） */
const PLANE_SIZE = 2

const debugObj = {
  surfaceColor: '#257098',
  depthColor: '#6db6e3',
}

let rendererRef: THREE.WebGLRenderer

const resolution = new THREE.Vector2(window.innerWidth, window.innerHeight)
const material = new THREE.RawShaderMaterial({
  vertexShader: vert,
  fragmentShader: frag,
  side: THREE.DoubleSide,
  // wireframe: true,
  uniforms: {
    // 片元里暂时没用，留着方便试色
    uColor: { value: new THREE.Color('#fff') },
    uTime: { value: 0 },
    uResolution: {
      value: resolution,
    },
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
})

const gui = new GUI({ title: 'debugger' })
gui
  .add(material.uniforms.uFrequency.value, 'x')
  .min(0)
  .max(20)
  .step(0.01)
  .name('频率X')
gui
  .add(material.uniforms.uFrequency.value, 'y')
  .min(0)
  .max(20)
  .step(0.01)
  .name('频率Y')
gui
  .add(material.uniforms.uElevation, 'value')
  .min(0)
  .max(1)
  .step(0.001)
  .name('顶点位移幅度')
gui
  .addColor(debugObj, 'depthColor')
  .name('depthColor')
  .onChange(() => {
    material.uniforms.uDepthColor.value.set(debugObj.depthColor)
  })
gui
  .addColor(debugObj, 'surfaceColor')
  .name('surfaceColor')
  .onChange(() => {
    material.uniforms.uSurfaceColor.value.set(debugObj.surfaceColor)
  })
gui
  .add(material.uniforms.uColorOffset, 'value')
  .min(0)
  .max(1)
  .step(0.001)
  .name('颜色偏移')
gui
  .add(material.uniforms.uColorMultiplier, 'value')
  .min(1)
  .max(10)
  .step(0.1)
  .name('颜色倍率')

const { onReady, onBeforeRender } = useThree(container, {
  bgColor: 0x000000,
  cameraPosition: { x: 0, y: 0, z: 3 },
  fov: 55,
  onResize: () => {
    rendererRef.getDrawingBufferSize(resolution)
  },
})

onReady(({ scene, camera, controls, renderer }) => {
  rendererRef = renderer
  renderer.getDrawingBufferSize(resolution)
  const { width, height } = resolution
  console.log('resolution', width, height)
  const geometry = new THREE.PlaneGeometry(PLANE_SIZE, PLANE_SIZE, 128, 128)

  // 每个顶点塞一个随机数：片元里暂时没用，留作随机扰动实验的入口
  const count = geometry.attributes.position.count
  const randoms = new Float32Array(count)
  for (let i = 0; i < count; i++) randoms[i] = Math.random()
  geometry.setAttribute('aRandom', new THREE.BufferAttribute(randoms, 1))

  // 平面放在原点、正面朝相机：顶点位移在 z 方向，正对时明暗起伏最清楚
  const mesh = new THREE.Mesh(geometry, material)
  scene.add(mesh)

  camera.lookAt(0, 0, 0)
  if (controls) {
    controls.target.set(0, 0, 0)
    controls.minDistance = 1.5
    controls.maxDistance = 8
    controls.update()
  }
})

// 时间只在这里推进：useThree 的循环停止时（页面隐藏 / 卸载）自然停下，
// 比原来自己再起一条 requestAnimationFrame 更省心
onBeforeRender(({ elapsed }) => {
  material.uniforms.uTime.value = elapsed
})

onBeforeUnmount(() => {
  gui.destroy()
})
</script>

<style scoped lang="scss">
.shader-scene {
  position: relative;
  width: 100%;
  height: 100%;
  background: var(--bg);
}

.shader-scene__canvas {
  width: 100%;
  height: 100%;
}

.shader-scene__hint {
  position: absolute;
  bottom: 18px;
  left: 50%;
  margin: 0;
  padding: 6px 12px;
  border-radius: 999px;
  background: rgb(10 12 14 / 55%);
  color: var(--muted);
  font-size: 11px;
  letter-spacing: 0.04em;
  pointer-events: none;
  transform: translateX(-50%);
}
</style>
