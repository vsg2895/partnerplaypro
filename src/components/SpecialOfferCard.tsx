import Image from 'next/image'
import Link from 'next/link'
import { resolveImageUrl } from '@/lib/images'
import type { SpecialOffer } from '@shared/types/specialOffer'

/** Up to two initials, for a casino with no logo artwork. */
function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

/**
 * An offer card on the dark ground, from sites/partnerplaypro-redesign.html:
 * the bonus type as a tag, whose offer it is beside the casino's logo, the
 * amount, and the actions. It turns pink under the pointer or keyboard focus
 * (`.of-card` in globals.css carries the colours).
 *
 * `logo` lets a casino page pass its own logo: the offers it lists arrive
 * without their casino attached, and every one of them is that casino's.
 */
/**
 * `cta` renames the card's call to action for ONE caller — the offer page's
 * "More offers" list, which passes the admin's `more_card_cta`. Everywhere
 * else the card keeps its own word, because that key belongs to that section.
 */
export default function SpecialOfferCard({ offer, logo: logoOverride, cta }: { offer: SpecialOffer; logo?: string | null; cta?: string }) {
  const logo = logoOverride ?? resolveImageUrl(offer.casino?.image_path ?? offer.image_path)
  // EVERY bonus type carries a Claim. It used to be the Special Offers type
  // alone, which meant a Free Spins or Cashback bonus with a perfectly good
  // link rendered no way to take it. Where the button GOES is decided below:
  // the offer's own link when it has one, else the offer's page, where the
  // terms and the operator are.
  const claimable = true

  return (
    <article className="of-card relative flex flex-col gap-2 overflow-hidden rounded-[22px] p-5">
      {offer.bonus_category_name && (
        <span className="of-type self-start rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.1em]">
          {offer.bonus_category_name}
        </span>
      )}
      <div className="mt-1.5 flex items-center gap-3">
        <span aria-hidden className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white p-1.5 text-sm font-extrabold text-day-ink">
          {logo ? (
            <Image src={logo} alt="" width={128} height={128} sizes="64px" className="h-full w-full object-contain" />
          ) : (
            initials(offer.casino?.name ?? offer.title)
          )}
        </span>
        <div className="min-w-0">
          {/* WHOSE bonus this is, above its name: the first thing someone
              comparing offers needs. Only when the casino is loaded. */}
          {offer.casino?.name && <p className="of-sub text-[13px]">{offer.casino.name}</p>}
          <h3 className="text-[17px] font-bold leading-[1.2] [overflow-wrap:anywhere]">
            <Link href={`/special-offers/${offer.slug}`} className="after:absolute after:inset-0 after:content-['']">
              {offer.title}
            </Link>
          </h3>
        </div>
      </div>
      {offer.bonuses && <p className="mt-1.5 font-display text-[21px] font-bold leading-[1.2] [overflow-wrap:anywhere]">{offer.bonuses}</p>}
      <span className="text-[13px] text-gold" role="img" aria-label={`Rated ${offer.rating} out of 5`}>
        {'★'.repeat(offer.rating)}
        <span className="opacity-30">{'★'.repeat(5 - offer.rating)}</span>
      </span>
      {/*
        * Claim is on EVERY bonus type now. Where it goes depends on the offer:
        *
        *   has a link →  Details · Claim → the operator
        *   no link    →  Claim alone, leading to the offer's own
        *                              page, where the terms and the operator are.
                *
        * Above the card-wide link (`relative z-10`), so each button is its own
        * target rather than the stretched title link underneath.
        */}
      <div className="relative z-10 mt-auto flex gap-2 pt-3">
        {!(claimable && !offer.affiliate_url) && (
          <Link href={`/special-offers/${offer.slug}`} className="btn-o inline-flex min-h-11 flex-1 items-center justify-center px-3 text-sm font-bold">
            Details
          </Link>
        )}
        {claimable && (
          offer.affiliate_url ? (
            <a href={offer.affiliate_url} target="_blank" rel="nofollow sponsored noopener" data-offer-id={offer.id} className="btn-p inline-flex min-h-11 flex-1 items-center justify-center px-3 text-sm font-bold">
              {cta ?? 'Claim'}
            </a>
          ) : (
            <Link href={`/special-offers/${offer.slug}`} className="btn-p inline-flex min-h-11 flex-1 items-center justify-center px-3 text-sm font-bold">
              {cta ?? 'Claim'}
            </Link>
          )
        )}
      </div>
    </article>
  )
}

/** Grid for offer cards: three across, two on a tablet, one on a phone. */
export const OFFER_GRID = 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3'
