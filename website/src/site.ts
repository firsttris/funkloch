/** What the website says about itself, for astro.config.ts, the content collection and the check. */
export const SITE = 'https://firsttris.github.io/funkloch'
export const REPO = 'https://github.com/firsttris/funkloch'
export const IMAGE = 'https://hub.docker.com/r/tristanteu/funkloch'

export const LANGUAGES = { en: 'English', de: 'Deutsch' }

export const DESCRIPTION =
  'Funkloch records the signal quality of every Zigbee2MQTT, Thread and Matter device over time: which devices get worse, which drop out and how they are connected. Self-hosted, read-only.'

/** https://schema.org/SoftwareApplication on the start page: Funkloch as a free application */
const application = (lang: string, description: string) => ({
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Funkloch',
  url: `${SITE}/${lang === 'en' ? '' : `${lang}/`}`,
  description,
  applicationCategory: 'UtilitiesApplication',
  operatingSystem: 'Linux, Docker, Podman',
  inLanguage: lang,
  isAccessibleForFree: true,
  license: 'https://www.gnu.org/licenses/agpl-3.0.html',
  downloadUrl: IMAGE,
  installUrl: `${SITE}/installation.html`,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
})

export const structuredData = {
  en: application('en', DESCRIPTION),
  de: application(
    'de',
    'Funkloch zeichnet die Signalqualität jedes Zigbee2MQTT-, Thread- und Matter-Geräts über die Zeit auf: welche Geräte schlechter werden, welche ausfallen und wie sie verbunden sind. Selbst gehostet, liest nur.',
  ),
}
