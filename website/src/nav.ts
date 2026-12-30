import type { Nav } from '@speicherstadt/docs'

/**
 * The sidebar: file without .md, then its English and German name, also the title of a page without
 * its own `title:`. A new page in docs/ is added here.
 */
export const nav: Nav = [
  ['index', 'Start', 'Start'],
  ['overview', 'Overview', 'Übersicht'],
  ['installation', 'Installation', 'Installation'],
  {
    label: ['Networks', 'Netzwerke'],
    items: [
      ['zigbee2mqtt', 'Zigbee2MQTT', 'Zigbee2MQTT'],
      ['thread', 'Thread (OTBR)', 'Thread (OTBR)'],
      ['matter', 'Matter', 'Matter'],
    ],
  },
  {
    label: ['Using Funkloch', 'Funkloch benutzen'],
    items: [
      ['signal', 'Signal, trend and reachability', 'Signal, Trend und Erreichbarkeit'],
      ['notifications', 'Events and notifications', 'Ereignisse und Benachrichtigungen'],
      ['repeaters', 'Repeaters', 'Repeater'],
    ],
  },
  {
    label: ['Development', 'Entwicklung'],
    items: [
      ['development', 'Development', 'Entwicklung'],
      ['recording', 'Recording fixtures', 'Fixtures aufzeichnen'],
    ],
  },
]
