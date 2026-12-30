<template>
  <router-view />
  <div class="offline-pill" @click="openInfo">离线演示</div>
</template>

<script setup>
import { showConfirmDialog, showToast } from 'vant'
import { resetDemoData } from './mock'

function openInfo() {
  showConfirmDialog({
    title: '患者端离线演示版',
    message: '本页面完全离线运行，数据仅保存在本机浏览器，不会上传网络。\n\n演示账号：任意手机号 + 密码 123456（默认 13800001111 张三）。\n\n点击“重置演示数据”可恢复初始状态。',
    confirmButtonText: '重置演示数据',
    cancelButtonText: '知道了'
  }).then(() => {
    resetDemoData()
    showToast('已重置演示数据')
    setTimeout(() => location.reload(), 400)
  }).catch(() => {})
}
</script>

<style>
.offline-pill {
  position: fixed;
  right: 10px;
  bottom: calc(66px + env(safe-area-inset-bottom));
  z-index: 600;
  padding: 4px 10px;
  border-radius: 12px;
  background: rgba(47, 158, 121, .92);
  color: #fff;
  font-size: 11px;
  line-height: 1.6;
  box-shadow: 0 2px 8px rgba(0, 0, 0, .16);
  cursor: pointer;
  user-select: none;
}
</style>
