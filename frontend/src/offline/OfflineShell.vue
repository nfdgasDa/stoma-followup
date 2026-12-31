<template>
  <router-view />
  <div class="offline-pill" :class="{ staff: isStaff }" @click="openInfo">离线演示</div>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { showConfirmDialog, showToast } from 'vant'
import { resetDemoData } from './mock'

const route = useRoute()
const isStaff = computed(() => route.path.startsWith('/staff'))

function openInfo() {
  const message = isStaff.value
    ? '本页面完全离线运行，数据仅保存在本机浏览器，不会上传网络。\n\n管理端演示账号：admin / 123456（科室负责人，默认已填）；医护账号：doctor1 / 123456。\n图形验证码为图片中的简单算式，输入计算结果即可。\n\n点击“重置演示数据”可恢复初始状态。'
    : '本页面完全离线运行，数据仅保存在本机浏览器，不会上传网络。\n\n演示账号：任意手机号 + 密码 123456（默认 13800001111 张三）。\n\n点击“重置演示数据”可恢复初始状态。'
  showConfirmDialog({
    title: isStaff.value ? '管理端离线演示版' : '患者端离线演示版',
    message,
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
.offline-pill.staff {
  bottom: 16px;
  background: rgba(64, 158, 255, .92);
}
</style>
