import type { Footer } from '@speicherstadt/docs'
import { IMAGE, REPO } from './site.ts'

export const footer: Footer = {
  claim: {
    en: 'Signal history for your smart home network.',
    de: 'Der Signalverlauf deines Smart-Home-Netzwerks.',
  },
  columns: [
    {
      title: { en: 'Project', de: 'Projekt' },
      links: [
        { label: { en: 'Source on GitHub', de: 'Quellcode auf GitHub' }, href: REPO },
        { label: { en: 'Image on Docker Hub', de: 'Image auf Docker Hub' }, href: IMAGE },
      ],
    },
  ],
  legal: {
    text: {
      en: 'AGPL-3.0 · © Tristan Teufel and contributors',
      de: 'AGPL-3.0 · © Tristan Teufel und Mitwirkende',
    },
    links: [],
  },
}
