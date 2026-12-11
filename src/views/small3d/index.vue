<template>
  <section class="small3d">
    <div ref="container" class="small3d__canvas"></div>
    <p class="small3d__hint">
      拖拽旋转 · 滚轮缩放 · 球心 Y 调到 0 附近才看得出相交 / 挖洞
    </p>
  </section>
</template>

<script setup lang="ts">
import { ref, watch, reactive, onBeforeUnmount } from 'vue'
import * as THREE from 'three'
import { CSG } from 'three-csg-ts'
import { GUI } from 'lil-gui'
import { useThree } from '@/utils/3DUtils/useThree'
import {
  csgBoxMaterial,
  csgSphereMaterial,
  highlightMaterial,
} from '@/utils/3DUtils/threeMaterials'

/**
 * CSG 布尔运算场景。
 *
 * 立方体与球体做 subtract / union / intersect，结果网格直接替换场景里的旧网格。
 * 自定义着色器的实验已经拆到 `/shader`（`src/views/shader/`），这页只留 CSG。
 *
 * 路由仍是历史路径 `/small3d`，所以目录名没改；导航文案改成了 CSG。
 */

type CSGOperationType = 'subtract' | 'union' | 'intersect'

interface CSGParams {
  boxSize: number
  sphereRadius: number
  offsetX: number
  offsetY: number
  offsetZ: number
  operation: CSGOperationType
}

const container = ref<HTMLElement | null>(null)

const params = reactive<CSGParams>({
  boxSize: 2,
  sphereRadius: 1.3,
  offsetX: 0.5,
  offsetY: 3,
  offsetZ: 0.5,
  operation: 'subtract',
})

const gui = new GUI({ title: '布尔运算' })
gui.add(params, 'boxSize').min(1).max(4).step(0.05).name('Box 尺寸')
gui.add(params, 'sphereRadius').min(0.5).max(3).step(0.05).name('Sphere 半径')
// 球心偏移：默认在立方体上方，把 Y 拉回 0 附近才看得出相交/挖洞
gui.add(params, 'offsetX').min(-3).max(3).step(0.05).name('球心 X')
gui.add(params, 'offsetY').min(-3).max(3).step(0.05).name('球心 Y')
gui.add(params, 'offsetZ').min(-3).max(3).step(0.05).name('球心 Z')
gui
  .add(params, 'operation')
  .options(['subtract', 'union', 'intersect'])
  .name('运算')

const { onReady } = useThree(container, {
  bgColor: 0x20232a,
  showAxes: true,
  // 斜前上方：正对时立方体只剩一块纯色正方形，看不出体积
  cameraPosition: { x: 3.2, y: 2.4, z: 4.6 },
})

/** 参考立方体线框：标出参与运算的原始体积 */
const highlightCube = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  highlightMaterial,
)
highlightCube.position.set(0, 0, 0)

const ambientLight = new THREE.AmbientLight(0xffffff, 0.4)
const directionalLight = new THREE.DirectionalLight(0xffffff, 1)
directionalLight.position.set(5, 15, 7)

/**
 * 球体的"操作数预览"：布尔运算只输出结果，用来运算的球自己是不会出现在画面里的，
 * 不给个参考体的话，把球心 Y 拖到立方体外侧时看起来就像"什么都没发生"。
 * 单位球 + scale 跟随半径，改参数不用重建几何。
 */
const sphereGhost = new THREE.Mesh(
  new THREE.SphereGeometry(1, 20, 14),
  new THREE.MeshBasicMaterial({
    color: 0xffbb55,
    wireframe: true,
    transparent: true,
    opacity: 0.45,
  }),
)

let csgMesh: THREE.Mesh | null = null
let sceneRef: THREE.Scene | null = null

function createCSGMesh() {
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(params.boxSize, params.boxSize, params.boxSize),
    csgBoxMaterial,
  )
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(params.sphereRadius, 24, 24),
    csgSphereMaterial,
  )
  // CSG 用的是世界坐标，子物体位置必须先 updateMatrixWorld 才能被正确参与运算
  sphere.position.set(params.offsetX, params.offsetY, params.offsetZ)
  box.updateMatrixWorld(true)
  sphere.updateMatrixWorld(true)

  if (params.operation === 'union') return CSG.union(box, sphere)
  if (params.operation === 'intersect') return CSG.intersect(box, sphere)
  return CSG.subtract(box, sphere)
}

function rebuildCSG() {
  if (!sceneRef) return
  if (csgMesh) {
    sceneRef.remove(csgMesh)
    // 几何是每次运算新建的，必须自己释放；材质是共享的，不能跟着 dispose
    csgMesh.geometry.dispose()
    csgMesh = null
  }
  csgMesh = createCSGMesh()
  sceneRef.add(csgMesh)

  sphereGhost.scale.setScalar(params.sphereRadius)
  sphereGhost.position.set(params.offsetX, params.offsetY, params.offsetZ)
}

// 一帧内多次参数变化只重建一次 —— 拖动滑块时事件触发频率远高于屏幕刷新率
let rebuildRaf = 0
watch(
  () => params,
  () => {
    if (rebuildRaf) return
    rebuildRaf = requestAnimationFrame(() => {
      rebuildRaf = 0
      rebuildCSG()
    })
  },
  { deep: true },
)

onReady(({ scene }) => {
  sceneRef = scene

  scene.add(ambientLight)
  scene.add(directionalLight)
  scene.add(highlightCube)
  scene.add(sphereGhost)

  rebuildCSG()
})

onBeforeUnmount(() => {
  if (rebuildRaf) cancelAnimationFrame(rebuildRaf)
  gui.destroy()
})
</script>

<style scoped lang="scss">
.small3d {
  position: relative;
  width: 100%;
  height: 100%;
  padding: 1rem;
  background: var(--bg);
  border-radius: 0.75rem;
}

.small3d__canvas {
  width: 100%;
  height: 100%;
}

.small3d__hint {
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
