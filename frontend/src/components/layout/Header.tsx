import { NavLink } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { ThemeToggle } from './ThemeToggle'

const NAV = [
  { to: '/', label: 'Overview' },
  { to: '/inputs', label: 'Inputs' },
  { to: '/results', label: 'Results' },
  { to: '/tools', label: 'Tools & Technologies' },
  { to: '/references', label: 'References & Formulas' },
  { to: '/real-world', label: 'Real World Applications' },
  { to: '/learning', label: 'Learning' },
  { to: '/glossary', label: 'Glossary' },
]

/** The masthead cover-slate wordmark (decision 0007 §2): PUBLIC COMPANY
 * mono eyebrow over "Market Sizing & Benchmark" in Source Serif 4, plus a
 * trailing builder-credit byline visible on the very first screen (rule
 * 9b / decision 0007 §10). */
export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:justify-between md:gap-6">
        <NavLink to="/" className="group flex flex-col leading-none">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Public Company <span className="opacity-60">· Built by Ethan Verduzco</span>
          </span>
          <span className="font-serif text-lg md:text-xl text-foreground group-hover:text-primary transition-colors">
            Market Sizing &amp; Benchmark
          </span>
        </NavLink>

        <nav className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'font-sans transition-colors hover:text-foreground',
                  isActive ? 'text-foreground font-medium' : 'text-muted-foreground'
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
          <ThemeToggle />
        </nav>
      </div>
    </header>
  )
}
