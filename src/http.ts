import { serve } from 'h3'
import { app } from './server.js'

serve(app, { hostname: '127.0.0.1', port: Number(process.env.PORT ?? 3000) })
