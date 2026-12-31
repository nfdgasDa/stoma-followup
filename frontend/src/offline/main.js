import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import 'element-plus/dist/index.css'
import Vant from 'vant'
import 'vant/lib/index.css'
import '../style.css'
import App from './OfflineShell.vue'
import router from './router'
import { installOfflineMock } from './mock'

installOfflineMock()

const app = createApp(App)
app.use(ElementPlus, { locale: zhCn })
app.use(Vant)
app.use(router)
app.mount('#app')

window.__onUnauthorized = (sc) => router.replace(sc === 'patient' ? '/patient/login' : '/staff/login')
