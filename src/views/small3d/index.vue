<template>
  <section class="small3d">
    <div ref="container" class="small3d__canvas"></div>
  </section>
</template>

<script setup lang="ts">
import { ref, watch, reactive, onBeforeUnmount } from 'vue'
import { useThree } from '@/utils/3DUtils/useThree'
import {
  csgBoxMaterial,
  csgSphereMaterial,
  highlightMaterial,
} from '@/utils/3DUtils/threeMaterials'
import { GUI } from 'lil-gui'
import * as THREE from 'three'
import { CSG } from 'three-csg-ts'
import vert from './shader.vert.glsl'
import frag from './shader.frag.glsl'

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

const gui = new GUI({ title: '操作' })
gui.add(params, 'boxSize').min(1).max(4).step(0.05).name('Box 尺寸')
gui.add(params, 'sphereRadius').min(0.5).max(3).step(0.05).name('Sphere 半径')
gui
  .add(params, 'operation')
  .options(['subtract', 'union', 'intersect'])
  .name('操作')

let sceneRef: THREE.Scene | null = null
const { onReady, onBeforeRender } = useThree(container, {
  bgColor: 0x20232a,
  showAxes: true,
  cameraPosition: { x: 0, y: 0, z: 5 },
})

const highlightCube = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  highlightMaterial,
)
highlightCube.position.set(0, 0, 0)

const lightColor = 0xffffff
const ambientLight = new THREE.AmbientLight(lightColor, 0.4)
const directionalLight = new THREE.DirectionalLight(lightColor, 1)
directionalLight.position.set(5, 15, 7)

let csgMesh: THREE.Mesh | null = null
const createCSGMesh = () => {
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(params.boxSize, params.boxSize, params.boxSize),
    csgBoxMaterial,
  )
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(params.sphereRadius, 24, 24),
    csgSphereMaterial,
  )
  sphere.position.set(params.offsetX, params.offsetY, params.offsetZ)

  let csgResult: THREE.Mesh
  if (params.operation === 'subtract') {
    csgResult = CSG.subtract(box, sphere)
  } else if (params.operation === 'union') {
    csgResult = CSG.union(box, sphere)
  } else {
    csgResult = CSG.intersect(box, sphere)
  }

  return csgResult
}

const rebuildCSG = () => {
  if (!sceneRef) return
  if (csgMesh) {
    sceneRef.remove(csgMesh)
    csgMesh.geometry.dispose()
    csgMesh = null
  }
  csgMesh = createCSGMesh()
  sceneRef.add(csgMesh)
}

const rotateMatrix = new THREE.Matrix4()
rotateMatrix.makeRotationX(0.01)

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

onBeforeUnmount(() => {
  if (rebuildRaf) cancelAnimationFrame(rebuildRaf)
  gui.destroy()
})

const mat = new THREE.RawShaderMaterial({
  vertexShader: vert,
  fragmentShader: frag,
  side: THREE.DoubleSide,
  // wireframe:true
  transparent: true,
  uniforms: {
    uColor: { value: new THREE.Color('purple') },
    uTime: { value: 0 },
    uFrequency: { value: new THREE.Vector2(10, 5) },
    uTexture: {
      value: new THREE.TextureLoader().load(
        `${import.meta.env.BASE_URL}textures/chelsea-crest-1024.png`,
      ),
    },
  },
})

gui
  .add(mat.uniforms.uFrequency.value, 'x')
  .min(0)
  .max(20)
  .step(0.01)
  .name('频率X')
gui
  .add(mat.uniforms.uFrequency.value, 'y')
  .min(0)
  .max(20)
  .step(0.01)
  .name('频率Y')

function buildPlane() {
  const myplane = new THREE.PlaneGeometry(2, 2, 32, 32)

  console.log()
  const count = myplane.attributes.position.count
  const randoms = new Float32Array(count)

  for (let i = 0; i < count; i++) {
    randoms[i] = Math.random()
  }
  myplane.setAttribute('aRandom', new THREE.BufferAttribute(randoms, 1))
  // const mat = new THREE.MeshBasicMaterial()

  const mesh = new THREE.Mesh(myplane, mat)
  mesh.position.set(-1, 2.5, 0)
  // mesh.rotation.x = -Math.PI * 0.25
  return mesh
}
const clock = new THREE.Clock()

function tick() {
  const elapsedTime = clock.getElapsedTime()
  mat.uniforms.uTime.value = elapsedTime

  requestAnimationFrame(tick)
}
tick()

onReady(({ scene }) => {
  sceneRef = scene

  scene.add(ambientLight)
  scene.add(directionalLight)
  scene.add(highlightCube)

  scene.add(buildPlane())
  rebuildCSG()
})

onBeforeRender(() => {
  // csgMesh?.applyMatrix4(rotateMatrix)
  // highlightCube.applyMatrix4(rotateMatrix)
})
</script>

<style scoped>
.small3d {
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
</style>
