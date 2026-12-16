import type { RouteRecordRaw } from 'vue-router'

/**
 * 路由表 —— 全站唯一的页面清单
 *
 * 约定：
 * 1. component 一律懒加载，按页面自动分包，首屏不必下载 three
 * 2. name 必填，站内跳转只用命名路由，改 path 不用改调用处
 * 3. meta.title 用于标签页标题（见 index.ts 的 afterEach）和导航文案
 * 4. meta.nav 控制是否出现在顶部导航栏，顺序即声明顺序
 * 5. meta.hideNav 用于全屏沉浸式页面
 */
export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    redirect: { name: 'home' },
  },
  {
    path: '/home',
    name: 'home',
    component: () => import('@/views/home/index.vue'),
    meta: { title: 'Home', nav: true },
  },
  {
    path: '/periodic',
    name: 'periodic',
    component: () => import('@/views/periodic/index.vue'),
    meta: { title: 'Periodic', nav: true },
  },
  {
    // 历史路径，内容是 CSG 布尔运算场景；自定义着色器已拆到 /shader
    path: '/small3d',
    name: 'small3d',
    component: () => import('@/views/small3d/index.vue'),
    meta: { title: 'CSG', nav: true, hideNav: true },
  },
  {
    path: '/shader',
    name: 'shader',
    component: () => import('@/views/shader/index.vue'),
    meta: { title: 'Shader', nav: true, hideNav: true },
  },
  {
    path: '/shader-quad',
    name: 'shader-quad',
    component: () => import('@/views/shader-quad/index.vue'),
    meta: { title: 'Quad', nav: true, hideNav: true },
  },
  {
    path: '/car',
    name: 'car',
    component: () => import('@/views/car/index.vue'),
    meta: { title: 'R8', nav: true, hideNav: true },
  },
  {
    path: '/flotation',
    name: 'flotation',
    component: () => import('@/views/flotation/index.vue'),
    meta: { title: 'Flotation', nav: true, hideNav: true },
  },
  {
    path: '/null-scene',
    name: 'null-scene',
    component: () => import('@/views/null-scene/index.vue'),
    meta: { title: 'Null Scene', nav: true, hideNav: true },
  },
  {
    path: '/keyboard',
    name: 'keyboard',
    component: () => import('@/views/keyboard/index.vue'),
    meta: { title: 'Keyboard', nav: true, hideNav: true },
  },
  {
    path: '/earth',
    name: 'earth',
    component: () => import('@/views/earth/index.vue'),
    meta: { title: 'Earth', nav: true, hideNav: true },
  },
  {
    path: '/lab-room',
    // 历史链接是 /LabRoom（大写），留个别名免得旧书签 404
    alias: '/LabRoom',
    name: 'lab-room',
    component: () => import('@/views/lab-room/index.vue'),
    meta: { title: 'LabRoom', nav: true, hideNav: true },
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/views/not-found/index.vue'),
    meta: { title: '页面不存在' },
  },
]
