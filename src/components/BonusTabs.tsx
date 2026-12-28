import Link from 'next/link'
import { COPY } from '@/constants/copy'
import SpecialOfferCard, { OFFER_GRID } from '@/components/SpecialOfferCard'
import type { BonusSection } from '@/lib/api'

/**
 * The home page's Bonuses, from sites/partnerplaypro-redesign.html: a row of
 * pill tabs, one per bonus type, over that type's offer cards.
 *
 * CSS-only tabs — radio inputs, no client JavaScript — so EVERY type's offers
 * are in the server HTML, where crawlers read them; only the checked panel is
 * displayed. The rules tying each radio to its panel are generated, because the
 * number of types comes from the admin.
 *
 * Each panel keeps the `#bonus-<slug>` anchor every site's home page exposes,
 * and a link to one OPENS it (until a tab is picked — see `anchored`).
 */
export default function BonusTabs({ sections }: { sections: BonusSection[] }) {
  if (sections.length === 0) return null

  // An anchored panel (/#bonus-<slug>) is shown only while the tabs are still
  // untouched — first tab checked. Once a visitor picks a tab, the radios rule
  // again; and while the anchor rules, its tab is the one drawn as selected.
  const anchored = '.pp-bonus:has(#bt-0:checked):has([data-bt]:target)'
  const rules = [
    ...sections.map((_, i) => `.pp-bonus:has(#bt-${i}:checked) [data-bt="${i}"]{display:block}`),
    `${anchored} [data-bt]{display:none!important}`,
    `${anchored} [data-bt]:target{display:block!important}`,
    `${anchored}:not(:has([data-bt="0"]:target)) label[for="bt-0"]{background:transparent;color:var(--color-muted);border-color:var(--color-line)}`,
    ...sections.map((_, i) => `.pp-bonus:has(#bt-0:checked):has([data-bt="${i}"]:target) label[for="bt-${i}"]{background:var(--color-ink);color:var(--color-cream);border-color:var(--color-ink)}`),
  ].join('')

  return (
    <div className="pp-bonus mt-[22px]">
      <style>{rules}</style>
      <fieldset className="min-w-0">
        <legend className="sr-only">Bonus types</legend>
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          {sections.map((section, i) => (
            <span key={section.id} className="relative shrink-0">
              <input type="radio" name="bonus-tabs" id={`bt-${i}`} defaultChecked={i === 0} className="peer sr-only" />
              <label
                htmlFor={`bt-${i}`}
                className="flex min-h-[42px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border-[1.5px] border-line px-4 text-sm font-semibold text-muted transition-colors hover:text-ink peer-checked:border-ink peer-checked:bg-ink peer-checked:text-cream peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent"
              >
                {section.name}
                <span className="text-xs opacity-70">{section.offers_count}<span className="sr-only"> offers in total</span></span>
              </label>
            </span>
          ))}
        </div>
      </fieldset>

      {sections.map((section, i) => (
        <div key={section.id} id={`bonus-${section.slug}`} data-bt={i} className="hidden scroll-mt-24">
          <h3 className="sr-only">{section.name}</h3>
          {section.description && <p className="mt-[22px] text-sm text-muted">{section.description}</p>}
          <div className={`mt-[22px] ${OFFER_GRID}`}>
            {section.offers.map((offer) => <SpecialOfferCard key={offer.id} offer={offer} />)}
          </div>
          <Link
            href={`/bonuses/${section.slug}`}
            aria-label={`${COPY.home.seeMore} — ${section.name}`}
            className="btn-o mt-6 inline-flex min-h-12 items-center px-6 text-[15px] font-bold"
          >
            {COPY.home.seeMore} →
          </Link>
        </div>
      ))}
    </div>
  )
}
