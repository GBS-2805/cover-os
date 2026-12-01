import type { Track } from './types'

/** Browser-demo playlist. The native build aliases this module to an empty
 * list, so no sample songs are compiled into the APK. */
export const TRACKS: Track[] = [
  { id: 'soft-focus', title: 'Soft Focus', artist: 'Nocturne', album: 'Night Bloom', length: 214, art: ['#8B7BFF', '#FF7BC4'] },
  { id: 'slow-tide', title: 'Slow Tide', artist: 'Ilse', album: 'Low Country', length: 187, art: ['#4BE0A8', '#54AEFF'] },
  { id: 'paper-moon', title: 'Paper Moon', artist: 'Kite Club', album: 'Weekday', length: 243, art: ['#FFC24A', '#FF7A59'] },
  { id: 'glasshouse', title: 'Glasshouse', artist: 'Mira Vane', album: 'Interiors', length: 198, art: ['#54AEFF', '#9C8CFF'] },
  { id: 'northbound', title: 'Northbound', artist: 'Halo Lake', album: 'Transit', length: 226, art: ['#DCE3EF', '#8FB6FF'] },
  { id: 'ember', title: 'Ember', artist: 'Nocturne', album: 'Night Bloom', length: 172, art: ['#FF6B94', '#FFB36B'] },
]
