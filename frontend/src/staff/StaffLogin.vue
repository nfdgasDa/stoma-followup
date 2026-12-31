<template>
  <div class="lg-stage">
    <!-- 背景油画 -->
    <div class="lg-scene" aria-hidden="true">
      <img class="lg-hero" :src="hero" alt="" />
      <div class="lg-veil"></div>
      <div class="lg-vignette"></div>
      <div class="lg-ember lg-ember1"></div>
      <div class="lg-ember lg-ember2"></div>
      <div class="lg-grain"></div>
    </div>

    <!-- 品牌 -->
    <header class="lg-brand">
      <svg class="lg-mark" width="46" height="46" viewBox="0 0 46 46" fill="none">
        <defs>
          <linearGradient id="lgMg" x1="4" y1="4" x2="42" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0" stop-color="#F9E6C4" /><stop offset=".5" stop-color="#D9A45F" /><stop offset="1" stop-color="#96662C" />
          </linearGradient>
        </defs>
        <rect x="1" y="1" width="44" height="44" rx="13" fill="rgba(228,185,126,.08)" stroke="url(#lgMg)" stroke-opacity=".7" />
        <circle cx="23" cy="23" r="11" fill="none" stroke="url(#lgMg)" stroke-width="1.5" stroke-dasharray="44 9" stroke-linecap="round" transform="rotate(-42 23 23)" />
        <path d="M23 17.2v11.6M17.2 23h11.6" stroke="#F4D8AC" stroke-width="2.1" stroke-linecap="round" />
      </svg>
      <div>
        <div class="lg-brand-name">造口术后随访管理系统</div>
        <div class="lg-brand-sub">STOMA CARE · FOLLOW-UP SYSTEM</div>
      </div>
    </header>

    <!-- 左下文案 -->
    <section class="lg-hero-copy">
      <div class="lg-hero-line"></div>
      <p class="lg-quote">以专业守护每一次愈合<br />让随访更有温度</p>
      <p class="lg-quote-sub">医护 / 科室负责人工作台</p>
      <div class="lg-tags"><span>随访计划</span><span>居家指导</span><span>延续护理</span></div>
    </section>

    <!-- 登录面板 -->
    <main class="lg-panel">
      <div class="lg-panel-inner">
        <section class="lg-card">
          <div class="lg-eyebrow"><i></i>医护 / 科室负责人端</div>
          <h1 class="lg-title">欢迎回来</h1>
          <p class="lg-sub">登录后继续今天的随访工作</p>

          <form novalidate @submit.prevent="submit">
            <label class="lg-field">
              <span class="lg-label">账号</span>
              <div class="lg-control">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
                  <circle cx="12" cy="8.2" r="3.6" /><path d="M4.8 19.4c.9-3.6 3.8-5.6 7.2-5.6s6.3 2 7.2 5.6" />
                </svg>
                <input v-model="form.username" class="lg-input" placeholder="如 admin / doctor1" autocomplete="username" />
              </div>
            </label>

            <label class="lg-field">
              <span class="lg-label">密码</span>
              <div class="lg-control">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
                  <rect x="5" y="10.5" width="14" height="9.5" rx="2.6" /><path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5" /><circle cx="12" cy="15.2" r="1.25" fill="currentColor" stroke="none" />
                </svg>
                <input v-model="form.password" class="lg-input" :type="showPwd ? 'text' : 'password'" placeholder="初始密码 123456" autocomplete="current-password" @keyup.enter="submit" />
                <button type="button" class="lg-eye" :class="{ open: showPwd }" aria-label="显示或隐藏密码" @click="showPwd = !showPwd">
                  <svg class="on" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
                    <path d="M2.6 12S6 5.9 12 5.9 21.4 12 21.4 12 18 18.1 12 18.1 2.6 12 2.6 12Z" /><circle cx="12" cy="12" r="2.7" />
                  </svg>
                  <svg class="off" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">
                    <path d="M4 4l16 16" /><path d="M9.9 6.3A9.8 9.8 0 0 1 12 6c6 0 9.4 6 9.4 6a16 16 0 0 1-3.2 3.8M6 8A15.8 15.8 0 0 0 2.6 12s3.4 6 9.4 6c1.2 0 2.3-.2 3.3-.6" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
                  </svg>
                </button>
              </div>
            </label>

            <div class="lg-field">
              <span class="lg-label">验证码</span>
              <div class="lg-captcha-row">
                <div class="lg-control">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">
                    <path d="M12 3.2 5 6v5.4c0 4.3 2.9 7.7 7 9.4 4.1-1.7 7-5.1 7-9.4V6l-7-2.8Z" /><path d="m9.2 12.1 2.1 2.1 3.6-4" />
                  </svg>
                  <input v-model="form.captchaCode" class="lg-input" maxlength="3" placeholder="请计算图片中的算式" inputmode="numeric" @keyup.enter="submit" />
                </div>
                <button type="button" class="lg-captcha" title="点击刷新验证码" @click="loadCaptcha">
                  <img v-if="captcha.image" :src="captcha.image" :data-question="captcha.question" class="lg-captcha-img" alt="图形验证码" />
                  <span v-else class="lg-captcha-text">点击刷新</span>
                </button>
              </div>
            </div>

            <div class="lg-row">
              <label class="lg-check">
                <input v-model="remember" type="checkbox" />
                <span class="lg-box">
                  <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="#2A1C09" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M2.2 6.3 4.9 9l4.9-5.6" /></svg>
                </span>
                记住账号
              </label>
              <a class="lg-link" href="javascript:void(0)" @click="forgot">忘记密码？</a>
            </div>

            <button type="submit" class="lg-submit" :class="{ loading }"><span>{{ loading ? '登录中' : '登录' }}</span></button>
          </form>

          <div class="lg-divider"><span>演示账号 · 点击填充</span></div>
          <div class="lg-demo-row">
            <button type="button" class="lg-demo" @click="fillDemo('admin')">
              <b>admin</b><span>123456</span><em>科室负责人</em>
            </button>
            <button type="button" class="lg-demo" @click="fillDemo('doctor1')">
              <b>doctor1</b><span>123456</span><em>医护</em>
            </button>
          </div>

          <div class="lg-card-foot">
            <a class="lg-patient-link" href="javascript:void(0)" @click="$router.push('/patient/login')">我是患者，前往患者端 <span>→</span></a>
          </div>

          <div v-if="isNative" class="lg-server">
            <a class="lg-server-toggle" href="javascript:void(0)" @click="showServer = !showServer">服务器设置（{{ server }}）</a>
            <div v-if="showServer" class="lg-server-row">
              <input v-model="serverInput" class="lg-server-input" placeholder="http://192.168.x.x:8080" />
              <button type="button" class="lg-server-save" @click="saveServer">保存</button>
            </div>
          </div>
        </section>
        <div class="lg-legal">登录即表示您已阅读并同意 <a href="javascript:void(0)" @click="legal">《使用协议》</a> 与 <a href="javascript:void(0)" @click="legal">《隐私政策》</a></div>
      </div>
    </main>

    <div class="lg-foot">© 2026 造口术后随访管理系统 · 企业实训项目</div>

    <div class="lg-toast" :class="{ show: toast.show }">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" /><path d="m8 12.4 2.7 2.7L16 9.5" /></svg>
      <span>{{ toast.text }}</span>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { get, post, setScope, isNativeApp, getServerBase, setServerBase } from '../api'
