// 主题工具：在运行时设置 data-theme 并保存到 localStorage
export type Theme = 'light' | 'dark'

const THEME_KEY = 'theme'

/** 读写都做容错：隐私模式 / 禁用存储时 localStorage 会直接抛异常 */
function readSavedTheme(): Theme | null {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    return saved === 'light' || saved === 'dark' ? saved : null
  } catch {
    return null
  }
}

function prefersLight(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: light)').matches
  )
}

type ThemeListener = (theme: Theme) => void
const listeners: Set<ThemeListener> = new Set()

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof document !== 'undefined'
}

// 没有保存过主题时回退的档位（也是 SSR / 无 matchMedia 环境的默认值）
const DEFAULT_THEME: Theme = 'dark'

/** 首次访问的初始主题：用户存过就用存过的，否则跟随系统偏好 */
export function getInitialTheme(): Theme {
  return readSavedTheme() ?? (prefersLight() ? 'light' : DEFAULT_THEME)
}

export function applySavedTheme(): void {
  if (!isBrowser()) return
  document.documentElement.setAttribute('data-theme', getInitialTheme())
}

export function setTheme(theme: Theme): void {
  if (!isBrowser()) return
  document.documentElement.setAttribute('data-theme', theme)
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    // ignore storage errors
  }
  // notify listeners
  listeners.forEach((fn) => {
    try {
      fn(theme)
    } catch {
      // swallow
    }
  })
}

export function toggleTheme(): Theme {
  if (!isBrowser()) return DEFAULT_THEME
  const next: Theme = getTheme() === 'dark' ? 'light' : 'dark'
  setTheme(next)
  return next
}

export function getTheme(): Theme {
  if (!isBrowser()) return DEFAULT_THEME
  const attr = document.documentElement.getAttribute('data-theme')
  if (attr === 'light' || attr === 'dark') return attr
  return getInitialTheme()
}

export default {
  applySavedTheme,
  setTheme,
  toggleTheme,
  getTheme,
  onThemeChange(fn: ThemeListener) {
    listeners.add(fn)
    return () => listeners.delete(fn)
  },
}
