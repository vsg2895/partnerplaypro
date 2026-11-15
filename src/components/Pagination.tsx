import Link from 'next/link'
import { pageHref } from '@/lib/seo/canonical'

// PartnerPlayPro design: dark pagination with a raspberry active page.
/**
 * `tone` follows the band the list sits on: the casino lists are on a light
 * band (`day`), the offer grids on the dark ground.
 */
export default function Pagination({ basePath, current, last, tone = 'dark' }: { basePath: string; current: number; last: number; tone?: 'dark' | 'day' }) {
  if (last <= 1) return null

  const pages = Array.from({ length: last }, (_, i) => i + 1)
  /*
   * `pageHref` and not a local template string.
   *
   * It is the same helper the canonical tags are built from, so page 1 links to
   * the bare `basePath` instead of `?page=1`. Those two URLs are one document,
   * and linking both is what put every paginated listing on this site into
   * Search Console as an "Alternate page with proper canonical tag".
   *
   * It also owns the separator question `basePath` raises — the base may or may
   * not already carry a query string — and strips any `page` the caller already
   * put there, so one cannot be appended twice.
   */
  const link = (p: number) => pageHref(basePath, p)
  const base = 'inline-flex h-11 min-w-11 items-center justify-center rounded-full px-3.5 text-sm font-semibold transition-colors'
  const idle = tone === 'day'
    ? 'border-[1.5px] border-day-line bg-white text-day-ink hover:border-day-ink'
    : 'border-[1.5px] border-line text-ink hover:border-ink'

  return (
    <nav className="mt-10 flex items-center justify-center gap-1.5" aria-label="Pagination">
      {current > 1 && (
        <Link href={link(current - 1)} className={`${base} ${idle}`} rel="prev">‹ Prev</Link>
      )}
      {pages.map((p) => (
        <Link
          key={p}
          href={link(p)}
          aria-current={p === current ? 'page' : undefined}
          className={`${base} ${p === current ? 'bg-brand-btn text-white' : idle}`}
        >
          {p}
        </Link>
      ))}
      {current < last && (
        <Link href={link(current + 1)} className={`${base} ${idle}`} rel="next">Next ›</Link>
      )}
    </nav>
  )
}
