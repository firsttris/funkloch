// docs/ as a website at https://firsttris.github.io/funkloch/; most of it comes from
// @speicherstadt/docs (Speicherstadt/bausteine). .github/workflows/docs.yml publishes it.
import { docsConfig } from '@speicherstadt/docs'
import { defineConfig } from 'astro/config'
import { footer } from './src/footer.ts'
import { nav } from './src/nav.ts'
import { DESCRIPTION, IMAGE, LANGUAGES, REPO, SITE, structuredData } from './src/site.ts'

// The preview picture of a shared link (docs/screenshots/hero.png, tests/e2e/screenshots.spec.ts)
const preview = [
  ['og:image:width', '1440'],
  ['og:image:height', '1060'],
  ['og:image:alt', 'Funkloch: network map with signal bars on every link'],
] as const

export default defineConfig(
  docsConfig({
    site: SITE,
    title: 'Funkloch',
    description: DESCRIPTION,
    languages: LANGUAGES,
    // The app's indigo; as text 6.3:1 on white, 10.6:1 on black
    accent: { light: '#4f46e5', dark: '#a5b4fc' },
    repo: REPO,
    nav,
    footer,
    // What the old site served from docs/
    files: ['screenshots/*.png', 'assets/favicon.svg'],
    previewImage: 'screenshots/hero.png',
    structuredData,
    starlight: {
      logo: { src: '../docs/assets/favicon.svg' },
      social: [
        { icon: 'github', label: 'Source on GitHub', href: REPO },
        { icon: 'seti:docker', label: 'Image on Docker Hub', href: IMAGE },
      ],
      head: preview.map(([property, content]) => ({
        tag: 'meta',
        attrs: { property, content },
      })),
      customCss: ['./src/styles/start.css'],
    },
  }),
)
