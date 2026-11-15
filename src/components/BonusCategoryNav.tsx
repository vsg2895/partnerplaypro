import Link from 'next/link'
import { resolveImageUrl } from '@/lib/images'
import { COPY } from '@/constants/copy'
import type { BonusSection } from '@/lib/api'

/**
 * The catch-all heading, which this index deliberately leaves out.
 *
 * Every offer not filed under a real type lands under "Special Offers", so it
 * is not a type at all — it is the whole area, already reachable from the nav
 * and the offers page. Hidden here rather than in the admin: the admin's
 * "Shown" switch would also remove it from the menu and the sections.
 */
const CATCH_ALL_SLUG = 'special-offers'

/**
 * "Offers by type", from sites/partnerplaypro-redesign.html: the bonus types
 * set as one run of giant type, slash-separated, each with its offer count as
 * a superscript. Each name opens that type's own page.
 *
 * The counts are the SITE's — active, claimable, owned by a casino attached
 * here — resolved server-side, so a link never promises more than its page has.
 * Renders nothing when the site has no Bonus area or every type is empty.
 */
export default function BonusCategoryNav({ sections, action }: { sections: BonusSection[]; action?: React.ReactNode }) {
  const types = sections.filter((section) => section.slug !== CATCH_ALL_SLUG)
  if (types.length === 0) return null

  return (
    <nav aria-labelledby="bonus-types-heading">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id="bonus-types-heading" className="text-xs font-bold uppercase tracking-[0.14em] text-brand-soft">
          {COPY.home.bonusTypesTitle}
        </h2>
        {action}
      </div>
      <ul className="mt-[30px] font-display text-[clamp(26px,8.4vw,34px)] font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-[clamp(34px,5.6vw,76px)]" role="list">
        {types.map((section, i) => (
          <li key={section.id} className="inline">
            {/* The space after the slash is the line's only break opportunity
                between two names — without it "Cashback / Reload" is one
                unbreakable run, wider than a phone. Each name itself never
                breaks ("Reload / Bonuses"); the phone size is set so the
                longest one fits a 320px screen. */}
            {i > 0 && <><span aria-hidden className="ml-[0.18em] text-line">/</span>{' '}</>}
            <Link href={`/bonuses/${section.slug}`} className="whitespace-nowrap text-ink transition-colors hover:text-brand-soft">
              {/* The type's own icon, as in the Bonus menu. A plain <img>: next/image
                  refuses SVG. alt="" because the label names it. */}
              {section.icon_path && (
                <img src={resolveImageUrl(section.icon_path)!} alt="" width={40} height={40} className="mr-[0.2em] inline-block h-[0.62em] w-[0.62em] align-[-0.02em]" />
              )}
              {section.name}
              <sup className="ml-1 align-super text-[max(12px,0.32em)] font-bold tracking-normal text-brand-soft">
                {section.offers_count}
                <span className="sr-only"> {section.offers_count === 1 ? COPY.bonusCategory.countOne : COPY.bonusCategory.countMany}</span>
              </sup>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
