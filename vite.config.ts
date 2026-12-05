import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** The subsets the boot splash and the hero wordmarks paint with on the very first frame. */
const FIRST_PAINT_FONTS = [
  'dela-gothic-one-latin-400-normal.woff2',
  'zen-kaku-gothic-new-latin-400-normal.woff2',
  'zen-kaku-gothic-new-latin-700-normal.woff2',
];

/* Third-party code changes when a dependency is bumped, not when a caption is
   retyped, so the libraries that make up ~78% of the entry bundle get chunks of
   their own and keep their hash across an app edit. Two chunks rather than one per
   library: every extra <link rel="modulepreload"> is another claimant for the six
   HTTP/1.1 sockets the render-blocking stylesheet shares, which cost +20ms on first
   contentful paint at four chunks and +8ms at two -- for the same churn on an app
   edit either way. */
const VENDOR_CHUNKS: Record<string, string> = {
  react: 'vendor-react',
  'react-dom': 'vendor-react',
  scheduler: 'vendor-react',
  'react-router': 'vendor-react',
  gsap: 'vendor-anim',
  'framer-motion': 'vendor-anim',
  'motion-dom': 'vendor-anim',
  'motion-utils': 'vendor-anim',
};

function vendorChunk(id: string): string | undefined {
  if (!id.includes('node_modules')) return undefined;
  const pkg = /node_modules[/\\]((?:@[^/\\]+[/\\])?[^/\\]+)/.exec(id)?.[1]?.replace(/\\/g, '/');
  return pkg ? VENDOR_CHUNKS[pkg] : undefined;
}

function preloadFirstPaintFonts(): Plugin {
  return {
    name: 'preload-first-paint-fonts',
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        if (!ctx.path.endsWith('/index.html') && ctx.path !== '/') return [];
        const bundle = ctx.bundle;
        if (!bundle) return [];
        const tags = FIRST_PAINT_FONTS.flatMap((name) => {
          const base = name.slice(0, -'.woff2'.length);
          const fileName = Object.keys(bundle).find((f) => f.startsWith(`assets/${base}-`) && f.endsWith('.woff2'));
          return fileName
            ? [
                {
                  tag: 'link',
                  attrs: { rel: 'preload', href: `/${fileName}`, as: 'font', type: 'font/woff2', crossorigin: '' },
                  injectTo: 'head-prepend' as const,
                },
              ]
            : [];
        });
        if (tags.length !== FIRST_PAINT_FONTS.length) {
          this.warn(`preloaded ${tags.length}/${FIRST_PAINT_FONTS.length} first-paint font subsets`);
        }
        return tags;
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), preloadFirstPaintFonts()],
  server: {
    port: 5178,
    host: '127.0.0.1',
    watch: {
      /* Windows needs TEMP/TMP pointed at .esbuild-tmp for the build to work, and
         Playwright's chromium.launch() drops its per-browser profile
         (playwright_chromiumdev_profileXXXX) wherever TMP points. Chrome holds its
         own Cookies-journal locked, so chokidar's fs.watch throws EBUSY on it, the
         watcher emits an unhandled 'error', and the dev server takes the whole
         session down -- which then surfaces in whichever harness runs next as a
         bare ERR_CONNECTION_REFUSED that looks like a page bug. Nothing in there is
         a source file. */
      ignored: ['**/.esbuild-tmp/**'],
    },
  },
  preview: {
    port: 4178,
  },
  build: {
    target: 'es2020',
    rollupOptions: {
      input: {
        index: fileURLToPath(new URL('./index.html', import.meta.url)),
        portfolio: fileURLToPath(new URL('./portfolio.html', import.meta.url)),
      },
      output: { manualChunks: vendorChunk },
    },
    // Keep webfonts as separate hashed files. Inlined they ride inside the
    // render-blocking stylesheet and are re-downloaded every time its hash
    // changes; as files the browser fetches only the subsets a glyph needs.
    assetsInlineLimit: (id, content) => (/\.woff2?$|\.ttf$/i.test(id) ? false : content.byteLength < 4096),
  },
});
