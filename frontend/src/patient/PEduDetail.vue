<template>
  <div class="p-top">
    <van-nav-bar title="宣教详情" left-arrow @click-left="goBack" />
    <div v-if="article" class="detail">
      <h2>{{ article.title }}</h2>
      <div class="meta">
        <van-tag plain type="primary">{{ article.category }}</van-tag>
        <span>来源：{{ article.source }}</span>
        <span>发布：{{ fmtDay(article.publishedAt) }}</span>
      </div>
      <div v-if="readAt" class="read-tip">✓ 已读（{{ fmtDate(readAt) }}）</div>
      <div class="content">{{ article.content }}</div>
      <van-notice-bar v-if="article.videoUrl" left-icon="video-o" :text="'视频：' + article.videoUrl" />
      <div class="disclaimer">以上内容仅用于健康宣教，如症状持续或加重请及时联系您的医护人员或就医。</div>
    </div>
    <van-loading v-else class="loading" />
  </div>
</template>
<script setup>
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { get, fmtDay, fmtDate } from '../api'
import { useGoBack } from './back'
const goBack = useGoBack()

const route = useRoute()
const article = ref(null)
const readAt = ref(null)
onMounted(async () => {
  try {
    const d = await get(`/api/patient/edu/articles/${route.params.id}`)
    article.value = d.article
    readAt.value = d.readAt
  } catch (e) {}
})
</script>
<style scoped>
.detail { background: #fff; padding: 18px 16px 30px; min-height: calc(100vh - 46px); }
.detail h2 { margin: 0 0 10px; font-size: 19px; }
.meta { display: flex; align-items: center; gap: 8px; font-size: 12px; color: #909399; flex-wrap: wrap; }
.read-tip { font-size: 12px; color: #07c160; margin-top: 8px; }
.content { margin-top: 16px; font-size: 15px; line-height: 1.85; white-space: pre-wrap; color: #323233; }
.disclaimer { margin-top: 22px; font-size: 12px; color: #909399; background: #f7f8fa; padding: 10px 12px; border-radius: 8px; line-height: 1.6; }
.loading { display: block; margin: 40px auto; }
</style>
