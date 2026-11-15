import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { getBonusArea, getCategories, getCategory, getSpecialOffers } from '@/lib/api'
import type { BonusSection } from '@/lib/api'
import { buildItemListSchema, buildWebPageSchema, jsonLdScript, buildFaqSchema, SHARE_IMAGES } from '@/lib/seo'
import { COPY } from '@/constants/copy'
import { FAQ_ITEMS } from '@/constants/faq'
import CasinoCard, { CASINO_BOARD } from '@/components/CasinoCard'
import BonusCategoryNav from '@/components/BonusCategoryNav'
import BonusTabs from '@/components/BonusTabs'
import CategoryNav from '@/components/CategoryNav'
import FaqChat from '@/components/FaqChat'
import SpecialOfferCard, { OFFER_GRID } from '@/components/SpecialOfferCard'
import type { Category } from '@shared/types/category'
import type { CasinoWithAttachment } from '@shared/types/casino'
import type { SpecialOffer } from '@shared/types/specialOffer'
import { SITE_URL } from '@/lib/config'
import { casinosHeading } from '@/lib/categories'

/** Offers shown per bonus type in the home page's Bonuses section — one row. */
const HOME_BONUSES_PER_CATEGORY = 3

/**
 * The three things every casino is scored on, as the hero's pillars — the same
 * three COPY.site.description and the first FAQ answer name.
 */
