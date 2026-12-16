<template>
  <!-- 原生 <dialog> 自带焦点陷阱、惰性背景、Esc 关闭与焦点归还，不用手写遮罩 -->
  <dialog
    ref="dialogEl"
    class="global-search"
    aria-labelledby="global-search-title"
    @click="onBackdropClick"
    @close="onClose"
  >
    <h2 id="global-search-title" class="visually-hidden">搜索页面</h2>

    <div class="global-search__input">
      <svg
        class="global-search__icon"
        width="20"
        height="20"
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
      <label class="visually-hidden" for="global-search-input">搜索页面</label>
      <input
        id="global-search-input"
        ref="inputRef"
        v-model="query"
        type="search"
        placeholder="搜索页面…"
        autocomplete="off"
        spellcheck="false"
        role="combobox"
        aria-expanded="true"
        aria-controls="global-search-results"
        :aria-activedescendant="activeId"
        @keydown.down.prevent="move(1)"
        @keydown.up.prevent="move(-1)"
        @keydown.enter.prevent="go(active)"
      />
    </div>

    <ul
      id="global-search-results"
      class="global-search__results"
      role="listbox"
      aria-label="页面列表"
    >
      <li
        v-for="(item, index) in results"
        :id="`global-search-option-${index}`"
        :key="item.name"
        role="option"
        :aria-selected="index === active"
        :class="{ 'is-active': index === active }"
        @click="go(index)"
        @mousemove="active = index"
      >
        <span class="global-search__label">{{ item.label }}</span>
        <span class="global-search__path">{{ item.path }}</span>
      </li>
      <li v-if="results.length === 0" class="global-search__empty">
        没有匹配「{{ query }}」的页面
      </li>
    </ul>

    <div class="global-search__footer">
      <span>
        <kbd>↑</kbd>
        <kbd>↓</kbd>
        选择
      </span>
      <span>
        <kbd>↵</kbd>
        打开
      </span>
      <span>
        <kbd>Esc</kbd>
        关闭
      </span>
    </div>
  </dialog>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'

interface SearchItem {
  name: string
  label: string
  path: string
}

const router = useRouter()

const dialogEl = ref<HTMLDialogElement | null>(null)
const inputRef = ref<HTMLInputElement | null>(null)
const query = ref('')
const active = ref(0)

// 直接从路由表派生，加页面就自动能搜到
const pages = computed<SearchItem[]>(() =>
  router.options.routes
    .filter(
      (route) =>
        route.name &&
        route.meta?.title &&
        route.name !== 'not-found' &&
        route.path !== '/',
    )
    .map((route) => ({
      name: String(route.name),
      label: String(route.meta?.title ?? route.name),
      path: route.path,
    })),
)

const results = computed(() => {
  const keyword = query.value.trim().toLowerCase()
  if (!keyword) return pages.value
  return pages.value.filter((item) =>
    `${item.label} ${item.name} ${item.path}`.toLowerCase().includes(keyword),
  )
})

const activeId = computed(() =>
  results.value[active.value]
    ? `global-search-option-${active.value}`
    : undefined,
)

watch(results, () => {
  active.value = 0
})

function open() {
  const dialog = dialogEl.value
  if (!dialog || dialog.open) return
  query.value = ''
  active.value = 0
  dialog.showModal()
  nextTick(() => inputRef.value?.focus())
}

function close() {
  dialogEl.value?.close()
}

function onClose() {
  query.value = ''
  active.value = 0
}

function onBackdropClick(event: MouseEvent) {
  // 原生 dialog 的 ::backdrop 点击事件 target 就是 dialog 本身
  if (event.target === dialogEl.value) close()
}

function move(delta: number) {
  const total = results.value.length
  if (!total) return
  active.value = (active.value + delta + total) % total
}

async function go(index: number) {
  const item = results.value[index]
  if (!item) return
  close()
  try {
    await router.push({ name: item.name })
  } catch (error) {
    console.error('navigate from search failed:', error)
  }
}

function handleKeydown(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    if (dialogEl.value?.open) close()
    else open()
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
  // 导航栏的搜索按钮通过这个事件打开（避免跨组件拿引用）
  window.addEventListener('open-global-search', open)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('open-global-search', open)
})

defineExpose({
  open,
  close,
})
</script>

<style scoped lang="scss">
.global-search {
  width: min(600px, 90vw);
  margin: 14vh auto auto;
  padding: 0;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface);
  color: var(--text);
  box-shadow: var(--shadow);
  overflow: hidden;
}

/* 遮罩：原生 ::backdrop 撑满视口 */
.global-search::backdrop {
  background: var(--overlay);
  backdrop-filter: blur(4px);
}

.global-search__input {
  display: flex;
  align-items: center;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border);

  .global-search__icon {
    flex-shrink: 0;
    margin-right: 12px;
    color: var(--muted);
  }

  input {
    flex: 1;
    min-width: 0;
    background: transparent;
    border: none;
    color: var(--text);
    font-size: 18px;

    &::placeholder {
      color: var(--faint);
    }
  }
}

.global-search__results {
  max-height: 46vh;
  overflow: auto;
  padding: 8px;
  margin: 0;

  li {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 12px;
    padding: 9px 12px;
    border-radius: 8px;
    cursor: pointer;

    &.is-active {
      background: var(--surface-3);
    }
  }
}

.global-search__label {
  font-size: 14px;
  color: var(--text);
}

.global-search__path {
  font-family: monospace;
  font-size: 12px;
  color: var(--muted);
}

.global-search__empty {
  justify-content: center;
  color: var(--faint);
  font-size: 14px;
  cursor: default;
}

.global-search__footer {
  display: flex;
  justify-content: flex-end;
  gap: 16px;
  padding: 10px 20px;
  border-top: 1px solid var(--border);
  background: var(--surface-2);
  color: var(--faint);
  font-size: 12px;

  kbd {
    display: inline-block;
    padding: 2px 6px;
    margin-right: 4px;
    border-radius: 4px;
    border-bottom: 1px solid var(--border);
    background: var(--surface-3);
    color: var(--text-2);
    font-family: monospace;
  }
}
</style>
