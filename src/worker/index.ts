import { Hono } from 'hono'

type Env = { ASSETS: Fetcher }

const app = new Hono<{ Bindings: Env }>()

app.get('/api/health', (c) => c.json({ ok: true, os: 'lumen', version: '1.0.0' }))

app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw))

export default app