const PILLARS = [
  { title: 'Bonus fairness', text: 'Every term readable before you deposit.', tone: 'bg-brand-btn text-white', path: 'M3 8h18v13H3z M12 8v13 M3 12h18 M12 8c-2-4-6-4-6-1s6 1 6 1zm0 0c2-4 6-4 6-1s-6 1-6 1z' },
  { title: 'Payout reliability', text: 'Real withdrawals, timed to the wallet.', tone: 'bg-accent text-accent-ink lg:ml-7', path: 'M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16z M12 9v4l2.5 2 M10 2h4' },
  { title: 'Support quality', text: 'Live chat tested at peak hours.', tone: 'bg-lilac text-lilac-ink lg:ml-14', path: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z' },
] as const

// "play fair back": the highlight in pink, its last word underlined, as in the mockup.
const HIGHLIGHT_WORDS = COPY.home.heroHighlight.split(' ')
const HIGHLIGHT_HEAD = HIGHLIGHT_WORDS.slice(0, -1).join(' ')
const HIGHLIGHT_LAST = HIGHLIGHT_WORDS[HIGHLIGHT_WORDS.length - 1]

const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME ?? ''
const YEAR = new Date().getFullYear()

type Props = { searchParams: Promise<{ category?: string; page?: string }> }

// Resolve the selected category (default = first/highest-priority) for the home casinos section.
async function resolveCategory(searchParams: Props['searchParams']) {
  const sp = await searchParams
  const categories = (await getCategories()).data
  const selected =
    sp.category && categories.some((c) => c.slug === sp.category) ? sp.category : categories[0]?.slug
  return { categories: categories as Category[], selected }
}

export async function generateMetadata(): Promise<Metadata> {
  const title = `${COPY.home.homeTitle} ${YEAR} | ${SITE_NAME}`
  const description = COPY.home.metaDescription
  return {
    title,
    description,
    alternates: { canonical: '/' },
    openGraph: { type: 'website', url: '/', siteName: SITE_NAME, title, description, images: SHARE_IMAGES },
    twitter: { card: 'summary_large_image', title, description, images: SHARE_IMAGES },
  }
}

export default async function HomePage({ searchParams }: Props) {
  /*
   * THE HOME PAGE HAS ONE PAGE, so `?page=2` is a page past the end.
   *
   * Nothing here is paginated (the full list is /casinos), yet `/?page=2` and
   * every other number a crawler guessed answered 200 with the whole home page
   * and an `index` robots tag: a duplicate of `/` at a URL of its own. A 404
   * says it is not a page at all, the rule every paginated listing here applies
   * past its last page. `?page=1` never reaches this: proxy.ts 301s it to `/`.
   */
  if (Math.max(1, Number((await searchParams).page) || 1) > 1) notFound()

  const { categories, selected } = await resolveCategory(searchParams)

  const [categoryRes, offersRes, anyOffersRes, bonusRes] = await Promise.allSettled([
    selected ? getCategory(selected) : Promise.resolve(null),
    getSpecialOffers(selected, 6),
    // Site-wide, unfiltered, limit 1 — just "does a visible offer exist at all?".
    // Runs alongside the others, so it costs no extra round-trip of latency, and
    // the public endpoint already excludes offers whose visibility is off.
    getSpecialOffers(undefined, 1),
    // The bonus TYPES: the chip row under the hero AND the per-type Bonuses
    // section further down, so each type brings its first
    // HOME_BONUSES_PER_CATEGORY offers (one full row of the three-up grid).
    // The chips only read names, marks and counts, which the server counts
    // over the unlimited set. allSettled means a site without the Bonus area
    // renders neither, and falls back to the plain Special offers grid.
    getBonusArea(HOME_BONUSES_PER_CATEGORY),
  ])

  // Empty when the site does not publish the Bonus area, or when the
  // request failed — the strip renders nothing either way.
  const bonusSections: BonusSection[] = bonusRes.status === 'fulfilled' ? bonusRes.value : []

  const catData =
    categoryRes.status === 'fulfilled' && categoryRes.value ? categoryRes.value.data : null
  const casinos: CasinoWithAttachment[] = catData?.casinos ?? []
  const activeCategory = catData?.category ?? null
  // "See More" is only an affordance when there is actually more: compare the
  // category's full count against the rows this page received, rather than
  // hard-coding the page size on both sides where the two could drift apart.
  const hasMoreCasinos = (catData?.meta?.total ?? 0) > casinos.length
  // Offers are already scoped to the selected category and capped by the backend (?category=&limit=).
  const topOffers: SpecialOffer[] = offersRes.status === 'fulfilled' ? offersRes.value.data : []

  // Whether ANY special offer is visible on this site. Drives the hero CTA:
  // a button leading to an empty page is worse than no button. On a failed
  // request this stays false, so the CTA hides rather than promising content
  // that may not be there.
  const anyOffersVisible: boolean =
    anyOffersRes.status === 'fulfilled' && anyOffersRes.value.data.length > 0

  // Organization schema is emitted site-wide from the root layout; the home
  // page only adds its page-specific ItemList of top casinos.
  //
  // The list is the SELECTED category, not the whole catalogue, so it is named
  // and addressed as that category — it previously claimed the generic name
  // "Top Casinos at <brand>" and pointed at /casinos, describing neither the
  // rows below it nor a URL that renders them.
  const listSchema = buildItemListSchema(
    activeCategory ? `${activeCategory.name} — ${COPY.home.topCasinosTitle}` : COPY.home.topCasinosTitle,
    selected ? `${SITE_URL}/categories/${selected}` : `${SITE_URL}/casinos`,
    casinos.map((c, i) => ({ position: i + 1, name: c.name, url: `${SITE_URL}/casinos/${c.slug}` })),
  )

  const graph = [
    buildWebPageSchema({
      // Mirrors the actual <title>. The previous "Best Online Casinos <year>"
      // was generic boilerplate shipped identically by the sibling domains and
      // matched neither this page's title nor its H1.
      name: `${COPY.home.homeTitle} ${YEAR}`,
      url: SITE_URL,
      description: COPY.home.metaDescription,
    }),
    listSchema,
    // Same array the section below renders — markup-only FAQ is a violation.
    buildFaqSchema(SITE_URL, FAQ_ITEMS),
  ]

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(graph) }} />

      <main>
        {/* Hero: the claim on the left, the three fair-play pillars on the
            right, then a ticker of the casinos on the board. */}
        <section>
          <div className="mx-auto grid max-w-[1200px] items-end gap-12 px-4 pb-14 pt-12 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:pt-[72px]">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-brand/15 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-brand-soft">
                <span aria-hidden className="h-[7px] w-[7px] rounded-full bg-brand" />
                {COPY.home.heroEyebrow}
              </p>
              <h1 className="font-display mt-[22px] text-[46px] font-extrabold leading-[0.92] text-balance text-ink sm:text-[clamp(46px,7.4vw,104px)]">
                {COPY.home.heroHeadline}{' '}
                <span className="text-brand-soft">{HIGHLIGHT_HEAD}</span>{' '}
                <span className="ul-mark">{HIGHLIGHT_LAST}.</span>
              </h1>
              <p className="mt-[26px] max-w-[540px] text-lg text-muted">{COPY.home.heroSubtitle}</p>
              <div className="mt-[30px] flex flex-wrap gap-3">
                <Link href="/casinos" className="btn-p inline-flex min-h-12 items-center justify-center whitespace-nowrap px-6 text-[15px] font-bold">
                  {COPY.home.featuredCasinos}
                </Link>
                {/* Only when a visible offer exists: a button to an empty page
                    is worse than no button. */}
                {anyOffersVisible && (
                  <Link href="/special-offers" className="btn-o inline-flex min-h-12 items-center justify-center whitespace-nowrap px-6 text-[15px] font-bold">
                    {COPY.home.specialOffers}
                  </Link>
                )}
              </div>
            </div>

            <ul className="flex flex-col gap-3" aria-label="What we score" role="list">
              {PILLARS.map((pillar) => (
                <li key={pillar.title} className={`grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-[22px] px-6 py-[22px] ${pillar.tone}`}>
                  <span aria-hidden className="grid h-[50px] w-[50px] place-items-center rounded-[14px] bg-[rgba(19,18,20,0.15)]">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d={pillar.path} /></svg>
                  </span>
                  <span>
                    <b className="font-display block text-[22px] font-extrabold leading-[1.1]">{pillar.title}</b>
                    <span className="text-sm">{pillar.text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Decorative: the names are on the board just below. Repeated once
              so the strip can loop. */}
          {casinos.length > 0 && (
            <div className="ticker overflow-hidden whitespace-nowrap border-y border-line" aria-hidden>
              <div className="ticker-track py-4 font-display text-[22px] font-bold text-muted">
                {[...casinos, ...casinos].map((c, i) => <span key={`${c.id}-${i}`}>{c.name}</span>)}
              </div>
            </div>
          )}
        </section>

        {/* The leaderboard, on a light band. */}
        <section className="bg-day py-[72px] text-day-ink" aria-labelledby="top-casinos-heading">
          <div className="mx-auto max-w-[1200px] px-4">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-dark">Leaderboard</p>
            <h2 id="top-casinos-heading" className="font-display mt-2.5 text-[34px] font-extrabold leading-[0.95] sm:text-[clamp(34px,5vw,64px)]">{COPY.home.topCasinosTitle}</h2>
            <p className="mt-3 max-w-[520px] text-day-muted">{COPY.home.topCasinosSubtitle}</p>

            {categories.length > 0 && selected && (
              <div className="mt-[26px]"><CategoryNav categories={categories} selected={selected} /></div>
            )}

            {casinos.length === 0 ? (
              <p className="mt-6 text-day-muted">{COPY.casinos.noResults}</p>
            ) : (
              <ol className={`mt-6 ${CASINO_BOARD}`}>
                {casinos.map((casino, i) => <CasinoCard key={casino.id} casino={casino} rank={i + 1} />)}
              </ol>
            )}

            {activeCategory && hasMoreCasinos && (
              <div className="mt-[26px]">
                <Link href={`/categories/${selected}`} aria-label={`See more casinos — ${casinosHeading(activeCategory.name)}`} className="btn-o-day inline-flex min-h-12 items-center px-6 text-[15px] font-bold">
                  See more casinos →
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* Offers by type: the giant type index, then the offers themselves on
            pill tabs — both from the same getBonusArea payload as the header and
            footer menus. A site without the Bonus area keeps the flat grid. */}
        {bonusSections.length > 0 ? (
          <section className="py-[72px]" aria-labelledby="bonus-heading">
            <div className="mx-auto max-w-[1200px] px-4">
              <BonusCategoryNav
                sections={bonusSections}
                action={<Link href="/special-offers" className="inline-flex min-h-11 items-center font-bold text-brand-soft hover:text-ink">{COPY.home.viewAll} bonuses →</Link>}
              />
              <h2 id="bonus-heading" className="sr-only">{COPY.home.bonus}</h2>
              <BonusTabs sections={bonusSections} />
            </div>
          </section>
        ) : topOffers.length > 0 && (
          <section className="py-[72px]" aria-labelledby="offers-heading">
            <div className="mx-auto max-w-[1200px] px-4">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <h2 id="offers-heading" className="font-display text-[34px] font-extrabold leading-[0.95] text-ink sm:text-[clamp(34px,5vw,64px)]">{COPY.home.specialOffers}</h2>
                <Link href="/special-offers" aria-label="See all special offers" className="inline-flex min-h-11 items-center font-bold text-brand-soft hover:text-ink">{COPY.home.viewAll} →</Link>
              </div>
              <div className={`mt-[26px] ${OFFER_GRID}`}>
                {topOffers.map((offer) => <SpecialOfferCard key={offer.id} offer={offer} />)}
              </div>
            </div>
          </section>
        )}

        {/* FAQ as a support chat — rendered visibly because FAQPage structured
            data requires it, from the same FAQ_ITEMS array the schema uses. */}
        <section className="bg-day pb-14 pt-[72px] text-day-ink" aria-labelledby="faq-heading">
          <div className="mx-auto max-w-[1200px] px-4">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-dark">FAQ · Ask support</p>
            <h2 id="faq-heading" className="font-display mt-2.5 text-[34px] font-extrabold leading-[0.95] sm:text-[clamp(34px,5vw,64px)]">{COPY.home.faqTitle}</h2>
            <FaqChat items={FAQ_ITEMS} siteName={SITE_NAME || 'PartnerPlayPro'} />
          </div>
        </section>
      </main>
    </>
  )
}