import hero from '../assets/login-hero.jpg'

const REMEMBER_KEY = 'staff_remember_username'
const route = useRoute()
const router = useRouter()

const saved = (() => { try { return localStorage.getItem(REMEMBER_KEY) || '' } catch (e) { return '' } })()
const form = reactive({ username: saved || 'admin', password: '123456', captchaCode: '' })
const remember = ref(true)
const showPwd = ref(false)
const captcha = reactive({ captchaId: '', question: '', image: '' })
const loading = ref(false)

// 提示条（沿用设计稿的油画风 toast）
const toast = reactive({ show: false, text: '' })
let toastTimer = null
function showToast(msg) {
  toast.text = msg
  toast.show = true
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toast.show = false }, 2600)
}
onBeforeUnmount(() => clearTimeout(toastTimer))

async function loadCaptcha() {
  form.captchaCode = ''
  try {
    const d = await get('/api/auth/captcha', null, 'staff')
    captcha.captchaId = d.captchaId; captcha.question = d.question; captcha.image = d.image
  } catch (e) { captcha.image = '' }
}

const isNative = isNativeApp()
const server = ref(getServerBase())
const serverInput = ref(server.value)
const showServer = ref(false)
function saveServer() {
  server.value = setServerBase(serverInput.value)
  serverInput.value = server.value
  showServer.value = false
  showToast('服务器地址已保存')
  setTimeout(() => location.reload(), 300)
}

