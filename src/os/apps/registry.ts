import { Calculator, Camera, Clock, Images, LayoutGrid, Music2, Palette, Settings2, StickyNote, Wind } from 'lucide-react'

import { autoCategory } from '../lib/categories'
import type { NativeApp } from '../native'
import type { AppDef } from '../types'
import { BreatheApp } from './BreatheApp'
import { CalculatorApp } from './CalculatorApp'
import { CameraApp } from './CameraApp'
import { ClockApp } from './ClockApp'
import { LayoutApp } from './LayoutApp'
import { MusicApp } from './MusicApp'
import { NotesApp } from './NotesApp'
import { PhotosApp } from './PhotosApp'
import { SettingsApp } from './SettingsApp'
import { StudioApp } from '../studio/StudioApp'

/**
 * Apps implemented inside the launcher. Every one of these uses real device
 * data: the clock reads the system clock, Camera uses the real camera through
 * getUserMedia, Music controls the active MediaSession, Photos shows captures
 * you take, and Settings/Layout edit the persisted cover configuration.
 */
export const BUILTIN_APPS: AppDef[] = [
  {
    id: 'clock',
    name: 'Clock',
    icon: Clock,
    gradient: ['#9C8CFF', '#5B4BD6'],
    category: 'Essentials',
    component: ClockApp,
  },
  {
    id: 'camera',
    name: 'Camera',
    icon: Camera,
    gradient: ['#5B6474', '#20242C'],
    category: 'Capture',
    component: CameraApp,
  },
  {
    id: 'photos',
    name: 'Photos',
    icon: Images,
    gradient: ['#54AEFF', '#7B6BFF'],
    category: 'Capture',
    component: PhotosApp,
  },
  {
    id: 'music',
    name: 'Music',
    icon: Music2,
    gradient: ['#FF7BC4', '#A855F7'],
    category: 'Sound',
    component: MusicApp,
  },
  {
    id: 'breathe',
    name: 'Breathe',
    icon: Wind,
    gradient: ['#8FE9FF', '#54AEFF'],
    category: 'Wellbeing',
    component: BreatheApp,
  },
  {
    id: 'notes',
    name: 'Notes',
    icon: StickyNote,
    gradient: ['#FFD36B', '#E8A23C'],
    category: 'Tools',
    component: NotesApp,
  },
  {
    id: 'calculator',
    name: 'Calculator',
    icon: Calculator,
    gradient: ['#A9B3C6', '#6E7A93'],
    category: 'Tools',
    component: CalculatorApp,
  },
  {
    id: 'layout',
    name: 'Layout',
    icon: LayoutGrid,
    gradient: ['#54AEFF', '#8B7BFF'],
    category: 'Personalize',
    component: LayoutApp,
  },
  {
    id: 'studio',
    name: 'Studio',
    icon: Palette,
    gradient: ['#8B7BFF', '#54AEFF'],
    category: 'Personalize',
    component: StudioApp,
  },
  {
    id: 'settings',
    name: 'Settings',
    icon: Settings2,
    gradient: ['#98A3B6', '#5B6474'],
    category: 'System',
    component: SettingsApp,
  },
]

/** A launcher row for a real installed Android app. */
export function deviceApp(app: NativeApp): AppDef {
  return {
    id: `pkg:${app.packageName}`,
    name: app.label,
    iconUrl: app.icon,
    gradient: ['#3A4151', '#141821'],
    category: autoCategory(app.label, app.packageName),
    packageName: app.packageName,
    launchable: app.launchable,
  }
}
