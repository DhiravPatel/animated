import { defineConfig } from 'vite'

// the catalogue carries notes for the people who make levels; the finished game does not need them
const lean = { name: 'lean-catalogue', apply: 'build', transform(code, id) { if (!id.endsWith('/src/data/props.js')) return; const all = JSON.parse(code.slice(code.indexOf('{'), code.lastIndexOf('}') + 1)); for (const c of Object.values(all)) for (const k of ['note', 'src', 'tris', 'mats', 'kb', 'world', 'nq', 'qo', 'sink']) delete c[k]; return { code: 'export default ' + JSON.stringify(all), map: null } } }

export default defineConfig({
  base: './',
  plugins: [lean],
  server: { port: 5205, strictPort: true, ...(process.env.NOHMR && { hmr: false }) },
  preview: { port: 5205, strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
})
