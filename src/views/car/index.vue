<template>
  <section class="car-scene">
    <div ref="container" class="car-scene__canvas"></div>
    <p v-if="status === 'loading'" class="car-scene__tip">模型加载中…</p>
    <p
      v-else-if="status === 'error'"
      class="car-scene__tip is-error"
      role="alert"
    >
      加载失败，详见控制台
    </p>
    <p v-else class="car-scene__tip">拖拽旋转 · 滚轮缩放</p>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import * as THREE from 'three'
import { useThree } from '@/utils/3DUtils/useThree'
import { getCarMaterial } from '@/utils/3DUtils/threeMaterials'
import { loadObjModel } from '@/utils/3DUtils/loadModel'

/** 场景底色：只在环境贴图加载失败时可见 */
const BG_COLOR = 0x15171c

const container = ref<HTMLElement | null>(null)
const status = ref<'loading' | 'ready' | 'error'>('loading')

/**
 * 画一张"中心实、边缘透明"的径向渐变贴图。
 * 地面和接地阴影共用这一套：地面给车一个落脚点，阴影把车"按"在地上
 */
function createRadialFade(inner: string, outer: string, size = 256) {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size

  const ctx = canvas.getContext('2d')
  if (ctx) {
    const half = size / 2
    const gradient = ctx.createRadialGradient(half, half, 0, half, half, half)
    gradient.addColorStop(0, inner)
    gradient.addColorStop(1, outer)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, size, size)
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

const { onReady } = useThree(container, {
  bgColor: BG_COLOR,
  // 略高于车身、斜后方 45°，能同时看到侧面和车顶
  cameraPosition: { x: 3.0, y: 1.5, z: 4.1 },
})

onReady(async ({ scene, renderer, controls }) => {
  // 整段放进 try：HDR 或模型任何一步失败都切到错误提示，而不是留下白屏 + 未处理的 Promise rejection
  try {
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 0.95

    const textureLoader = new THREE.TextureLoader()
    const texture = await textureLoader.loadAsync(
      `${import.meta.env.BASE_URL}HdrOutdoor/HdrOutdoorFieldDayOvercast004_JPG_2K.jpg`,
    )
    texture.colorSpace = THREE.SRGBColorSpace
    texture.mapping = THREE.EquirectangularReflectionMapping

    // 背景用**原始 2K 等距柱状图**，不要用 PMREM 的结果：
    // PMREM 输出的是低分辨率 cubemap（给粗糙度模糊用的），拿来当壁纸一定糊
    scene.background = texture
    scene.backgroundIntensity = 1.0

    // 反射用 PMREM 预处理过的版本，roughness 才有正确的模糊梯度
    const pmrem = new THREE.PMREMGenerator(renderer)
    pmrem.compileEquirectangularShader()
    const envRT = pmrem.fromEquirectangular(texture)
    scene.environment = envRT.texture

    // 反射强度：车漆要"有环境色"，但 envMapIntensity 给到 3 会变成镀铬玩具
    scene.environmentIntensity = 1.2

    // ⚠️ 这里不能 dispose(texture)：它现在是背景，场景还在用
    pmrem.dispose()

    // ---- 光照：阴天 HDRI 本身很平，靠灯造出体积 ----
    // 环境贴图已经提供了基础照明，环境光再加就是重复，只会更平
    scene.add(new THREE.AmbientLight(0xffffff, 0.08))
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.6)
    keyLight.position.set(4, 8, 6)
    scene.add(keyLight)
    // 冷色轮廓光从背侧勾一下，把车从背景里"剥离"出来
    const rimLight = new THREE.DirectionalLight(0x9fb4c8, 0.6)
    rimLight.position.set(-6, 3, -6)
    scene.add(rimLight)

    // ---- 不再铺假地面 ----
    // 背景是真实户外照片（自带草地与地平线），再放一块自造地面只会在车周围
    // 形成一圈颜色不同的"补丁"。落地感改由车下的接触阴影来提供，见下方。

    // 视线略抬到车身中部，旋转时车不会偏离画面中心
    if (controls) {
      controls.target.set(0, 0.5, 0)
      controls.update()
    }

    const car = await loadObjModel(`${import.meta.env.BASE_URL}3dModel/r8.obj`)

    car.scale.setScalar(0.001)
    car.updateMatrixWorld(true)

    // 按包围盒归位：水平居中、底面正好落在网格上
    const box = new THREE.Box3().setFromObject(car)
    const center = box.getCenter(new THREE.Vector3())
    car.position.x -= center.x
    car.position.z -= center.z
    // 再往下沉一点：真实照片里轮胎会轻微陷入草地，贴地感强很多
    car.position.y -= box.min.y + 0.04

    // OBJ 保留了材质槽名（body color / chrome / tyre…），按名字分配材质
    car.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.material = getCarMaterial(child.name)
        // 1.1 是"能看出环境色"和"变成镀铬玩具"之间的平衡点；
        // 全局 scene.environmentIntensity 再乘一次，所以这里别给太高
        child.material.envMapIntensity = 0.95
      }
    })

    scene.add(car)

    // ---- 接地阴影：车辆"落在环境里"最关键的一笔 ----
    // 尺寸按包围盒算，换模型不用改：比车身略大一圈，边缘完全淡出
    const carSize = box.getSize(new THREE.Vector3())
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(carSize.x * 1.65, carSize.z * 1.35),
      new THREE.MeshBasicMaterial({
        map: createRadialFade('rgba(0,0,0,0.92)', 'rgba(0,0,0,0)'),
        transparent: true,
        depthWrite: false,
      }),
    )
    shadow.rotation.x = -Math.PI / 2
    // 略高于地面，避免和 ground 平面 z-fighting
    shadow.position.y = 0.004
    shadow.renderOrder = 1
    scene.add(shadow)

    status.value = 'ready'
  } catch (error) {
    status.value = 'error'
    console.error('load car scene failed:', error)
  }
})
</script>

<style scoped lang="scss">
.car-scene {
  width: 100%;
  height: 100%;
  position: relative;
}

.car-scene__canvas {
  width: 100%;
  height: 100%;
}

.car-scene__tip {
  position: absolute;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  padding: 6px 12px;
  border-radius: 999px;
  background: rgb(0 0 0 / 45%);
  color: rgb(255 255 255 / 80%);
  font-size: 13px;
  white-space: nowrap;
  pointer-events: none;

  &.is-error {
    color: #ffb4a8;
  }
}
</style>
