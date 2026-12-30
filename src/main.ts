import 'virtual:palette.css'
import { mountHeader } from './ui/mountViews'
import { startApplication } from './startApplication'
import type { ThemeSettings } from './theme'
import './registerServiceWorker.ts'

// El script clásico ya aplicó el tema durante la lectura del documento.
declare const initialTheme: ThemeSettings
mountHeader(initialTheme)
startApplication()
