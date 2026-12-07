<template>
  <div class="home_page" id="home" ref="container">
    <h1>this is a home page</h1>
  </div>
</template>

<script setup lang="ts">
import { useThree } from '@/utils/3DUtils/useThree'
import * as THREE from 'three'
const container = ref<HTMLElement | null>(null)

const { onReady, onBeforeRender } = useThree(container, {
  cameraPosition: { x: 0, y: 0, z: 5 },
  controls: false,
})

onReady(({ scene }) => {
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshBasicMaterial({ color: 0xffff00 }),
  )
  scene.add(box)
})

onBeforeRender(() => {})
</script>

<style scoped lang="scss">
#home {
  position: fixed;
  height: 100%;
  width: 100%;
  left: 0;
  right: 0;
  display: flex;

  h1 {
    margin: auto;
  }
}
</style>