function fillDemo(username) {
  form.username = username
  form.password = '123456'
  form.captchaCode = ''
}

function forgot() { showToast('请联系科室管理员重置密码') }
function legal() { showToast('演示项目，仅用于教学演示与验收') }

setScope('staff')
loadCaptcha()

async function submit() {
  if (!form.username) return showToast('请输入账号')
  if (!form.password) return showToast('请输入密码')
  if (!form.captchaCode) return showToast('请输入图形验证码')
  loading.value = true
  try {
    const data = await post('/api/auth/login', {
      username: form.username.trim(), password: form.password,
      captchaId: captcha.captchaId, captchaCode: form.captchaCode
    }, 'staff')
    localStorage.setItem('token_staff', data.token)
    localStorage.setItem('user_staff', JSON.stringify(data.user))
    try {
      if (remember.value) localStorage.setItem(REMEMBER_KEY, form.username.trim())
      else localStorage.removeItem(REMEMBER_KEY)
    } catch (e) { /* ignore */ }
    if (data.user.role === 'PATIENT') { showToast('患者账号请从患者端登录'); return }
    showToast('登录成功，正在进入工作台…')
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : ''
    router.replace(redirect.startsWith('/staff') ? redirect : '/staff')
  } catch (e) {
    showToast(e.message || '登录失败')
    loadCaptcha()
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.lg-stage {
  --gold: #E4B97E; --gold-light: #F6DDB4; --gold-deep: #C08A46;
  --ink: #F5EDE0; --muted: #B3A797; --faint: #8B8174;
  --line: rgba(230, 195, 145, .16);
  --serif: 'Noto Serif SC', 'Source Han Serif SC', 'Songti SC', 'STSong', serif;
  --sans: 'Noto Sans SC', 'Microsoft YaHei', 'PingFang SC', 'Segoe UI', system-ui, sans-serif;
  position: fixed; inset: 0; z-index: 1; overflow-x: hidden; overflow-y: auto;
  background: #08080A; color: var(--ink); font-family: var(--sans);
  -webkit-font-smoothing: antialiased; min-height: 100%;
}
.lg-stage * { box-sizing: border-box; }
.lg-stage :deep(svg) { flex: none; }

/* ================= 油画场景 ================= */
.lg-scene { position: absolute; inset: 0; z-index: 0; pointer-events: none; overflow: hidden; background: #0B0B0D; }
.lg-hero {
  position: absolute; left: -9%; top: -6%; width: 118%; height: 116%; object-fit: cover; object-position: 50% 18%;
  filter: saturate(.94) contrast(1.05) brightness(.98); user-select: none;
}
.lg-veil {
  position: absolute; inset: 0;
  background:
    linear-gradient(90deg, rgba(7, 8, 10, .62) 0%, rgba(7, 8, 10, .26) 20%, rgba(7, 8, 10, .04) 40%, rgba(7, 8, 10, 0) 52%),
    linear-gradient(270deg, rgba(7, 7, 9, .975) 0%, rgba(8, 8, 10, .94) 15%, rgba(8, 8, 10, .80) 32%, rgba(8, 8, 10, .42) 55%, rgba(8, 8, 10, .06) 76%, rgba(8, 8, 10, 0) 90%),
    linear-gradient(180deg, rgba(6, 7, 9, .78) 0%, rgba(6, 7, 9, .18) 17%, rgba(6, 7, 9, 0) 36%, rgba(6, 7, 9, .14) 62%, rgba(6, 7, 9, .62) 86%, rgba(6, 7, 9, .92) 100%);
}
.lg-vignette { position: absolute; inset: 0; background: radial-gradient(ellipse 86% 82% at 45% 32%, transparent 38%, rgba(0, 0, 0, .52) 100%); }
.lg-ember { position: absolute; border-radius: 50%; filter: blur(26px); mix-blend-mode: screen; }
.lg-ember1 { left: 33%; top: -22%; width: 520px; height: 480px; background: radial-gradient(circle, rgba(255, 224, 178, .16), rgba(255, 210, 150, .05) 46%, transparent 70%); }
.lg-ember2 { left: 12%; bottom: -26%; width: 620px; height: 420px; background: radial-gradient(circle, rgba(210, 150, 84, .10), transparent 70%); }
.lg-grain {
  position: absolute; inset: 0; opacity: .10; mix-blend-mode: overlay; background-size: 220px 220px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='220' height='220' filter='url(%23n)' opacity='.6'/%3E%3C/svg%3E");
}

/* ================= 品牌 ================= */
.lg-brand { position: absolute; z-index: 4; left: 58px; top: 46px; display: flex; align-items: center; gap: 14px; }
.lg-mark { filter: drop-shadow(0 6px 16px rgba(0, 0, 0, .55)); flex: none; }
.lg-brand-name { font-family: var(--serif); font-size: 19px; font-weight: 600; letter-spacing: 2.5px; color: #F4EADA; text-shadow: 0 2px 14px rgba(0, 0, 0, .55); }
.lg-brand-sub { margin-top: 6px; font-size: 9.5px; letter-spacing: 3.4px; color: rgba(228, 185, 126, .74); font-weight: 500; }

/* ================= 左下文案 ================= */
.lg-hero-copy { position: absolute; z-index: 3; left: 58px; bottom: 70px; max-width: 470px; }
.lg-hero-line { width: 46px; height: 2px; margin-bottom: 22px; background: linear-gradient(90deg, #F2D3A0, rgba(242, 211, 160, 0)); }
.lg-quote { margin: 0; font-family: var(--serif); font-size: 28px; line-height: 1.6; letter-spacing: 3px; font-weight: 500; color: #F5EBDB; text-shadow: 0 4px 26px rgba(0, 0, 0, .75); }
.lg-quote-sub { margin: 14px 0 0; font-size: 12px; letter-spacing: 3.2px; color: rgba(232, 200, 152, .84); }
.lg-tags { display: flex; gap: 10px; margin-top: 26px; }
.lg-tags span {
  font-size: 11.5px; letter-spacing: 1.6px; color: #C9BBA6; padding: 6px 14px; border-radius: 999px;
  border: 1px solid rgba(228, 200, 160, .20); background: rgba(18, 15, 12, .38);
  -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px);
}

/* ================= 登录面板 ================= */
.lg-panel { position: absolute; z-index: 4; top: 0; right: 92px; bottom: 0; display: flex; flex-direction: column; align-items: center; }
.lg-panel-inner { margin: auto 0; display: flex; flex-direction: column; align-items: center; padding: 20px 0; }
.lg-card {
  position: relative; width: 424px; padding: 38px 38px 30px; border-radius: 22px;
  background: linear-gradient(165deg, rgba(35, 30, 25, .80) 0%, rgba(21, 19, 17, .88) 52%, rgba(13, 12, 11, .92) 100%);
  border: 1px solid rgba(233, 198, 148, .18);
  box-shadow: 0 50px 90px -30px rgba(0, 0, 0, .88), 0 0 0 1px rgba(0, 0, 0, .42),
    inset 0 1px 0 rgba(255, 236, 208, .12), inset 0 -40px 60px -40px rgba(0, 0, 0, .6);
  -webkit-backdrop-filter: blur(22px) saturate(118%); backdrop-filter: blur(22px) saturate(118%);
}
.lg-card::before { content: ""; position: absolute; left: 36px; right: 36px; top: 0; height: 1px; background: linear-gradient(90deg, transparent, rgba(246, 221, 180, .8), transparent); }
.lg-eyebrow { display: flex; align-items: center; gap: 9px; font-size: 12px; letter-spacing: 2.4px; color: #E0B984; }
.lg-eyebrow i { width: 6px; height: 6px; border-radius: 50%; background: #E4B97E; box-shadow: 0 0 12px rgba(228, 185, 126, .95); }
.lg-title {
  margin: 16px 0 9px; font-family: var(--serif); font-size: 34px; font-weight: 600; letter-spacing: 4px; line-height: 1.25;
  background: linear-gradient(180deg, #FFF7EB 10%, #ECD5B1 100%);
  -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 3px 16px rgba(0, 0, 0, .5));
}
.lg-sub { margin: 0 0 26px; font-size: 13px; letter-spacing: .6px; color: var(--muted); }

.lg-field { display: block; margin-bottom: 16px; }
.lg-label { display: block; margin-bottom: 8px; font-size: 12px; letter-spacing: 1.6px; color: #C9BBA6; }
.lg-control {
  position: relative; display: flex; align-items: center; gap: 10px; height: 48px; padding: 0 14px; border-radius: 12px;
  background: rgba(255, 255, 255, .035); border: 1px solid rgba(233, 200, 155, .14);
  transition: border-color .25s, background .25s, box-shadow .25s;
}
.lg-control svg { color: #9C9080; transition: color .25s; }
.lg-control:focus-within { border-color: rgba(228, 185, 126, .62); background: rgba(255, 255, 255, .055); box-shadow: 0 0 0 3px rgba(228, 185, 126, .10), inset 0 1px 0 rgba(255, 255, 255, .05); }
.lg-control:focus-within svg { color: var(--gold); }
.lg-input {
  flex: 1; min-width: 0; height: 100%; border: 0 !important; outline: 0; background: transparent; box-shadow: none !important;
  font-family: inherit; font-size: 14px; letter-spacing: .5px; color: #F5EDE0; -webkit-appearance: none; appearance: none;
}
.lg-input::placeholder { color: #7E766B; letter-spacing: .3px; }
.lg-input:-webkit-autofill { -webkit-text-fill-color: #F5EDE0; transition: background-color 9999s ease-out; -webkit-box-shadow: 0 0 0 1000px rgba(21, 19, 17, 0) inset; }
.lg-eye { display: flex; padding: 4px; margin-left: 2px; border: 0; background: none; color: #8C8274; cursor: pointer; transition: color .2s; }
.lg-eye:hover { color: var(--gold-light); }
.lg-eye .off { display: none; }
.lg-eye.open .on { display: none; }
.lg-eye.open .off { display: block; }

.lg-captcha-row { display: flex; align-items: center; gap: 10px; }
.lg-captcha-row .lg-control { flex: 1; min-width: 0; }
.lg-captcha {
  flex: none; position: relative; width: 120px; height: 48px; padding: 0; border-radius: 12px; cursor: pointer; overflow: hidden;
  border: 1px solid rgba(233, 200, 155, .24); color: #F3DDBB; display: flex; align-items: center; justify-content: center;
  background: #1c1813; transition: border-color .2s;
}
.lg-captcha:hover { border-color: rgba(228, 185, 126, .55); }
.lg-captcha-img { width: 100%; height: 100%; object-fit: contain; display: block; border-radius: 11px; background: #1c1813; }
.lg-captcha-text { font-family: var(--serif); font-size: 13px; letter-spacing: 2px; color: #C9BBA6; }

.lg-row { display: flex; align-items: center; justify-content: space-between; margin: 4px 0 22px; font-size: 12.5px; }
.lg-check { display: flex; align-items: center; gap: 8px; color: #B9AC9B; cursor: pointer; user-select: none; letter-spacing: .4px; margin: 0; }
.lg-check input { position: absolute; opacity: 0; pointer-events: none; }
.lg-check .lg-box { display: grid; place-items: center; width: 16px; height: 16px; border-radius: 5px; border: 1px solid rgba(228, 185, 126, .46); background: rgba(255, 255, 255, .03); transition: .2s; }
.lg-check .lg-box svg { opacity: 0; transition: opacity .15s; }
.lg-check input:checked + .lg-box { background: linear-gradient(135deg, #F6DDB4, #C89049); border-color: transparent; box-shadow: 0 3px 10px -3px rgba(214, 165, 95, .8); }
.lg-check input:checked + .lg-box svg { opacity: 1; }
.lg-link { color: #D9B685; text-decoration: none; letter-spacing: .4px; transition: color .2s; cursor: pointer; }
.lg-link:hover { color: #F6DDB4; }

.lg-submit {
  position: relative; display: block; width: 100%; height: 50px; border: 0; border-radius: 12px; cursor: pointer; overflow: hidden;
  font-family: inherit; font-size: 15px; font-weight: 700; letter-spacing: 7px; text-indent: 7px; color: #231809;
  background: linear-gradient(135deg, #F6DDB4 0%, #E2B679 38%, #C48E49 78%, #B57F3B 100%);
  box-shadow: 0 16px 34px -14px rgba(214, 164, 98, .68), inset 0 1px 0 rgba(255, 255, 255, .58), inset 0 -1px 0 rgba(90, 55, 15, .35);
  transition: transform .2s, filter .2s, box-shadow .2s;
}
.lg-submit:hover { filter: brightness(1.06); transform: translateY(-1px); box-shadow: 0 20px 38px -14px rgba(214, 164, 98, .78), inset 0 1px 0 rgba(255, 255, 255, .6); }
.lg-submit:active { transform: translateY(0); filter: brightness(.97); }
.lg-submit::after {
  content: ""; position: absolute; top: 0; left: -60%; width: 42%; height: 100%;
  background: linear-gradient(100deg, transparent, rgba(255, 255, 255, .5), transparent);
  transform: skewX(-20deg); animation: lgSheen 5s ease-in-out infinite 1.2s;
}
@keyframes lgSheen { 0%, 62% { left: -60%; } 86%, 100% { left: 135%; } }
.lg-submit.loading { pointer-events: none; filter: saturate(.85) brightness(.92); }

.lg-divider { display: flex; align-items: center; gap: 12px; margin: 24px 0 14px; font-size: 11.5px; letter-spacing: 1.8px; color: #8B8172; white-space: nowrap; }
.lg-divider::before, .lg-divider::after { content: ""; flex: 1; height: 1px; }
.lg-divider::before { background: linear-gradient(90deg, transparent, rgba(228, 185, 126, .22)); }
.lg-divider::after { background: linear-gradient(270deg, transparent, rgba(228, 185, 126, .22)); }

.lg-demo-row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.lg-demo {
  position: relative; display: flex; flex-direction: column; align-items: flex-start; gap: 5px;
  padding: 11px 12px 10px; border-radius: 12px; cursor: pointer; text-align: left; font-family: inherit;
  border: 1px solid rgba(228, 185, 126, .15); background: rgba(255, 255, 255, .028);
  transition: border-color .2s, background .2s, transform .2s;
}
.lg-demo b { font-size: 13px; font-weight: 600; letter-spacing: .5px; color: #F2E7D6; }
.lg-demo span { font-family: ui-monospace, Consolas, monospace; font-size: 11px; letter-spacing: 1.2px; color: #A99C8A; }
.lg-demo em { position: absolute; top: 9px; right: 9px; font-style: normal; font-size: 10px; letter-spacing: .4px; color: #D2A563; padding: 1px 6px; border-radius: 6px; background: rgba(228, 185, 126, .10); border: 1px solid rgba(228, 185, 126, .18); }
.lg-demo:hover { border-color: rgba(228, 185, 126, .5); background: rgba(228, 185, 126, .075); transform: translateY(-1px); }

.lg-card-foot { display: flex; justify-content: center; margin-top: 18px; padding-top: 16px; border-top: 1px solid rgba(228, 185, 126, .10); }
.lg-patient-link { display: inline-flex; align-items: center; gap: 7px; font-size: 12.5px; letter-spacing: .9px; color: #D9B685; text-decoration: none; transition: color .2s; cursor: pointer; }
.lg-patient-link span { transition: transform .2s; }
.lg-patient-link:hover { color: #F6DDB4; }
.lg-patient-link:hover span { transform: translateX(4px); }

.lg-legal { margin-top: 16px; text-align: center; font-size: 11px; letter-spacing: .4px; color: #7A7165; }
.lg-legal a { color: #A3917A; text-decoration: none; border-bottom: 1px solid rgba(163, 145, 122, .32); }
.lg-legal a:hover { color: #D9B685; }

.lg-foot { position: absolute; z-index: 4; right: 92px; bottom: 28px; font-size: 11px; letter-spacing: 1.2px; color: #6F6659; }

/* App 内服务器设置 */
.lg-server { margin-top: 14px; text-align: center; }
.lg-server-toggle { font-size: 11.5px; letter-spacing: .5px; color: #8B8172; text-decoration: none; border-bottom: 1px dashed rgba(139, 129, 114, .45); cursor: pointer; }
.lg-server-toggle:hover { color: #D9B685; }
.lg-server-row { display: flex; gap: 8px; margin-top: 10px; }
.lg-server-input {
  flex: 1; min-width: 0; height: 34px; padding: 0 10px; border-radius: 8px; outline: none;
  border: 1px solid rgba(233, 200, 155, .2); background: rgba(255, 255, 255, .04); color: #F5EDE0; font-size: 12px;
}
.lg-server-save { height: 34px; padding: 0 12px; border: 0; border-radius: 8px; cursor: pointer; font-size: 12px; color: #231809; background: linear-gradient(135deg, #F6DDB4, #D2A05D); }

/* ================= 提示 ================= */
.lg-toast {
  position: fixed; z-index: 9; left: 50%; bottom: 44px; transform: translate(-50%, 16px);
  display: flex; align-items: center; gap: 9px; padding: 11px 20px; border-radius: 999px;
  font-size: 13px; letter-spacing: .8px; color: #F3E9D8; white-space: nowrap; max-width: 92vw;
  background: linear-gradient(150deg, rgba(40, 34, 27, .96), rgba(20, 18, 15, .97));
  border: 1px solid rgba(228, 185, 126, .32);
  box-shadow: 0 22px 44px -16px rgba(0, 0, 0, .85), inset 0 1px 0 rgba(255, 238, 212, .14);
  opacity: 0; pointer-events: none; transition: opacity .35s ease, transform .35s ease;
}
.lg-toast.show { opacity: 1; transform: translate(-50%, 0); }
.lg-toast svg { color: #E4B97E; }

/* ================= 响应式 ================= */
@media (max-width: 1180px) {
  .lg-panel { right: 44px; }
  .lg-foot { right: 44px; }
  .lg-brand, .lg-hero-copy { left: 40px; }
  .lg-hero-copy { max-width: 360px; }
  .lg-quote { font-size: 24px; }
}
@media (max-width: 920px) {
  .lg-hero-copy { display: none; }
  .lg-foot { display: none; }
  .lg-brand { left: 20px; top: calc(18px + env(safe-area-inset-top, 0px)); gap: 11px; }
  .lg-brand-name { font-size: 16px; letter-spacing: 1.6px; }
  .lg-brand-sub { font-size: 8px; letter-spacing: 2.2px; margin-top: 4px; }
  .lg-mark { width: 38px; height: 38px; }
  .lg-panel { inset: 0; right: 0; padding: 0 16px; }
  .lg-panel-inner {
    margin: auto; width: 100%; max-width: 440px;
    padding: calc(86px + env(safe-area-inset-top, 0px)) 0 calc(28px + env(safe-area-inset-bottom, 0px));
  }
  .lg-card { width: 100%; padding: 28px 22px 24px; border-radius: 18px; }
  .lg-title { font-size: 28px; letter-spacing: 3px; }
  .lg-sub { margin-bottom: 20px; }
  .lg-input, .lg-server-input { font-size: 16px; } /* 避免 iOS 聚焦放大 */
  .lg-control { height: 46px; }
  .lg-captcha { width: 108px; height: 46px; }
  .lg-veil {
    background:
      linear-gradient(180deg, rgba(6, 7, 9, .84) 0%, rgba(7, 8, 10, .58) 24%, rgba(7, 8, 10, .78) 58%, rgba(7, 7, 9, .94) 100%),
      linear-gradient(90deg, rgba(7, 8, 10, .45) 0%, rgba(7, 8, 10, .12) 60%, rgba(7, 8, 10, .2) 100%);
  }
  .lg-grain { opacity: .07; }
  .lg-toast { bottom: calc(24px + env(safe-area-inset-bottom, 0px)); white-space: normal; text-align: center; }
}
@media (max-height: 720px) and (min-width: 921px) {
  .lg-card { padding: 28px 32px 24px; }
  .lg-title { font-size: 28px; margin: 12px 0 6px; }
  .lg-sub { margin-bottom: 16px; }
  .lg-field { margin-bottom: 12px; }
  .lg-row { margin-bottom: 16px; }
  .lg-divider { margin: 16px 0 12px; }
  .lg-hero-copy { bottom: 36px; }
  .lg-foot { bottom: 16px; }
}
@media (prefers-reduced-motion: reduce) {
  .lg-submit::after { animation: none; }
}
</style>
