import { app } from '@azure/functions'
import { data, fil, hit, side } from '../http.js'
import { lagerFraMiljoe } from '../lager.js'

const anonym = { authLevel: 'anonymous' }
app.http('hit', { ...anonym, methods: ['POST'], route: 'hit', handler: async (req, context) => hit(req, await lagerFraMiljoe(), context) })
app.http('oversigt', { ...anonym, methods: ['GET'], route: 'oversigt', handler: (req) => side(req) })
app.http('data', { ...anonym, methods: ['GET'], route: 'data', handler: async (req) => data(req, await lagerFraMiljoe()) })
app.http('fil', { ...anonym, methods: ['GET'], route: 'fil/{*sti}', handler: (req) => fil(req.params.sti || '') })
