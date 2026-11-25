<template>
  <div ref="nullscene" class="null-scene" @dblclick="screenFullFn"></div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/Addons.js'
import GUI from 'lil-gui'

const nullscene = ref<HTMLElement | null>(null)
const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(
  75,
  window.innerWidth / window.innerHeight,
  0.1,
  1000,
)
const renderer = new THREE.WebGLRenderer({
  alpha: true,
  antialias: true,
})
camera.position.z = 10

const geometry = new THREE.BoxGeometry(2, 2, 2)
const material = new THREE.MeshBasicMaterial({
  color: 0x00ff00,
  wireframe: true,
})
const cube = new THREE.Mesh(geometry, material)
scene.add(cube)

const light = new THREE.AmbientLight(0xffffff, 0.5)
scene.add(light)

const controller = new OrbitControls(camera, renderer.domElement)
controller.update()
controller.enableDamping = true
function tick() {
  controller.update()
  renderer.render(scene, camera)

  requestAnimationFrame(tick)
}

tick()

async function screenFullFn() {
  try {
    if (document.fullscreenElement) {
      // 当前已在全屏（可能是别的元素），先退出
      await document.exitFullscreen()
    } else if (nullscene.value) {
      // 把 3D 容器本身送进全屏，而不是整个页面
      await nullscene.value.requestFullscreen()
    }
    // 容器尺寸变了，触发已有的 resize 逻辑重算画布和相机宽高比
    window.dispatchEvent(new Event('resize'))
  } catch (error) {
    console.error('Failed to toggle fullscreen:', error)
  }
}

/** 按容器实际尺寸重算 renderer 与相机宽高比 */
function resizeRenderer() {
  if (!nullscene.value) return
  const { clientWidth, clientHeight } = nullscene.value
  // 容器隐藏时宽高可能为 0，避免算出 NaN 的 aspect
  if (!clientWidth || !clientHeight) return

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(clientWidth, clientHeight)
  camera.aspect = clientWidth / clientHeight
  camera.updateProjectionMatrix()
}

const gui = new GUI({
  title: 'control panel',
})
gui.close()
const debugFolder = gui.addFolder('folder')
debugFolder.close()
const params = {
  color: '0x00ff00',
}

debugFolder.add(cube.position, 'y').min(-3).max(3).step(0.01)
debugFolder.addColor(params, 'color').onChange((value: typeof params.color) => {
  material.color.set(value)
})
debugFolder.add(cube.material, 'wireframe')

onMounted(() => {
  // 注册与移除必须是同一个函数引用，否则 removeEventListener 无效
  window.addEventListener('resize', resizeRenderer)
  if (nullscene.value) {
    nullscene.value?.appendChild(gui.domElement)
    resizeRenderer()
    nullscene.value.appendChild(renderer.domElement)
  }
  renderer.render(scene, camera)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', resizeRenderer)
  gui.destroy()
})
</script>

<style scoped>
.null-scene {
  position: relative;
  margin: auto;
  width: 80%;
  height: 80%;
  background: #001;
}
</style>
