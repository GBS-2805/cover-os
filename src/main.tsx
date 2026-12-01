import { Theme } from '@astryxdesign/core/theme'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { installNativeEvents } from './os/native'
import { OsRoot } from './os/OsRoot'
import { defaultThemeSlug, themes } from './astryx-themes'
import '@astryxdesign/core/reset.css'
import './styles.css'

installNativeEvents()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Theme theme={themes[defaultThemeSlug]} mode="dark">
      <OsRoot />
    </Theme>
  </StrictMode>,
)
