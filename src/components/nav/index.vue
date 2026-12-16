<template>
  <div>
    <header class="site-header" :class="{ 'is-scrolled': scrolled }">
      <nav ref="navEl" class="site-header__nav">
        <!-- 站点图标：public/favicon.svg，走 BASE_URL 适配 GitHub Pages 子路径 -->
        <RouterLink
          class="site-header__brand"
          :to="{ name: 'home' }"
          aria-label="首页"
        >
          <img :src="faviconUrl" alt="" width="24" height="24" />
        </RouterLink>

        <!-- 展开态：全部路由 -->
        <template v-if="!collapsed">
          <RouterLink
            v-for="item in navItems"
            :key="item.name"
            :to="{ name: item.name }"
          >
            {{ item.label }}
          </RouterLink>
        </template>

        <!-- 折叠态：左侧只保留 home -->
        <RouterLink v-else-if="homeItem" :to="{ name: homeItem.name }">
          {{ homeItem.label }}
        </RouterLink>

        <div ref="actionsEl" class="site-header__actions">
          <!-- 搜索入口：Ctrl+K 之外，给鼠标 / 触屏用户一个看得见的按钮 -->
          <button
            class="search-toggle"
            type="button"
            aria-label="搜索页面"
            title="搜索页面 (Ctrl+K)"
            @click="openSearch"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M21 21L15 15M17 10C17 13.866 13.866 17 10 17C6.13401 17 3 13.866 3 10C3 6.13401 6.13401 3 10 3C13.866 3 17 6.13401 17 10Z"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </button>

          <!-- 折叠时才出现的下拉入口 -->
          <button
            v-if="collapsed"
            ref="menuBtnEl"
            class="menu-toggle"
            type="button"
            :aria-expanded="menuOpen"
            aria-controls="site-nav-menu"
            aria-haspopup="true"
            :aria-label="menuOpen ? '关闭导航菜单' : '打开导航菜单'"
            @click="menuOpen = !menuOpen"
          >
            <svg-icon name="menu" width="16px" height="16px" />
          </button>

          <button
            class="theme-toggle"
            type="button"
            @click="onToggle"
            :aria-label="ariaLabel"
            title="切换主题"
          >
            <svg-icon :name="current" width="16px" height="16px" />
          </button>
          <button
            class="back"
            type="button"
            aria-label="返回主页"
            @click="backHome"
          >
            <svg-icon name="return" width="16px" height="16px" />
          </button>

          <!-- 下拉菜单：绝对定位，不参与上面的宽度测量 -->
          <div
            v-if="collapsed && menuOpen"
            id="site-nav-menu"
            class="nav-dropdown"
          >
            <RouterLink
              v-for="item in dropdownItems"
              :key="item.name"
              :to="{ name: item.name }"
              @click="menuOpen = false"
            >
              {{ item.label }}
            </RouterLink>
          </div>
        </div>

        <!-- 隐藏测量行：始终渲染全部链接，用来算"全展开需要多宽"。
             用 span 而不是 RouterLink：这里只量宽度，不应进入 Tab 顺序和读屏树 -->
        <div ref="measureRow" class="nav-measure" aria-hidden="true">
          <span v-for="item in navItems" :key="item.name">
            {{ item.label }}
          </span>
        </div>
      </nav>
    </header>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import theme, { toggleTheme, getTheme } from '@/utils/theme'
import { router } from '@/router'

// 导航项直接由路由表派生：加路由即加导航，不用两处维护
const navItems = computed(() =>
  router.options.routes
    .filter((route) => route.meta?.nav && route.name)
    .map((route) => ({
      name: route.name as string,
      label: route.meta?.title ?? String(route.name),
    })),
)
const homeItem = computed(
  () =>
    navItems.value.find((item) => item.name === 'home') ?? navItems.value[0],
)
const dropdownItems = computed(() =>
  navItems.value.filter((item) => item.name !== homeItem.value?.name),
)

const faviconUrl = `${import.meta.env.BASE_URL}favicon.svg`

const current = ref<'light' | 'dark'>(getTheme())
const ariaLabel = ref(
  current.value === 'dark' ? '切换至亮色主题' : '切换至暗色主题',
)

