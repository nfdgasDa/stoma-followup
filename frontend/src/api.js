import axios from 'axios'

// 打包为手机 App（Capacitor）时页面由本地 WebView 提供，接口需指向后端服务器地址；
// 网页 / PWA 模式保持同源相对路径。默认地址在构建时注入，可在登录页“服务器设置”中修改。
const DEFAULT_SERVER = (import.meta.env.VITE_DEFAULT_SERVER || 'http://10.159.44.74:8080').replace(/\/+$/, '')

export function isNativeApp() {
  return typeof window !== 'undefined' && !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform())
}

export function getServerBase() {
  const v = (typeof localStorage !== 'undefined' && localStorage.getItem('server_base')) || ''
  return (v || DEFAULT_SERVER).replace(/\/+$/, '')
}

export function setServerBase(v) {
  const s = String(v || '').trim().replace(/\/+$/, '')
  if (s) localStorage.setItem('server_base', s)
  else localStorage.removeItem('server_base')
  return getServerBase()
}

export function currentPath() {
  if (typeof location === 'undefined') return ''
  // App 内使用 hash 路由（/#/patient/login），网页使用 history 路由
  if (location.hash && location.hash.length > 1) return location.hash.replace(/^#/, '')
  return location.pathname
}

export const api = axios.create({ baseURL: '', timeout: 20000 })

export function setScope() {}
export function currentScope() {
  return currentPath().startsWith('/patient') ? 'patient' : 'staff'
}

api.interceptors.request.use(cfg => {
  if (isNativeApp() && !/^https?:\/\//i.test(cfg.url || '')) cfg.baseURL = getServerBase()
  const t = localStorage.getItem('token_' + (cfg.scope || currentScope()))
  if (t) cfg.headers.Authorization = 'Bearer ' + t
  return cfg
})

api.interceptors.response.use(
  res => {
    // 文件下载（CSV 等）直接返回 Blob，不做 { code, data } 解包
    if (res.config?.responseType === 'blob' || res.data instanceof Blob) return res.data
    const d = res.data
    if (d && typeof d === 'object' && 'code' in d && d.code !== 0) {
      return Promise.reject(new Error(d.message || '操作失败'))
    }
    return d ? d.data : d
  },
  err => {
    const msg = err?.response?.data?.message || err.message || '网络异常'
    if (err?.response?.status === 401 && !String(err.config?.url || '').includes('/auth/login')) {
      const sc = err.config?.scope || currentScope()
      localStorage.removeItem('token_' + sc)
      if (window.__onUnauthorized) window.__onUnauthorized(sc)
    }
    return Promise.reject(new Error(msg))
  }
)

export const get = (url, params, s) => api.get(url, { params, scope: s })
export const post = (url, data, s) => api.post(url, data || {}, { scope: s })
export const put = (url, data, s) => api.put(url, data || {}, { scope: s })
export const del = (url, _d, s) => api.delete(url, { scope: s })
export async function download(url, params, filename, s) {
  const blob = await api.get(url, { params, responseType: 'blob', scope: s })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = filename || 'export.csv'
  document.body.appendChild(link); link.click(); link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export function fmtDate(v) {
  if (!v) return '-'
  return String(v).replace('T', ' ').slice(0, 16)
}
export function fmtDay(v) {
  if (!v) return '-'
  return String(v).slice(0, 10)
}
