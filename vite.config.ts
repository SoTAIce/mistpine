import { defineConfig, type Plugin } from 'vite';
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

/**
 * 部署包不带已有同名 WebP 的 PNG（2026-12-19 加载优化）：整图背景和特写的 PNG 是原图，留在仓库里给美术脚本改，
 * 游戏只用 .webp（src/tools/backgrounds_webp.py、closeups_webp.py 转换）。
 */
export const PNG_REPLACED_DIRS = ['assets/backgrounds', 'assets/closeups'];
function dropReplacedPng(): Plugin {
  let outDir = 'dist';
  return {
    name: 'drop-replaced-png',
    apply: 'build',
    configResolved(c) { outDir = c.build.outDir; },
    closeBundle() {
      let n = 0;
      for (const d of PNG_REPLACED_DIRS) {
        const dir = join(outDir, d);
        if (!existsSync(dir)) continue;
        for (const f of readdirSync(dir)) {
          if (f.endsWith('.png') && existsSync(join(dir, f.replace(/\.png$/, '.webp')))) { rmSync(join(dir, f)); n++; }
        }
      }
      console.log(`[drop-replaced-png] 删掉 ${n} 张已有 WebP 的 PNG`);
    },
  };
}

export default defineConfig({
  base: './',
  server: { port: 5173, strictPort: true },
  // 打包出的 JS / CSS（文件名带哈希）放 build/，和 public/assets（不带哈希）分开，public/_headers 才能给前者设长缓存
  build: { target: 'es2022', chunkSizeWarningLimit: 2000, assetsDir: 'build' },
  plugins: [dropReplacedPng()],
});
