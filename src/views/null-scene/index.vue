<template>
  <div ref="nullscene" class="null-scene" @dblclick="screenFullFn"></div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/Addons.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import GUI from 'lil-gui'
import { createGridMaterial } from '@/utils/3DUtils/threeMaterials'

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

/** 球半径：相机距离要按它算，否则很容易被"关"进球里面 */
const SPHERE_RADIUS = 15

/**
 * 细分段数：横向（经线方向）/ 纵向（纬线方向）。
 * 球是拿多边形逼近出来的，圆周被切成 widthSegments 段直线；
 * 球越大、离镜头越近，这些弦越明显 —— 轮廓上就成了折线而不是弧。
 * 32 × 16 适合拳头大的球，占满屏幕的球得给到 96 × 48
 */
const SEGMENTS_X = 96
const SEGMENTS_Y = 48

const geometry = new THREE.SphereGeometry(SPHERE_RADIUS, SEGMENTS_X, SEGMENTS_Y)
const texttureLoader = new THREE.TextureLoader()

const duckTextture = texttureLoader.load(
  '../../../public/duck/glTF/DuckCM.png',
  () => {
    console.log('loaded')
  },
  () => {
    console.log('progress')
  },
  () => {
    console.log('error')
  },
)
// ⚠️ 相机必须在球外面。球面法线朝外，站在球内部看到的是背面，
// 而材质默认 side = FrontSide（只画正面），背面被剔除 → 画面全空
// ⚠️ 还要抬起来一点：相机和地面同高（y=0）时，水平地面会被看成一条线
camera.position.set(0, SPHERE_RADIUS * 1.2, SPHERE_RADIUS * 2.6)
const material = new THREE.MeshStandardMaterial({
  map: duckTextture,
  roughness: 1,
  metalness: 0,
})
const cube = new THREE.Mesh(geometry, material)
scene.add(cube)

const GRID_SIZE = 200
const grid = new THREE.Mesh(
  new THREE.PlaneGeometry(GRID_SIZE, GRID_SIZE),
  // cell = 一格多少世界单位。默认 1 在这么大的场景里会密成一片灰
  createGridMaterial(GRID_SIZE, { cell: 5 }),
)
grid.rotation.x = -Math.PI / 2
// 把地面挪到球底部，球才是「放在地上」而不是「被地面切成两半」
grid.position.y = -SPHERE_RADIUS
scene.add(grid)

// 金属没有漫射，全靠反射。没有环境贴图时 metalness=1 就是纯黑，
// 调 roughness 也不会有变化 —— 先给它一个能反射的"房间"
const pmrem = new THREE.PMREMGenerator(renderer)
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
pmrem.dispose()

// 补一盏有方向的主光，让高光点明确可见，拖 roughness 时能看出高光从锐利变弥散
const light = new THREE.AmbientLight(0xffffff, 0.5)
camera.add(light)
const keyLight = new THREE.DirectionalLight(0xffffff, 2)
keyLight.position.set(5, 8, 6)
scene.add(keyLight)

const controller = new OrbitControls(camera, renderer.domElement)
controller.update()
controller.enableDamping = true
controller.maxPolarAngle = Math.PI / 2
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
gui.add(material, 'metalness').min(0).max(1).step(0.01).name('metalness')
gui.add(material, 'roughness').min(0).max(1).step(0.01).name('roughness')
gui.close()
const debugFolder = gui.addFolder('folder')
debugFolder.close()
const params = {
  color: '#00ff00',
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
