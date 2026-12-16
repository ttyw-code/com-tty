import App from './App.vue'
// 全局样式（包含主题变量）：
import '@/styles/index.scss'
import router from '@/router'
import store from './store'
import { applySavedTheme } from './utils/theme'

import 'virtual:svg-icons-register' //@use   <!-- <svg-icon name="window" width="100px" height="100px"></svg-icon> -->

// 在应用创建前，应用上次保存的主题（若有）；index.html 里还有一段内联脚本
// 在首帧前做同样的事，这里再调用一次是为了在没有内联脚本的场景（如测试）兜底
applySavedTheme()

import globalComponent from '@/components/index'

const app = createApp(App).use(router).use(store)

app.use(globalComponent)
app.mount('#app')

// 教学用的异步微任务示例：只在开发环境跑，不把实验代码带进生产入口
if (import.meta.env.DEV) {
  void (async () => {
    try {
      const { CallMain } = await import('@/common/node/call')
      await CallMain()
    } catch (error) {
      console.error('run promise demo failed:', error)
    }
  })()
}
