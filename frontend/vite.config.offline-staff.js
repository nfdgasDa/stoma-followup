import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { fileURLToPath, URL } from 'node:url'

// 管理端离线演示版：单文件 HTML（与患者端离线版共用同一套离线 mock，首页指向管理端）
export default defineConfig({
  plugins: [vue(), viteSingleFile()],
  base: './',
  build: {
    outDir: 'dist-offline-staff',
    target: ['es2019', 'safari13'], // 兼容较旧的 iPadOS / iOS Safari
    emptyOutDir: true,
    cssCodeSplit: false,
    assetsInlineLimit: 100000000,
    chunkSizeWarningLimit: 4096,
    rollupOptions: {
      input: fileURLToPath(new URL('./offline-staff.html', import.meta.url))
    }
  }
})
