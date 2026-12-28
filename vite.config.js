import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import {createApi} from './server/api.mjs'

function mount(server){
  const api=createApi()
  server.middlewares.use(api.middleware)
  server.httpServer?.once('close',api.close)
}

export default defineConfig({
  server:{fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**','**/.cardmaker-private/**','**/*.sqlite*']},
    watch:{ignored:['**/.cardmaker-private/**']}},
  plugins:[react(),tailwindcss(),{name:'owner-api',configureServer:mount,configurePreviewServer:mount}]
})
