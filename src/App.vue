<script setup lang="ts">
import Nav from '@/components/nav/index.vue'
import GlobalSearch from '@/components/GlobalSearch/index.vue'
import { useRoute } from 'vue-router'

const route = useRoute()

const isShowNav = computed(() => {
  return !route.meta.hideNav
})
</script>

<template>
  <a class="skip-link" href="#main-content">跳到主要内容</a>
  <RouterLink
    v-if="!isShowNav"
    class="home-back"
    :to="{ name: 'home' }"
    aria-label="返回主页"
  >
    <svg-icon name="return" width="20px" height="20px" />
  </RouterLink>
  <Nav v-if="isShowNav"></Nav>
  <main id="main-content" tabindex="-1" :class="{ 'has-nav': isShowNav }">
    <RouterView />
  </main>
  <GlobalSearch />
</template>

<style scoped lang="scss">
main {
  position: absolute;
  inset: 0;
  display: flex;
  overflow: auto;

  // 导航是 fixed 覆盖层，顶部态还是透明的：给内容让出导航高度，避免首屏被压住。
  // hideNav 的沉浸式页面不补，否则画面会少一截
  &.has-nav {
    padding-top: 64px;
  }

  // 跳过链接把焦点送到这里：容器本身不需要显示焦点框
  &:focus {
    outline: none;
  }
}

// 3D 页面的画布永远是深色的（不跟随主题），返回按钮固定用深底浅字的玻璃样式
.home-back {
  position: fixed;
  top: 20px;
  left: 20px;
  padding: 8px;
  z-index: 10;
  border-radius: 8px;
  border: 1px solid rgb(255 255 255 / 18%);
  background: rgb(20 20 20 / 55%);
  color: #e6e6e6;
  text-decoration: none;
  box-shadow: var(--shadow-sm);
  backdrop-filter: blur(6px);
  transition: 0.2s transform;
}

.home-back:hover {
  scale: 1.1;
}
</style>
