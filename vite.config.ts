import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const host = process.env.TAURI_DEV_HOST;

// 포터블은 화면 파일을 폴더째 배포하고 바뀐 파일만 덮어써 패치하므로 파일 이름에 해시를 넣지 않는다.
const output = process.env.SSHE_STABLE_NAMES
  ? {
      entryFileNames: 'assets/[name].js',
      chunkFileNames: 'assets/[name].js',
      assetFileNames: 'assets/[name][extname]',
    }
  : {};

export default defineConfig(async () => ({
  plugins: [react(), tailwindcss(), {
    name: 'verify-monaco-sanitizer',
    generateBundle() {
      const modules = [...this.getModuleIds()].map((id) => id.replaceAll('\\', '/'));
      if (modules.some((id) => id.includes('/monaco-editor/') && id.endsWith('/dompurify/dompurify.js'))) {
        this.error('Monaco vendored DOMPurify must not enter the production bundle');
      }
      if (!modules.some((id) => id.endsWith('/dompurify/dist/purify.es.mjs'))) {
        this.error('Patched DOMPurify module is missing from the production bundle');
      }
    },
  }],
  resolve: {
    alias: [{
      // Monaco vendors DOMPurify in its ESM sources as well as its prebuilt AMD
      // files. A package override alone does not replace that embedded code.
      find: /^(?:.*\/)?dompurify\/dompurify\.js$/,
      replacement: 'dompurify',
    }],
  },
  build: { rollupOptions: { output } },
  worker: { rollupOptions: { output } },
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || "127.0.0.1",
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
  },
}));
