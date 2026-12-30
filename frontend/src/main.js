import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import 'element-plus/dist/index.css'
import Vant from 'vant'
import 'vant/lib/index.css'
import App from './App.vue'
import router from './router'
import { initPwa } from './pwa'
import { isNativeApp } from './api'
import './style.css'

const app = createApp(App)
app.use(ElementPlus, { locale: zhCn })
app.use(Vant)
app.use(router)
app.mount('#app')

window.__onUnauthorized = (sc) => {
  if (sc === 'patient') router.replace('/patient/login')
  else router.replace('/staff/login')
}

if (!isNativeApp()) initPwa()
