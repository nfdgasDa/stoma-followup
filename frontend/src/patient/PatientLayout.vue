<template>
  <div class="p-shell">
    <div v-if="pwa.offline" class="p-offline">
      <van-icon name="warning-o" /> 当前网络不可用，已显示缓存内容
    </div>
    <div class="p-body">
      <router-view />
    </div>
    <van-tabbar route :fixed="true" active-color="#2f9e79" class="p-tabbar">
      <van-tabbar-item :to="{ name: 'patient-home' }" icon="home-o">首页</van-tabbar-item>
      <van-tabbar-item :to="{ name: 'patient-plans' }" icon="notes-o">随访</van-tabbar-item>
      <van-tabbar-item :to="{ name: 'patient-edu' }" icon="bookmark-o">宣教</van-tabbar-item>
      <van-tabbar-item :to="{ name: 'patient-consult' }" icon="chat-o">咨询</van-tabbar-item>
      <van-tabbar-item :to="{ name: 'patient-mine' }" icon="user-o">我的</van-tabbar-item>
    </van-tabbar>
  </div>
</template>
<script setup>
import { pwa } from '../pwa'
</script>
<style scoped>
.p-shell { max-width: 480px; margin: 0 auto; min-height: 100%; background: #f5f7fa; position: relative; }
.p-body {
  padding-top: env(safe-area-inset-top);
  padding-bottom: calc(62px + env(safe-area-inset-bottom));
  min-height: 100vh;
}
.p-offline {
  position: fixed; top: 0; left: 50%; transform: translateX(-50%);
  width: 100%; max-width: 480px; z-index: 300;
  background: #fff7e6; color: #b88230; font-size: 12px;
  padding: 6px 12px; text-align: center; border-bottom: 1px solid #ffe7ba;
}
.p-tabbar {
  max-width: 480px; left: 50%; transform: translateX(-50%);
  padding-bottom: env(safe-area-inset-bottom);
  height: auto;
}
</style>
