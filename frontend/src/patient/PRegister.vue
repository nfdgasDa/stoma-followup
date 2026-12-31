<template>
  <div class="rg-wrap">
    <div class="rg-card">
      <template v-if="loading">
        <van-loading class="rg-loading" vertical>正在读取医护人员信息…</van-loading>
      </template>

      <template v-else-if="invalid">
        <van-empty image="error" :description="invalid" />
        <div class="rg-pad">
          <van-button type="primary" block round color="#2f9e79" @click="router.replace('/patient/login')">前往登录</van-button>
        </div>
      </template>

      <template v-else-if="done">
        <div class="rg-done">
          <van-icon name="passed" size="56" color="#07c160" />
          <h2 class="rg-title">注册成功</h2>
          <p class="rg-tip">已完成建档，并与 {{ staff?.name }} 建立一对一绑定。</p>
          <div class="rg-account">
            <div><span>登录账号</span><b>{{ done.username }}</b></div>
            <div><span>初始密码</span><b>123456</b></div>
          </div>
          <van-button type="primary" block round color="#2f9e79" @click="router.replace('/patient/login')">前往登录</van-button>
        </div>
      </template>

      <template v-else-if="staff">
        <div class="rg-head">
          <div class="rg-badge">患者扫码注册</div>
          <h2 class="rg-title">填写患者与家属信息</h2>
          <div class="rg-staff">
            <van-icon name="user-o" />
            <span>{{ staff.name }} · {{ staff.title || '医护人员' }}</span>
            <span class="rg-dept">{{ staff.deptName }}<template v-if="staff.hospitalName"> · {{ staff.hospitalName }}</template></span>
          </div>
        </div>

        <div class="rg-section">患者基本信息</div>
        <van-field v-model="form.name" label="姓名" placeholder="请输入患者真实姓名" maxlength="20" required />
        <van-field label="性别" required>
          <template #input>
            <van-radio-group v-model="form.gender" direction="horizontal">
              <van-radio name="M">男</van-radio>
              <van-radio name="F">女</van-radio>
            </van-radio-group>
          </template>
        </van-field>
        <van-field v-model="form.age" label="年龄" type="digit" placeholder="请输入年龄" maxlength="3" />
        <van-field v-model="form.phone" label="手机号" type="tel" placeholder="用于登录患者端" maxlength="11" required />
        <van-field v-model="form.inpatientNo" label="住院号" placeholder="如 ZY2026001" maxlength="30" required />
        <van-field v-model="form.address" label="住址" placeholder="省市区及详细地址（选填）" maxlength="80" />

        <div class="rg-section">家属信息</div>
        <van-field v-model="form.familyName" label="家属姓名" placeholder="请输入家属姓名" maxlength="20" required />
        <van-field v-model="form.familyRelation" label="与患者关系" placeholder="如 配偶 / 子女 / 父母" maxlength="10" required />
        <van-field v-model="form.familyPhone" label="家属电话" type="tel" placeholder="用于紧急联系" maxlength="11" required />

        <div class="rg-pad">
          <van-button type="primary" block round color="#2f9e79" :loading="submitting" @click="submit">提交并完成绑定</van-button>
          <div class="rg-login" @click="router.replace('/patient/login')">已有账号？返回登录</div>
        </div>
        <p class="rg-note">提交即表示同意医院使用以上信息建立患者档案；绑定成功后，手机号即为患者端登录账号，初始密码 123456。</p>
      </template>
    </div>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { get, post } from '../api'
import { showToast } from 'vant'

const route = useRoute()
const router = useRouter()
const staffId = route.query.staffId
const qrToken = route.query.t ? String(route.query.t) : ''
const loading = ref(true)
const invalid = ref('')
const staff = ref(null)
const submitting = ref(false)
const done = ref(null)
const form = reactive({
  name: '', gender: 'M', age: '', phone: '', inpatientNo: '', address: '',
  familyName: '', familyRelation: '', familyPhone: ''
})

onMounted(async () => {
  if (!staffId) { loading.value = false; invalid.value = '二维码缺少医护人员编号，请重新扫码'; return }
  try {
    staff.value = await get(`/api/patient/register/staff/${encodeURIComponent(String(staffId))}`, { t: qrToken || undefined })
  } catch (e) {
    invalid.value = e.message || '二维码无效或医护人员账号不可用'
  } finally {
    loading.value = false
  }
})

async function submit() {
  if (!form.name.trim()) return showToast('请输入患者姓名')
  if (!form.gender) return showToast('请选择性别')
  if (form.age !== '' && (Number(form.age) < 0 || Number(form.age) > 130)) return showToast('请输入正确的年龄')
  if (!/^1[3-9]\d{9}$/.test(form.phone)) return showToast('请输入正确的手机号')
  if (!form.inpatientNo.trim()) return showToast('请输入住院号')
  if (!form.familyName.trim()) return showToast('请输入家属姓名')
  if (!form.familyRelation.trim()) return showToast('请输入与患者关系')
  if (!/^1[3-9]\d{9}$/.test(form.familyPhone)) return showToast('请输入正确的家属电话')
  submitting.value = true
  try {
    const d = await post('/api/patient/register', {
      staffId: String(staffId), t: qrToken, name: form.name.trim(), gender: form.gender,
      age: form.age === '' ? null : Number(form.age),
      phone: form.phone.trim(), inpatientNo: form.inpatientNo.trim(), address: form.address.trim(),
      familyName: form.familyName.trim(), familyRelation: form.familyRelation.trim(), familyPhone: form.familyPhone.trim()
    })
    done.value = d
  } catch (e) { showToast(e.message) } finally { submitting.value = false }
}
</script>

<style scoped>
.rg-wrap { min-height: 100%; background: linear-gradient(180deg, #2f9e79 0%, #5cc59b 26%, #f5f7fa 26%); padding: calc(26px + env(safe-area-inset-top)) 12px 30px; }
.rg-card { max-width: 460px; margin: 0 auto; background: #fff; border-radius: 14px; padding: 20px 0 16px; box-shadow: 0 8px 24px rgba(0,0,0,.08); }
.rg-loading { padding: 50px 0; }
.rg-head { padding: 0 18px 12px; }
.rg-badge { display: inline-block; font-size: 11px; color: #2f9e79; background: #eaf7f1; border-radius: 10px; padding: 2px 10px; margin-bottom: 8px; }
.rg-title { margin: 0 0 8px; font-size: 19px; color: #1f2d3d; }
.rg-staff { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 6px; font-size: 13px; color: #5a6a62; background: #f3faf6; border-radius: 8px; padding: 8px 10px; }
.rg-dept { width: 100%; font-size: 11px; color: #909399; padding-left: 20px; }
.rg-section { font-size: 12px; font-weight: 600; color: #2f9e79; padding: 12px 18px 4px; border-top: 1px solid #f2f3f5; }
.rg-pad { padding: 18px 16px 4px; }
.rg-login { text-align: center; font-size: 12px; color: #1989fa; padding-top: 12px; }
.rg-note { margin: 4px 20px 0; font-size: 11px; color: #909399; line-height: 1.6; }
.rg-done { padding: 20px 22px 8px; text-align: center; }
.rg-tip { font-size: 13px; color: #606a66; line-height: 1.7; margin: 8px 0 14px; }
.rg-account { background: #f3faf6; border-radius: 10px; padding: 10px 14px; margin-bottom: 18px; }
.rg-account > div { display: flex; justify-content: space-between; font-size: 13px; padding: 4px 0; }
.rg-account span { color: #7a8780; }
.rg-account b { color: #1f2d3d; letter-spacing: 1px; }
</style>
