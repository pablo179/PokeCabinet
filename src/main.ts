import 'virtual:palette.css'
import { shell } from './pilot/views'
import { start } from './start/actions'
import type { ThemeSettings } from './theme'
import './register-worker.ts'

// El script clásico ya aplicó el tema durante la lectura del documento.
declare const initialTheme: ThemeSettings
shell(initialTheme)
start()
