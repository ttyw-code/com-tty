<template>
  <div ref="nullscene" class="null-scene" @dblclick="screenFullFn"></div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import * as THREE from 'three'
// ⚠️ 别从 three/examples/jsm/Addons.js 这个桶文件 import：
// 它 `export *` 了 objects/SkyMesh.js，后者从主包取 NodeMaterial，
// 而 r168 的 three.module.js 并没有导出它 → vite build 直接失败（dev 看不出问题）。
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader.js'
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js'
// import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import GUI from 'lil-gui'
import { createGridMaterial } from '@/utils/3DUtils/threeMaterials'

const nullscene = ref<HTMLElement | null>(null)
const scene = new THREE.Scene()
// const axesHelper = new THREE.AxesHelper(5)
// scene.add(axesHelper)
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

/**
 * texture
 */
const texttureLoader = new THREE.TextureLoader()
const duckTexture = texttureLoader.load('../../../public/duck/glTF/DuckCM.png')
const waterTexture = texttureLoader.load(
  `${import.meta.env.BASE_URL}cesium/Assets/Textures/waterNormalsSmall.jpg`,
)
async function addText() {
  try {
    const font = await new FontLoader().loadAsync(
      `${import.meta.env.BASE_URL}fonts/helvetiker_regular.typeface.json`,
    )

    const textGeometry = new TextGeometry('Hello CRRC', {
      font,
      size: 0.5,
      depth: 0.2, // r163 起 height 改名 depth，老名字只打一条 deprecation 警告
      curveSegments: 5,
      bevelEnabled: true, // 是 bevelEnabled，不是 bevelEnable
      bevelThickness: 0.04,
      bevelSize: 0.02,
      bevelOffset: 0,
      bevelSegments: 4, // 是 bevelSegments，不是 bevelSegements
    })
    // 默认锚点在左下角基线，居中后才好摆在原点
    textGeometry.center()

    const text = new THREE.Mesh(
      textGeometry,
      new THREE.MeshMatcapMaterial({
        matcap: waterTexture,
      }),
    )
    // 0.5 的原始尺寸在半径 15 的场景里几乎看不见。
    // 用整体缩放而不是去调 size/depth/bevel 一堆数：等比缩放不会把倒角拉变形
    text.scale.setScalar(4)
    scene.add(text)
  } catch (error) {
    console.error('Failed to load text font:', error)
  }
}

/**
 * mesh includes geometry and material
 */

const material = new THREE.MeshStandardMaterial({
  roughness: 0.4,
})

const g1 = new THREE.SphereGeometry(1, 32, 16)
camera.position.set(0, 5, 5)

const sphere = new THREE.Mesh(g1, material)
sphere.position.set(-3, 1, 0)

const g2 = new THREE.BoxGeometry(1, 1, 1)
const box = new THREE.Mesh(g2, material)
box.position.set(0, 1, 0)
const g3 = new THREE.TorusGeometry()
const torus = new THREE.Mesh(g3, material)
torus.position.set(3, 1, 0)

const g4 = new THREE.PlaneGeometry(20, 20)
const plane = new THREE.Mesh(g4, material)
plane.rotation.x = -Math.PI / 2
plane.position.y = -2
scene.add(sphere, box, torus, plane)

/**
 * light
 */
const ambientLight = new THREE.AmbientLight(0xffffff, 0.2)
scene.add(ambientLight)

const directionLight = new THREE.DirectionalLight(0x00fffc, 0.3)
scene.add(directionLight)

const sphereLight = new THREE.HemisphereLight(0xff0000, 0x0000ff, 0.3)
scene.add(sphereLight)

const pointLight = new THREE.PointLight(0xff0000, 5, 10, 2)
pointLight.position.set(1, -1, 1)
scene.add(pointLight)

const rectLight = new THREE.RectAreaLight(0x00fff0, 5, 1, 1)
scene.add(rectLight)

const spotLight = new THREE.SpotLight(0xff00ff, 4, 10, Math.PI * 0.1, 1, 1)
spotLight.position.set(0, 2, 3)
scene.add(spotLight)
/**
 * controller
 */
const controller = new OrbitControls(camera, renderer.domElement)
controller.update()
controller.enableDamping = true
controller.maxPolarAngle = Math.PI / 2

/**
 * animation
 */

const clock = new THREE.Clock()
let frame = 0
function tick() {
  const elapsedTime = clock.getElapsedTime()
  sphere.rotation.x = Math.sin(elapsedTime)
  sphere.rotation.y = Math.cos(elapsedTime)
  box.rotation.x = Math.sin(elapsedTime)
  box.rotation.y = Math.cos(elapsedTime)
  torus.rotation.x = Math.sin(elapsedTime)
  torus.rotation.y = Math.cos(elapsedTime)
  controller.update()
  renderer.render(scene, camera)

  frame = requestAnimationFrame(tick)
}

tick()

/**
 * screen
 */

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
/**
 * gui
 */

const gui = new GUI({
  title: 'control panel',
})
gui.add(material, 'metalness').min(0).max(1).step(0.01).name('metalness')
gui.add(material, 'roughness').min(0).max(1).step(0.01).name('roughness')
// gui.add(ambientLight, 'intensity').min(0).max(1).step(0.01).name('ambientLight intensity')
gui.close()
const debugFolder = gui.addFolder('folder')
debugFolder.close()

/**
 * lifecycle
 */
onMounted(() => {
  // 注册与移除必须是同一个函数引用，否则 removeEventListener 无效
  window.addEventListener('resize', resizeRenderer)
  if (nullscene.value) {
    nullscene.value?.appendChild(gui.domElement)
    resizeRenderer()
    nullscene.value.appendChild(renderer.domElement)
  }
  renderer.render(scene, camera)
  // void addText()
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', resizeRenderer)
  cancelAnimationFrame(frame)
  gui.destroy()
})
</script>

<style scoped>
.null-scene {
  position: relative;
  margin: auto;
  width: 100%;
  height: 100%;
}
</style>
