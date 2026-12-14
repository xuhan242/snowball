// vite.config.js
// 默认（在线站）：多文件产物，字体按 unicode-range 分片随用随取。
// --mode single（单文件版）：single.html 为入口，一切内联成单个 index.html。
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// 构建时移除源码入口里的 file:// 提示（成品页面不该带这段）
function stripFileProtoGuard() {
  return {
    name: 'strip-file-proto-guard',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(/\s*<!-- file-proto-guard:start -->[\s\S]*?<!-- file-proto-guard:end -->/g, '');
    },
  };
}

export default defineConfig(({ mode }) => {
  const single = mode === 'single';
  return {
    base: './',
    build: {
      target: 'es2020',
      outDir: single ? 'dist-single' : 'dist',
      emptyOutDir: true,
      cssCodeSplit: false,
      reportCompressedSize: false,
      assetsInlineLimit: single ? 100000000 : 4096,
      rollupOptions: {
        input: single ? 'single.html' : 'index.html',
      },
    },
    plugins: single
      ? [viteSingleFile({ removeViteModuleLoader: true }), stripFileProtoGuard()]
      : [stripFileProtoGuard()],
  };
});
