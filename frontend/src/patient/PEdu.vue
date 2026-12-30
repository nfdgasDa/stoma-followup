<template>
  <div>
    <van-nav-bar title="健康宣教" />
    <div v-if="articles.length === 0 && loaded"><van-empty description="暂无已发布宣教内容" /></div>
    <div v-for="a in articles" :key="a.id" class="edu-card" @click="$router.push('/patient/edu/' + a.id)">
      <div class="head">
        <van-tag v-if="a.pinned" type="warning">置顶</van-tag>
        <van-tag plain type="primary">{{ a.category || '宣教' }}</van-tag>
        <span class="grow" />
        <span v-if="a.read" class="muted">已读</span>
        <van-icon v-else name="dot" color="#ee0a24" />
      </div>
      <div class="title">{{ a.title }}</div>
      <div class="meta">来源：{{ a.source || '科室' }} · 发布 {{ fmtDay(a.publishedAt) }}</div>
    </div>
  </div>
</template>
<script setup>
import { onMounted, ref } from 'vue'
import { get, fmtDay } from '../api'

const articles = ref([])
const loaded = ref(false)
onMounted(async () => {
  try { articles.value = await get('/api/patient/edu/articles') } catch (e) {} finally { loaded.value = true }
})
</script>
<style scoped>
.edu-card { background: #fff; margin: 10px 12px; border-radius: 12px; padding: 14px; }
.edu-card .head { display: flex; align-items: center; gap: 6px; margin-bottom: 8px; }
.edu-card .title { font-size: 15px; font-weight: 600; }
.edu-card .meta { font-size: 12px; color: #909399; margin-top: 6px; }
.grow { flex: 1; }
.muted { color: #909399; font-size: 12px; }
</style>
