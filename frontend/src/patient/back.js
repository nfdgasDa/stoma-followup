import { useRouter } from 'vue-router'

// 返回上一页；若没有历史记录（直接打开/刷新详情页），则回到首页
export function useGoBack(fallback = '/patient') {
  const router = useRouter()
  return () => {
    const state = window.history.state
    if (state && state.back) router.back()
    else router.replace(fallback)
  }
}
