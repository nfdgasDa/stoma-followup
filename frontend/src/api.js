import axios from 'axios'

export const api = axios.create({ baseURL: '', timeout: 20000 })

export function setScope() {}
export function currentScope() {
  return typeof location !== 'undefined' && location.pathname.startsWith('/patient') ? 'patient' : 'staff'
}

api.interceptors.request.use(cfg => {
  const t = localStorage.getItem('token_' + (cfg.scope || currentScope()))
  if (t) cfg.headers.Authorization = 'Bearer ' + t
  return cfg
})

api.interceptors.response.use(
  res => {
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

export function fmtDate(v) {
  if (!v) return '-'
  return String(v).replace('T', ' ').slice(0, 16)
}
export function fmtDay(v) {
  if (!v) return '-'
  return String(v).slice(0, 10)
}
