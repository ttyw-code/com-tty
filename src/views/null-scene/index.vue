<template>
  <div ref="nullscene" class="null-scene"></div>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import * as THREE from 'three'

const nullscene = ref<HTMLElement | null>(null)

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(
  75,
  window.innerWidth / window.innerHeight,
  0.1,
  1000,
)
const renderer = new THREE.WebGLRenderer()
camera.position.z = 10

const geometry = new THREE.PlaneGeometry(2, 2, 2)
const material = new THREE.MeshBasicMaterial({ color: 0x00ff00 })
const cube = new THREE.Mesh(geometry, material)
scene.add(cube)

const light = new THREE.AmbientLight(0xffffff, 0.5)
scene.add(light)

/**
 * 拖拽用到的四个对象。
 * 共同点：只在初始化时创建一次，事件里反复复用 —— 鼠标移动每秒几十次，
 * 每次 new 一个 Vector3/Raycaster 就是在给 GC 添活
 */
const raycaster = new THREE.Raycaster()
/** 鼠标的归一化设备坐标（NDC）：左上角 (-1, 1)，右下角 (1, -1) */
const pointer = new THREE.Vector2()
/** 拖拽所在的平面 */
const dragPlane = new THREE.Plane()
/** 射线与拖拽平面的交点 */
const planeHit = new THREE.Vector3()
/** 按下瞬间「物体中心」相对「命中点」的偏移，用来避免物体跳到鼠标下 */
const dragOffset = new THREE.Vector3()
/** 相机朝向，算平面法线时复用 */
const cameraDirection = new THREE.Vector3()

let dragging = false

/** 屏幕坐标 → NDC。必须用 canvas 的矩形，不能用 window，否则容器有偏移就会差一截 */
const updatePointer = (event: PointerEvent) => {
  const rect = renderer.domElement.getBoundingClientRect()
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
}

/** 按下：先判断有没有打中 cube，打中了才建立拖拽平面 */
const onPointerDown = (event: PointerEvent) => {
  updatePointer(event)

  // 射线 = 相机位置 + 穿过这个 NDC 点的方向
  raycaster.setFromCamera(pointer, camera)

  // 只和 cube 求交，场景里其他东西（地面/网格）不会抢走事件
  const hit = raycaster.intersectObject(cube)[0]
  if (!hit) return

  dragging = true

  // 关键一步：拖拽平面过物体中心、法线正对相机。
  // 用「正对相机的平面」而不是「地面 y=0」，鼠标怎么划物体就怎么跟手，
  // 不会出现竖直方向上被压扁、拖不动的感觉
  camera.getWorldDirection(cameraDirection)
  dragPlane.setFromNormalAndCoplanarPoint(
    cameraDirection.negate(),
    cube.position,
  )

  // 记住按下点与中心的差值：之后让「命中点 + 差值」跟随鼠标
  dragOffset.copy(cube.position).sub(hit.point)

  // 捕获指针：拖到 canvas 外面也继续收到 move/up，不会卡在拖拽状态
  renderer.domElement.setPointerCapture(event.pointerId)
  renderer.domElement.style.cursor = 'grabbing'
}

/** 移动：把射线打到拖拽平面上，得到新位置 */
const onPointerMove = (event: PointerEvent) => {
  if (!dragging) return

  updatePointer(event)
  raycaster.setFromCamera(pointer, camera)

  // 射线与平面平行时会返回 null，必须判断，否则 point 会是脏数据
  if (!raycaster.ray.intersectPlane(dragPlane, planeHit)) return

  cube.position.copy(planeHit).add(dragOffset)

  // 这个场景是「按需渲染」，没有 rAF 循环，所以改完位置要手动画一帧
  renderer.render(scene, camera)
}

const onPointerUp = (event: PointerEvent) => {
  if (!dragging) return
  dragging = false
  renderer.domElement.releasePointerCapture(event.pointerId)
  renderer.domElement.style.cursor = 'grab'
}

/** 鼠标移到 cube 上时给个抓手光标，算一次就够，很便宜 */
const onHoverCheck = (event: PointerEvent) => {
  if (dragging) return
  updatePointer(event)
  raycaster.setFromCamera(pointer, camera)
  const hovering = raycaster.intersectObject(cube).length > 0
  renderer.domElement.style.cursor = hovering ? 'grab' : 'default'
}

onMounted(() => {
  if (nullscene.value) {
    renderer.setSize(nullscene.value.clientWidth, nullscene.value.clientHeight)
    nullscene.value.appendChild(renderer.domElement)
  }

  const canvas = renderer.domElement
  canvas.style.cursor = 'grab'
  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointermove', onHoverCheck)
  canvas.addEventListener('pointerup', onPointerUp)
  canvas.addEventListener('pointercancel', onPointerUp)

  renderer.render(scene, camera)
})

onBeforeUnmount(() => {
  const canvas = renderer.domElement
  canvas.removeEventListener('pointerdown', onPointerDown)
  canvas.removeEventListener('pointermove', onPointerMove)
  canvas.removeEventListener('pointermove', onHoverCheck)
  canvas.removeEventListener('pointerup', onPointerUp)
  canvas.removeEventListener('pointercancel', onPointerUp)
})
</script>

<style scoped>
.null-scene {
  position: relative;
  margin: auto;
  width: 80%;
  height: 80%;
}
</style>
