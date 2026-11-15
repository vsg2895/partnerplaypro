'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { resolveImageUrl } from '@/lib/images'
import { COPY } from '@/constants/copy'
import type { SpecialOffer } from '@shared/types/specialOffer'

const PER_PAGE = 4

/**
 * "Offers From This Casino" on the casino page, from
 * sites/partnerplaypro-redesign.html: leaderboard-style rows on the light band
 * — the casino's logo, the bonus type, the offer and its amount, then a link to
 * the offer page — paged four at a time.
 *
 * `logo` is the casino's own: the offers listed here arrive without their
 * casino attached, and every one of them is this casino's.
 */
export default function CasinoSpecialOffers({ offers, logo }: { offers: SpecialOffer[]; logo?: string | null }) {
  const [page, setPage] = useState(0)

  const list = Array.isArray(offers) ? offers : []
  const total = list.length
  if (total === 0) return null

  const pageCount = Math.ceil(total / PER_PAGE)
  const start = page * PER_PAGE
  const visible = list.slice(start, start + PER_PAGE)
  const arrow = 'grid h-11 w-11 shrink-0 place-items-center rounded-full border-[1.5px] border-day-line text-day-muted transition-colors hover:border-day-ink hover:text-day-ink disabled:opacity-40 disabled:hover:border-day-line disabled:hover:text-day-muted'

  return (
    <section className="mt-11">
      <div className="flex items-center justify-between gap-4">
        <h2 className="min-w-0 font-display text-[28px] font-extrabold leading-none text-day-ink sm:text-[clamp(28px,3.4vw,40px)]">
          {COPY.casinos.offersHeading} <span className="font-sans text-lg font-semibold text-day-muted">({total})</span>
        </h2>
        {pageCount > 1 && (
          <div className="flex shrink-0 items-center gap-2">
            <button type="button" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} aria-label="Previous offers" className={arrow}>
              ←
            </button>
            {/* One word, so it never stacks between the arrows. */}
            <span className="whitespace-nowrap text-sm tabular-nums text-day-muted">{page + 1} / {pageCount}</span>
            <button type="button" onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))} disabled={page === pageCount - 1} aria-label="More offers" className={arrow}>
              →
            </button>
          </div>
        )}
      </div>

      <ul className="mt-5 border-t-2 border-day-ink" role="list">
        {visible.map((offer) => {
          const thumb = logo ?? resolveImageUrl(offer.image_path ?? offer.banner_image)
          return (
            <li key={offer.id} className="lb-row grid grid-cols-[96px_minmax(0,1fr)] items-center gap-x-5 gap-y-3.5 px-4 py-[18px] sm:grid-cols-[150px_minmax(0,1fr)_auto]">
              <span aria-hidden className="lb-logo flex h-20 items-center justify-center overflow-hidden rounded-[18px] border border-day-line bg-white p-2 sm:h-24">
                {thumb && <Image src={thumb} alt="" width={240} height={192} sizes="150px" className="h-full w-full object-contain" />}
              </span>
              <span className="min-w-0">
                {/* The bonus TYPE, as the editor named it. Only when filed under one. */}
                {offer.bonus_category_name && (
                  <span className="lb-bon block text-xs font-bold uppercase tracking-[0.14em]">{offer.bonus_category_name}</span>
                )}
                <span className="mt-1.5 block font-display text-[22px] font-extrabold leading-none [overflow-wrap:anywhere] sm:text-[28px]">{offer.title}</span>
                {offer.bonuses && <span className="lb-rt mt-1.5 block text-sm font-semibold">{offer.bonuses}</span>}
              </span>
              <Link href={`/special-offers/${offer.slug}`} className="btn-p col-span-2 inline-flex min-h-[46px] items-center justify-center whitespace-nowrap px-5 text-sm font-bold sm:col-span-1">
                View offer →
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
