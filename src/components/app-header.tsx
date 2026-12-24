import { useSuspenseQuery } from '@tanstack/react-query'
import { Link, useRouterState } from '@tanstack/react-router'
import {
  Activity,
  Bell,
  Grid3x3,
  LogOut,
  Monitor,
  Moon,
  Network,
  Settings,
  Sun,
} from 'lucide-react'
import { appInfoQuery } from '~/lib/app-info'
import { cn } from '~/lib/cn'
import { nextTheme, type Theme, useTheme } from '~/lib/theme'
import { m } from '~/paraglide/messages.js'
import { getLocale, setLocale } from '~/paraglide/runtime.js'

export type AdapterPill = { id: string; label: string; connected: boolean; error: string | null }

const Logo = () => (
  <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
    <rect width="28" height="28" rx="7" className="fill-primary" />
    <circle cx="9" cy="19" r="2.2" className="fill-primary-foreground" />
    <path
      d="M9 13.5a5.5 5.5 0 0 1 5.5 5.5"
      strokeWidth="2"
      fill="none"
      strokeLinecap="round"
      className="stroke-primary-foreground"
    />
    <path
      d="M9 8.5A10.5 10.5 0 0 1 19.5 19"
      strokeWidth="2"
      fill="none"
      strokeLinecap="round"
      className="stroke-primary-foreground"
    />
  </svg>
)

const THEME_ICON = { system: Monitor, light: Sun, dark: Moon }
const themeLabel = (theme: Theme) =>
  ({ system: m.theme_system, light: m.theme_light, dark: m.theme_dark })[theme]()

/** Light, dark or the system's: one button that goes through the three */
const ThemeButton = () => {
  const [theme, setTheme] = useTheme()
  const Icon = THEME_ICON[theme]
  return (
    <button
      type="button"
      onClick={() => setTheme(nextTheme(theme))}
      aria-label={m.theme_label({ theme: themeLabel(theme) })}
      title={m.theme_label({ theme: themeLabel(theme) })}
      className="inline-flex min-h-10 min-w-10 cursor-pointer items-center justify-center rounded-md border border-border bg-surface px-2.5 text-foreground-muted hover:bg-track"
    >
      <Icon aria-hidden="true" className="size-4" />
    </button>
  )
}

/** On a phone the pages are a tab bar at the bottom of the screen, each with an icon */
const navBar =
  'flex gap-1 max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-20 max-sm:gap-0 max-sm:border-t max-sm:border-border max-sm:bg-surface max-sm:px-1 max-sm:pt-1 max-sm:pb-[max(4px,env(safe-area-inset-bottom))]'
const navLink =
  'inline-flex min-h-10 items-center rounded-md px-3 text-foreground-subtle no-underline hover:bg-track hover:text-foreground max-sm:min-h-12 max-sm:min-w-0 max-sm:flex-1 max-sm:flex-col max-sm:justify-center max-sm:gap-1 max-sm:px-0 max-sm:text-[10.5px]'

export const AppHeader = ({ adapters }: { adapters: AdapterPill[] }) => {
  const other = getLocale() === 'de' ? 'en' : 'de'
  const { data: info } = useSuspenseQuery(appInfoQuery)
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const nav = [
    {
      to: '/',
      icon: Activity,
      label: m.nav_devices(),
      active: pathname === '/' || pathname.startsWith('/devices'),
    },
    {
      to: '/network',
      icon: Network,
      label: m.nav_network(),
      active: pathname.startsWith('/network'),
    },
    {
      to: '/heatmap',
      icon: Grid3x3,
      label: m.nav_heatmap(),
      active: pathname.startsWith('/heatmap'),
    },
    {
      to: '/events',
      icon: Bell,
      label: m.nav_events(),
      active: pathname.startsWith('/events') || pathname.startsWith('/notes'),
    },
    {
      to: '/settings',
      icon: Settings,
      label: m.nav_settings(),
      active: pathname.startsWith('/settings'),
    },
  ] as const
  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex max-w-[1360px] flex-wrap items-center gap-x-2 gap-y-3 px-4 py-2 sm:gap-x-7 sm:px-8 sm:py-3">
        <Link to="/" className="flex items-center gap-2.5 no-underline">
          <Logo />
          <span className="text-base font-bold tracking-tight">{m.app_name()}</span>
          <span className="font-mono text-[11px] text-foreground-subtle max-sm:hidden">
            {m.app_version({ version: info.version })}
          </span>
        </Link>
        <nav aria-label={m.nav_label()} data-tabbar className={navBar}>
          {nav.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              aria-current={item.active ? 'page' : undefined}
              className={cn(navLink, item.active && 'bg-track font-semibold text-foreground')}
            >
              <item.icon aria-hidden="true" className="size-5 sm:hidden" />
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex flex-wrap items-center gap-2 max-sm:flex-1 max-sm:justify-end max-sm:gap-1.5">
          {adapters.length === 0 ? (
            <span className="rounded-full border border-border px-[11px] py-[5px] text-xs text-foreground-muted">
              {m.adapter_none()}
            </span>
          ) : (
            adapters.map((adapter) => (
              <span
                key={adapter.id}
                title={adapter.error ?? undefined}
                className={cn(
                  'inline-flex items-center gap-[7px] rounded-full border border-border px-[11px] py-[5px] text-xs text-foreground-muted',
                  // On a phone only a network that is away needs its name
                  adapter.connected && 'max-sm:border-0 max-sm:px-0.5',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'size-[7px] rounded-full',
                    adapter.connected ? 'bg-good' : 'bg-weak',
                  )}
                />
                <span className={cn(adapter.connected && 'max-sm:sr-only')}>{adapter.label}</span>
                <span className="sr-only">
                  {adapter.connected ? m.adapter_connected() : m.adapter_disconnected()}
                </span>
              </span>
            ))
          )}
          <ThemeButton />
          <button
            type="button"
            lang={other}
            aria-label={m.language_switch_label()}
            onClick={() => setLocale(other)}
            className="min-h-10 cursor-pointer rounded-md border border-border bg-surface px-3 text-xs text-foreground-muted hover:bg-track max-sm:px-2"
          >
            {m.language_switch()}
          </button>
          {info.auth ? (
            <form method="post" action="/auth/logout">
              <button
                type="submit"
                className="inline-flex min-h-10 items-center cursor-pointer rounded-md border border-border bg-surface px-3 text-xs text-foreground-muted hover:bg-track max-sm:px-2"
              >
                <LogOut aria-hidden="true" className="size-4 sm:hidden" />
                <span className="max-sm:sr-only">{m.logout()}</span>
              </button>
            </form>
          ) : null}
        </div>
      </div>
    </header>
  )
}
