import { reactive } from 'vue'

export const pwa = reactive({
  canInstall: false,
  isStandalone: false,
  isIOS: false,
  offline: false,
  installed: false
})

let deferredPrompt = null

export function isStandaloneMode() {
  if (typeof window === 'undefined') return false
  const mm = typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches
  return !!(mm || window.navigator.standalone === true)
}

export function registerServiceWorker() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  // 仅安全上下文（HTTPS 或 localhost）注册，局域网 HTTP 下静默跳过
  if (!window.isSecureContext) return
  navigator.serviceWorker.register('/sw.js').catch(() => {})
}

export function initPwa() {
  if (typeof window === 'undefined') return
  pwa.isStandalone = isStandaloneMode()
  pwa.isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent || '')
  pwa.offline = navigator.onLine === false

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferredPrompt = e
    pwa.canInstall = true
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    pwa.canInstall = false
    pwa.installed = true
  })
  window.addEventListener('online', () => { pwa.offline = false })
  window.addEventListener('offline', () => { pwa.offline = true })
  if (typeof window.matchMedia === 'function') {
    try {
      window.matchMedia('(display-mode: standalone)').addEventListener('change', (e) => { pwa.isStandalone = e.matches })
    } catch (e) { /* 旧浏览器无 addEventListener */ }
  }
  registerServiceWorker()
}

export async function promptInstall() {
  if (!deferredPrompt) return null
  const evt = deferredPrompt
  deferredPrompt = null
  pwa.canInstall = false
  try {
    await evt.prompt()
    const choice = await evt.userChoice
    return choice?.outcome || null
  } catch (e) {
    return null
  }
}

/** 是否展示安装入口：可安装（Chrome/Android）或 iOS 未安装时展示手动引导 */
export function showInstallEntry() {
  if (pwa.isStandalone || pwa.installed) return false
  return pwa.canInstall || pwa.isIOS
}
