<template>
  <div class="p-shell">
    <div class="p-body">
      <router-view />
    </div>
    <van-tabbar route :fixed="true" active-color="#2f9e79" class="p-tabbar">
      <van-tabbar-item to="/patient" icon="home-o">首页</van-tabbar-item>
      <van-tabbar-item to="/patient/plans" icon="notes-o">随访</van-tabbar-item>
      <van-tabbar-item to="/patient/edu" icon="bookmark-o">宣教</van-tabbar-item>
      <van-tabbar-item to="/patient/consult" icon="chat-o">咨询</van-tabbar-item>
      <van-tabbar-item to="/patient/mine" icon="user-o">我的</van-tabbar-item>
    </van-tabbar>
  </div>
</template>
<script setup></script>
<style scoped>
.p-shell { max-width: 480px; margin: 0 auto; min-height: 100%; background: #f5f7fa; position: relative; }
.p-body { padding-bottom: 62px; min-height: 100vh; }
.p-tabbar { max-width: 480px; left: 50%; transform: translateX(-50%); }
</style>
