import { createApp } from 'vue'
import Vant from 'vant'
import 'vant/lib/index.css'
import '../style.css'
import App from './OfflineShell.vue'
import router from './router'
import { installOfflineMock } from './mock'

installOfflineMock()

const app = createApp(App)
app.use(Vant)
app.use(router)
app.mount('#app')

window.__onUnauthorized = () => router.replace('/patient/login')