function onToggle() {
  const next = toggleTheme()
  current.value = next
  ariaLabel.value = next === 'dark' ? '切换至亮色主题' : '切换至暗色主题'
}
function backHome() {
  router.push({ name: 'home' })
}
function openSearch() {
  // GlobalSearch 挂在 App 上，导航只负责喊一声，免得跨组件拿引用
  window.dispatchEvent(new Event('open-global-search'))
}

// subscribe to theme changes in case other parts change it
let off: (() => void) | null = null
onMounted(() => {
  off = theme.onThemeChange((t) => {
    current.value = t
    ariaLabel.value = t === 'dark' ? '切换至亮色主题' : '切换至暗色主题'
  })
})
onBeforeUnmount(() => {
  if (off) off()
})

/**
 * 响应式折叠：隐藏测量行里始终渲染全部链接，量出"全展开需要多宽"，
 * 再和导航容器的可用宽度比较。放不下就只留 home，其余收进下拉。
 *
 * ⚠️ 计算时把 menu 按钮宽度固定计入：折叠后 actions 里会多出这个按钮，
 * 如果不抵消，测量会跟着折叠状态变化，来回抖动。
 */
const navEl = ref<HTMLElement | null>(null)
const actionsEl = ref<HTMLElement | null>(null)
const measureRow = ref<HTMLElement | null>(null)
const collapsed = ref(false)
const menuOpen = ref(false)
const menuBtnEl = ref<HTMLButtonElement | null>(null)

const BRAND_WIDTH = 30 // 22px 图标 + 8px 间距
const MENU_BUTTON_WIDTH = 40 // 32px 按钮 + 0.4rem 间距
const TOLERANCE = 8

const measure = () => {
  const nav = navEl.value
  const row = measureRow.value
  const actions = actionsEl.value
  if (!nav || !row || !actions) return

  const style = getComputedStyle(nav)
  const paddingX =
    parseFloat(style.paddingLeft || '0') + parseFloat(style.paddingRight || '0')
  const available = nav.clientWidth - paddingX

  // 把 actions 宽度归一到"没有 menu 按钮"的状态，两种折叠态下结果一致
  const actionsCore =
    actions.offsetWidth - (collapsed.value ? MENU_BUTTON_WIDTH : 0)
  const needed =
    BRAND_WIDTH + row.scrollWidth + actionsCore + MENU_BUTTON_WIDTH + TOLERANCE

  collapsed.value = needed > available
}

let measureObserver: ResizeObserver | null = null
onMounted(() => {
  measure()
  if (navEl.value) {
    measureObserver = new ResizeObserver(measure)
    measureObserver.observe(navEl.value)
  }
})
onBeforeUnmount(() => {
  measureObserver?.disconnect()
  measureObserver = null
})

// 点击导航外部关闭下拉
const onDocumentClick = (event: MouseEvent) => {
  if (!navEl.value) return
  if (navEl.value.contains(event.target as Node)) return
  menuOpen.value = false
}
// Esc 关闭下拉并把焦点还给菜单按钮（指南：菜单要能被平台惯用操作关掉）
const onDocumentKeydown = (event: KeyboardEvent) => {
  if (event.key !== 'Escape' || !menuOpen.value) return
  menuOpen.value = false
  menuBtnEl.value?.focus()
}
onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  document.addEventListener('keydown', onDocumentKeydown)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick)
  document.removeEventListener('keydown', onDocumentKeydown)
})

/**
 * 滚动状态：顶部时通栏贴边、无边框；向下滚动后收成浮动胶囊。
 * 注意滚动容器是 App.vue 里的 <main>（position: absolute; overflow: auto），
 * 不是 window —— 监听必须挂在 main 上，window.scrollY 永远是 0。
 */
const scrolled = ref(false)
let scroller: HTMLElement | null = null
let rafId = 0

const readScroll = () => {
  const top = scroller?.scrollTop ?? 0
  // 迟滞：进 8px、退 2px。单一阈值会在触控板微抖时反复切换状态
  scrolled.value = scrolled.value ? top > 2 : top > 8
}

