import { app } from '@azure/functions'
import { lagerFraMiljoe } from '../lager.js'
import { ryd } from '../tael.js'

// Hver time: koder og nøgler fra tidligere døgn slettes (dansk tid), og tal ældre end 25 måneder.
app.timer('ryd', {
  schedule: '0 7 * * * *',
  handler: async () => {
    await ryd(await lagerFraMiljoe())
  },
})
