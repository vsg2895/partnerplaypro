import Image from 'next/image'
import Link from 'next/link'
import { resolveImageUrl } from '@/lib/images'
import { COPY } from '@/constants/copy'
import type { CasinoWithAttachment } from '@shared/types/casino'

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5 tracking-[1px]" role="img" aria-label={`Rated ${rating} out of 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className={i < rating ? 'text-gold' : 'text-day-line'} aria-hidden>★</span>
      ))}
    </span>
  )
}

/**
 * One row of the leaderboard, from sites/partnerplaypro-redesign.html: logo,
 * name and score, the bonus, then the two actions. It sits on a LIGHT band and
 * inverts to the dark ground under the pointer or keyboard focus (`.lb-row` in
 * globals.css carries the colours).
 *
 * Three shapes: one row of four columns from lg; logo beside the name with the
 * actions across the bottom from sm; a stack with the logo on top below that.
 * No rank number — the `<ol>` order is the ranking (`rank` is still accepted so
 * callers did not change).
 */
export default function CasinoCard({ casino }: { casino: CasinoWithAttachment; rank?: number }) {
  // The casino's "Image" (logo), not the wide "Banner Image" used big on the
  // casino page. Falls back to the banner if there is no Image.
  const image = resolveImageUrl(casino.image_path ?? casino.banner_image)

  return (
    <li className="lb-row grid grid-cols-1 items-center gap-x-[22px] gap-y-3.5 px-4 py-[18px] sm:grid-cols-[130px_minmax(0,1fr)] lg:grid-cols-[150px_minmax(0,1fr)_minmax(0,1fr)_300px]">
      <div className="lb-logo flex h-[110px] items-center justify-center overflow-hidden rounded-[18px] border border-day-line bg-white p-2 sm:row-span-2 sm:h-24 lg:row-span-1">
        {image ? (
          <Image
            src={image}
            alt={casino.name}
            width={320}
            height={192}
            sizes="(min-width: 640px) 150px, 100vw"
            className="h-full w-full object-contain"
          />
        ) : (
          <span className="font-display text-lg font-extrabold text-day-ink">{casino.name}</span>
        )}
      </div>

      <div className="min-w-0">
        <h3 className="font-display text-[24px] font-extrabold leading-none [overflow-wrap:anywhere] sm:text-[28px]">{casino.name}</h3>
        <div className="lb-rt mt-1.5 flex items-center gap-2 text-sm font-semibold">
          <Stars rating={casino.rating} />
          {casino.rating.toFixed(1)}
        </div>
      </div>

      {casino.bonuses ? (
        <p className="lb-bon min-w-0 font-display text-lg font-bold leading-[1.2] [overflow-wrap:anywhere] sm:col-start-2 sm:text-xl lg:col-start-auto">{casino.bonuses}</p>
      ) : (
        <span className="hidden lg:block" aria-hidden />
      )}

      <div className="flex gap-2 sm:col-span-2 lg:col-span-1 lg:justify-end">
        <a
          href={casino.attachment.affiliate_url}
          target="_blank"
          rel="nofollow sponsored noopener"
          className="btn-p inline-flex min-h-[46px] flex-1 items-center justify-center whitespace-nowrap px-5 text-sm font-bold lg:flex-none"
        >
          {COPY.casinos.visitCasino}
        </a>
        <Link
          href={`/casinos/${casino.slug}`}
          className="btn-o-day inline-flex min-h-[46px] flex-1 items-center justify-center whitespace-nowrap px-5 text-sm font-bold lg:flex-none"
        >
          {COPY.casinos.readReview}
        </Link>
      </div>
    </li>
  )
}

/** The list the rows sit in: a hard top rule, as in the mockup. */
export const CASINO_BOARD = 'border-t-2 border-day-ink'
