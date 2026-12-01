import { Activity, CalendarDays, MessageCircle, Sun, Wallet } from 'lucide-react'

import type { AppDef } from '../types'
import { CalendarApp } from './CalendarApp'
import { HealthApp } from './HealthApp'
import { MessagesApp } from './MessagesApp'
import { WalletApp } from './WalletApp'
import { WeatherApp } from './WeatherApp'

/**
 * Browser-demo only. These apps run on sample data, so they are never part of
 * the Android app list: the native store loads this module dynamically only
 * when `window.LumenNative` is absent. The shipped cover UI never renders them.
 */
export const DEMO_APPS: AppDef[] = [
  {
    id: 'weather',
    name: 'Weather',
    icon: Sun,
    gradient: ['#FFC46B', '#FF7A59'],
    category: 'Essentials',
    component: WeatherApp,
  },
  {
    id: 'calendar',
    name: 'Calendar',
    icon: CalendarDays,
    gradient: ['#FF7B9C', '#FF9C5B'],
    category: 'Essentials',
    component: CalendarApp,
  },
  {
    id: 'messages',
    name: 'Messages',
    icon: MessageCircle,
    gradient: ['#6BE38F', '#29A35C'],
    category: 'People',
    component: MessagesApp,
  },
  {
    id: 'health',
    name: 'Health',
    icon: Activity,
    gradient: ['#4BE0A8', '#2FA37A'],
    category: 'Wellbeing',
    component: HealthApp,
  },
  {
    id: 'wallet',
    name: 'Wallet',
    icon: Wallet,
    gradient: ['#626C7D', '#2E3440'],
    category: 'Tools',
    component: WalletApp,
  },
]
