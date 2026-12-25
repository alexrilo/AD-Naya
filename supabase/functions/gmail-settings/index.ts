import { app, config, store } from '../_shared/clubMail.ts'
import { createSettings } from '../_shared/gmailSettings.ts'

Deno.serve(createSettings(store, config, app))