const handleScroll = () => {
  if (rafId) return
  rafId = requestAnimationFrame(() => {
    rafId = 0
    readScroll()
  })
}

// 换页后内容高度变了，main 的 scrollTop 会被浏览器钳制，需要重新判定一次
const route = useRoute()
watch(
  () => route.fullPath,
  async () => {
    menuOpen.value = false
    await nextTick()
    readScroll()
  },
)

onMounted(() => {
  scroller = document.querySelector('main')
  scroller?.addEventListener('scroll', handleScroll, { passive: true })
  readScroll()
})

onBeforeUnmount(() => {
  scroller?.removeEventListener('scroll', handleScroll)
  if (rafId) cancelAnimationFrame(rafId)
})
</script>

<style scoped lang="scss">
.site-header {
  /* 两态的差异全部收在这组变量里：is-scrolled 只改变量，transition 只写一次 */
  --nav-padding: 0px;
  --nav-max-width: 1260px;
  --nav-height: 64px;
  --nav-radius: 0px;
  --nav-bg: transparent;
  --nav-border: transparent;
  --nav-blur: 0px;
  --nav-shadow: 0 0 #0000;
  --nav-ease: cubic-bezier(0.22, 1, 0.36, 1);

  position: fixed;
  inset: 0 0 auto;
  z-index: 9999;
  display: flex;
  justify-content: center;
  padding: var(--nav-padding);
  // 容器只负责定位，点击穿透给页面；真正的点击区域在 nav 上
  pointer-events: none;
  transition: padding 600ms var(--nav-ease);

  &.is-scrolled {
    --nav-padding: 14px 24px 0;
    --nav-max-width: 960px;
    --nav-height: 56px;
    --nav-radius: 999px;
    --nav-bg: color-mix(in srgb, var(--surface) 72%, transparent);
    --nav-border: var(--border);
    --nav-blur: 14px;
    --nav-shadow: 0 8px 24px -10px rgba(0, 0, 0, 0.35);
  }

  a {
    padding: 7px;
    text-decoration: none;
    white-space: nowrap;
    transition: color 160ms ease;

    &:hover {
      color: var(--accent);
    }
  }
}

.site-header__nav {
  pointer-events: auto;
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
  max-width: var(--nav-max-width);
  height: var(--nav-height);
  color: var(--muted);
  background: var(--nav-bg);
  border: 1px solid var(--nav-border);
  border-radius: var(--nav-radius);
  box-shadow: var(--nav-shadow);
  backdrop-filter: blur(var(--nav-blur));
  transition: 600ms var(--nav-ease);
  padding: 0 clamp(10px, 3vw, 20px);
}

.site-header__brand {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  img {
    display: block;
  }
}

// 隐藏测量行：必须和真实链接共用字体与 padding，才能量得准
.nav-measure {
  position: absolute;
  top: -9999px;
  left: -9999px;
  visibility: hidden;
  pointer-events: none;
  display: flex;
  width: max-content;
  white-space: nowrap;

  span {
    padding: 7px;
    white-space: nowrap;
  }
}

// 当前页高亮：RouterLink 会在精确匹配时输出 aria-current="page"
.site-header__nav > a[aria-current='page'] {
  color: var(--accent);
}

// 主题切换 + 返回 + 菜单：margin-left: auto 把整组推到导航栏最右侧
.site-header__actions {
  position: relative;
  margin-left: auto;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.theme-toggle,
.back,
.menu-toggle,
.search-toggle {
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  color: var(--muted);
  transition: 160ms all;

  &:hover {
    scale: 1.1;
    background-color: var(--surface-2);
  }
}

.nav-dropdown {
  position: absolute;
  top: calc(100% + 12px);
  right: 0;
  min-width: 150px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 12px;
  box-shadow: 0 12px 28px -12px rgba(0, 0, 0, 0.45);

  a {
    padding: 9px 12px;
    border-radius: 8px;
    color: var(--text);

    &:hover {
      color: var(--accent);
      background: var(--surface-2);
    }
  }
}

// 偏好减少动态效果时直接切状态，不做位移/圆角/模糊的过渡
@media (prefers-reduced-motion: reduce) {
  .site-header,
  .site-header__nav {
    transition: none;
  }
}
</style>
