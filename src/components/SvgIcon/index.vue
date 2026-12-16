<template>
  <svg
    :style="{ width: width, height: height }"
    aria-hidden="true"
    focusable="false"
  >
    <use :href="prefix + name" :fill="color" />
  </svg>
</template>

<script setup lang="ts">
defineProps({
  //href属性值的前缀
  prefix: {
    type: String,
    default: '#icon-',
  },
  //svg矢量图的名字
  name: String,
  //svg图标的颜色
  color: {
    type: String,
    default: '',
  },
  //svg宽度
  width: {
    type: String,
    default: '16px',
  },
  //svg高度
  height: {
    type: String,
    default: '16px',
  },
})
</script>

<style scoped>
svg {
  display: block;
}
</style>
