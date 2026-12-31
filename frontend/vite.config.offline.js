import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { fileURLToPath, URL } from 'node:url'

// 患者端离线演示版：把所有 JS/CSS 内联进单个 HTML，双击即可离线打开
export default defineConfig({
  plugins: [vue(), viteSingleFile()],
  base: './',
  build: {
    outDir: 'dist-offline',
    target: ['es2019', 'safari13'], // 兼容较旧的 iPadOS / iOS Safari
    emptyOutDir: true,
    cssCodeSplit: false,
    assetsInlineLimit: 100000000,
    chunkSizeWarningLimit: 4096,
    rollupOptions: {
      input: fileURLToPath(new URL('./offline.html', import.meta.url))
    }
  }
})
