<template>
  <div>
    <van-nav-bar title="我的随访计划" />
    <van-pull-refresh v-model="refreshing" @refresh="onRefresh" class="pr">
      <div class="tip">按出院日自动生成 D0（出院当天）、D7、D30、D90、D180 共 5 个随访时点。网络随访可由您在线自填量表。</div>
      <div v-for="item in items" :key="item.plan.id" class="plan-card" :class="item.plan.status" @click="$router.push('/patient/plan/' + item.plan.id)">
        <div class="left">
          <div class="tp">{{ item.plan.timepoint }}</div>
          <div class="mode">{{ modeLabel(item.plan.mode) }}</div>
        </div>
        <div class="mid">
          <div class="date">{{ item.plan.planDate }}</div>
          <div class="sub">
            <van-tag :type="tagType(item.plan.status)" size="medium">{{ statusLabel(item.plan.status) }}</van-tag>
            <span v-if="item.plan.makeup" class="muted">（补录）</span>
            <span v-if="item.record" class="muted"> · 得分 {{ item.record.totalScore }}/{{ item.record.maxScore }} · {{ item.record.level }}</span>
          </div>
        </div>
        <van-icon name="arrow" color="#c8c9cc" />
      </div>
      <van-empty v-if="loaded && items.length === 0" description="暂无随访计划，请等待医护生成" />
    </van-pull-refresh>
  </div>
</template>
<script setup>
import { onMounted, ref } from 'vue'
import { get } from '../api'
import { showToast } from 'vant'

const items = ref([])
const loaded = ref(false)
const refreshing = ref(false)
const modeLabel = m => ({ PHONE: '电话随访', ONLINE: '网络随访', CLINIC: '门诊随访' }[m] || m)
const statusLabel = s => ({ PENDING: '待随访', DONE: '已完成', OVERDUE: '已逾期', RISK: '失访风险' }[s] || s)
const tagType = s => ({ DONE: 'success', OVERDUE: 'warning', RISK: 'danger', PENDING: '' }[s] || 'default')

async function load() {
  items.value = await get('/api/patient/plans')
  loaded.value = true
}
async function onRefresh() {
  try {
    await load()
    showToast('刷新成功')
  } catch (e) {
    showToast(e.message || '刷新失败')
  } finally {
    refreshing.value = false
  }
}
onMounted(async () => {
  try { await load() } catch (e) {} finally { loaded.value = true }
})
</script>
<style scoped>
.pr { min-height: calc(100vh - 46px); }
.tip { font-size: 12px; color: #909399; padding: 10px 16px; line-height: 1.6; }
.plan-card { display: flex; align-items: center; gap: 12px; background: #fff; margin: 0 12px 10px; padding: 14px; border-radius: 12px; }
.plan-card .left { width: 54px; text-align: center; }
.plan-card .tp { font-size: 18px; font-weight: 700; color: #2f9e79; }
.plan-card .mode { font-size: 11px; color: #909399; margin-top: 2px; }
.plan-card .mid { flex: 1; }
.plan-card .date { font-size: 15px; font-weight: 500; }
.plan-card .sub { margin-top: 6px; font-size: 12px; }
.muted { color: #909399; }
.plan-card.RISK { border-left: 4px solid #ee0a24; }
.plan-card.OVERDUE { border-left: 4px solid #ff976a; }
.plan-card.DONE { border-left: 4px solid #07c160; }
.plan-card.PENDING { border-left: 4px solid #1989fa; }
</style>
