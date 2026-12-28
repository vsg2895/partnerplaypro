import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
import { getCasinos, getCasino } from '@/lib/api'
import { buildCasinoReviewSchema, buildBreadcrumbSchema, buildWebPageSchema, breadcrumbIdFor, jsonLdScript, SHARE_IMAGES } from '@/lib/seo'
import { resolveImageUrl } from '@/lib/images'
import CasinoSpecialOffers from '@/components/CasinoSpecialOffers'
import CasinoReviews from '@/components/CasinoReviews'
import { COPY } from '@/constants/copy'
import { SITE_URL } from '@/lib/config'

const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME ?? ''

/**
 * The banner's rendered width, so the browser fetches a file sized to it: the
 * full 90rem content measure on a large screen, the viewport less the page
 * gutters (16 / 24 / 32px) below it — the same frame winpalack uses.
 */
const BANNER_SIZES =
  '(min-width: 1504px) 1440px, (min-width: 1024px) calc(100vw - 4rem), (min-width: 640px) calc(100vw - 3rem), calc(100vw - 2rem)'

type Props = { params: Promise<{ slug: string }> }


/*
 * NO generateStaticParams, deliberately — this route renders on demand.
 *
 * Next classifies a dynamic route from what that function RETURNS: a non-empty
 * list builds `f` (dynamic), an EMPTY list builds a fully static route. A
 * static render then throws DYNAMIC_SERVER_USAGE, because the root layout
 * reads the session cookie for the header's account control and a static
 * render may not touch cookies — taking the whole route down with a 500 for
 * every slug, valid or not.
 *
 * Not hypothetical: that is exactly how /special-offers/[slug] broke on the
 * one site with no visible offers. It was reachable here too, because the
 * params lookup failed CLOSED to an empty list, so one API blip was enough to
 * change the build shape.
 *
 * Removing the function pins the route dynamic whatever the data does.
 * `force-dynamic` is deliberately NOT used: it would also downgrade fetchCache
 * to no-store and send every request to the API, where this leaves the
 * existing per-fetch cache and its tags exactly as they were.
 */

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  try {
    const { data: casino } = await getCasino(slug)
    const title = casino.meta_title ?? `${casino.name} Review`
    // A casino record is shared by every site, so the fallback must carry THIS
    // site's voice — otherwise all four domains ship the same description for
    // the same casino. An admin-set meta_description still wins, and is shared
    // by design; per-site overrides would need columns on the casino_site pivot.
    // An admin-entered meta_description is shared master data, so this site's
    // short signature is appended rather than the value being used verbatim —
    // otherwise filling the field in the admin would put the identical
    // description back on all four domains. No value set: fall back to the
    // site's own full line.
    const description = casino.meta_description
      ? `${casino.meta_description} ${COPY.casinos.reviewSignature}`
      : `${casino.name} — ${COPY.casinos.reviewSummary}`
    // The `title` above is the casino's own meta_title — shared master data, so
    // it is byte-identical on every domain in the network. The share card is
    // where that was most visible: six results, one headline. This site's tail
    // makes the card its own without touching the shared record.
    const shareTitle = `${title} — ${COPY.casinos.reviewTitleTail}`
    return {
      title,
      description,
      alternates: { canonical: `/casinos/${slug}` },
      openGraph: { type: 'article', url: `/casinos/${slug}`, siteName: SITE_NAME, title: shareTitle, description, images: SHARE_IMAGES },
      twitter: { card: 'summary_large_image', title: shareTitle, description, images: SHARE_IMAGES },
    }
  } catch {
    return { title: COPY.errors.notFound }
  }
}

/**
 * Resolve a TRUNCATED slug to the real one, or return null.
 *
 * Search Console reported `/casinos/7` as a 404. There is no casino "7" and
 * there never was: slugs come from the operator name via spatie/sluggable, and
 * not one of them is numeric. What does exist is `7-bit-casino` — and cutting
 * that at its first hyphen gives exactly the URL that was crawled. Email
 * clients, chat apps and some link parsers end a URL at punctuation, so a
 * hyphenated slug is the one shape that reliably arrives truncated.
 *
 * A PREFIX, and only up to the hyphen. `startsWith(fragment + '-')` means the
 * fragment has to end where a slug segment ends, so `/casinos/7` can reach
 * `7-bit-casino` but `/casinos/bit` cannot reach `bitstarz` — that would be
 * guessing at a substring rather than restoring a cut.
 *
 * EXACTLY ONE MATCH, or nothing. With `7-bit-casino` and a hypothetical
 * `7-bit-casino-vip` both present, `/casinos/7` is genuinely ambiguous and a
 * redirect would be picking one on the visitor's behalf. Ambiguity falls
 * through to the 404, which is the honest answer.
 *
 * Costs nothing on the happy path: it is only reached when `getCasino()` has
 * already failed, and `getCasinos()` is the same cached, `casinos`-tagged fetch
 * the listing and the sitemap use.
 */
async function resolveTruncatedSlug(fragment: string): Promise<string | null> {
  // A fragment that already contains a hyphen is not a cut at a segment
  // boundary — it is just a wrong slug. Bail before spending the fetch.
  if (fragment === '' || fragment.includes('-')) return null

  try {
    const { data: casinos } = await getCasinos()
    const matches = casinos.filter((c) => c.slug.startsWith(`${fragment}-`))

    return matches.length === 1 ? matches[0].slug : null
  } catch {
    // The list being unreachable must not turn a 404 into a 500.
    return null
  }
}

export default async function CasinoDetailPage({ params }: Props) {
  const { slug } = await params

  /*
   * The closing row of other casinos, STARTED HERE rather than fetched after
   * the casino itself. It never needed to wait: the row only filters the list,
   * and nothing in the request depends on the casino this page is about.
   * Awaited a dozen lines down it cost a second round trip to the API on every
   * casino page; started here it overlaps with the first one.
   *
   * `.then(…).catch(() => null)` is attached NOW, not at the await, and that is
   * the load-bearing part. The block below can leave this function through
   * `permanentRedirect()` or `notFound()` without ever reaching the await, and
   * a promise that rejects with nothing listening is an unhandled rejection.
   *
   * Unwrapping `data` belongs INSIDE the handled chain, for the same reason it
   * used to sit inside the old `.then()`. `publicFetch` returns `res.json()`
   * with no validation, so a 200 carrying `{"data": null}` is a shape this has
   * to survive: unwrapped here, `?.` below sees `null` and the row is simply
   * left out — which is what an unreachable API has always produced. Unwrapped
   * at the await instead, that response would throw out of the page.
   */
  const casinosRead = getCasinos()
    .then(({ data }) => data)
    .catch(() => null)

  let casino
  try {
    casino = (await getCasino(slug)).data
  } catch {
    /*
     * Before 404ing, try the one recoverable case: a slug truncated at a
     * hyphen. `permanentRedirect` is a 308, not a 301 — the App Router cannot
     * set an arbitrary status from a page, and 308 is the permanent redirect
     * that preserves the method. Google treats the two identically for
     * canonicalisation, so the signal is the same one a 301 would send.
     */
    const real = await resolveTruncatedSlug(slug)

    if (real !== null) permanentRedirect(`/casinos/${real}`)

    notFound()
  }

  const banner = resolveImageUrl(casino.banner_image)
  const logo = resolveImageUrl(casino.image_path)
  const pageUrl = `${SITE_URL}/casinos/${slug}`
  // Facts for the summary panel below the CTA.
  const categoryNames = (casino.categories ?? []).map((c) => c.name)
  const liveOffers = (casino.special_offers ?? []).length
  // Three more casinos for the closing band: the same cached, `casinos`-tagged
  // fetch the listing uses; unreachable, the band is simply left out.
  const others = (await casinosRead)
    ?.filter((c) => c.slug !== casino.slug)
    .slice(0, 3) ?? []
  const reviewSchema = buildCasinoReviewSchema(casino)
  const breadcrumb = buildBreadcrumbSchema(
    [
      { name: 'Home', url: SITE_URL },
      { name: 'Casinos', url: `${SITE_URL}/casinos` },
      { name: casino.name, url: pageUrl },
    ],
    pageUrl,
  )
  // One graph per page: the WebPage node anchors this URL into the site graph
  // and points at its own breadcrumb, so the review and the trail are read as
  // parts of one page rather than three unrelated blocks.
  const graph = [
    buildWebPageSchema({
      name: `${casino.name} Review`,
      url: pageUrl,
      // Same composition as the <meta> description in generateMetadata. Passing
      // the raw shared `meta_description` here put an identical WebPage
      // description on all six domains for the same casino.
      description: casino.meta_description
        ? `${casino.meta_description} ${COPY.casinos.reviewSignature}`
        : `${casino.name} — ${COPY.casinos.reviewSummary}`,
      breadcrumbId: breadcrumbIdFor(pageUrl),
      dateModified: casino.updated_at,
    }),
    breadcrumb,
    reviewSchema,
  ]

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(graph) }} />

      <main>
        <div className="mx-auto max-w-[94rem] px-4 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="flex flex-wrap gap-2 pt-[22px] text-[13px] text-muted">
            <Link href="/" className="inline-block -mx-1 px-1 py-3 -my-3 hover:text-brand-soft">Home</Link>/
            <Link href="/casinos" className="inline-block -mx-1 px-1 py-3 -my-3 hover:text-brand-soft">Casinos</Link>/
            <span className="font-semibold text-ink">{casino.name}</span>
          </nav>

          {/* The banner as on winpalack: the artwork whole in a 16:5 frame,
              straight under the breadcrumb. Nothing at all without artwork.
              `preload` + `fetchPriority`, not `priority`: in Next 16 `priority`
              emits the preload at the browser's default Low priority. */}
          {banner && (
            <div className="relative mt-6 aspect-[16/5] overflow-hidden rounded-2xl bg-paper">
              <Image src={banner} alt={`${casino.name} banner`} fill className="object-contain object-center" sizes={BANNER_SIZES} preload fetchPriority="high" />
            </div>
          )}

          {/* The ID block: who it is on the left, the score and the CTA on the
              right. */}
          <header className="grid gap-5 py-8 lg:grid-cols-2 lg:items-center lg:gap-8 lg:py-10">
            <div>
              <div className="flex flex-col items-start gap-[18px] sm:flex-row sm:items-center">
                {logo && (
                  <span className="flex h-24 w-[120px] shrink-0 items-center justify-center overflow-hidden rounded-[20px] bg-white p-2">
                    <Image src={logo} alt={`${casino.name} logo`} width={240} height={192} sizes="120px" className="h-full w-full object-contain" />
                  </span>
                )}
                <div className="min-w-0">
                  <h1 className="font-display text-[40px] font-extrabold leading-[0.92] text-ink [overflow-wrap:anywhere] sm:text-[clamp(40px,5.6vw,72px)]">{casino.name}</h1>
                  <p className="mt-2.5 flex items-center gap-2 font-semibold text-muted">
                    <span className="tracking-[1px] text-gold" role="img" aria-label={`Rated ${casino.rating} out of 5`}>
                      {'★'.repeat(casino.rating)}<span className="text-line-soft">{'★'.repeat(5 - casino.rating)}</span>
                    </span>
                    {casino.rating.toFixed(1)}
                  </p>
                </div>
              </div>
              {casino.bonuses && (
                <p className="font-display mt-5 text-[26px] font-bold leading-[1.15] text-brand-soft [overflow-wrap:anywhere]">{casino.bonuses}</p>
              )}
            </div>

            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-5 rounded-[22px] border border-line bg-paper px-[22px] py-5">
                <p className="font-display text-[52px] font-extrabold leading-[0.9] text-brand-soft sm:text-[64px]">{casino.rating.toFixed(1)}</p>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted">{COPY.casinos.rating} · {casino.rating} out of 5</p>
                  <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Scored on" role="list">
                    <li className="rounded-full bg-brand-btn px-2.5 py-[5px] text-[13px] font-semibold text-white">Bonus fairness</li>
                    <li className="rounded-full bg-accent px-2.5 py-[5px] text-[13px] font-semibold text-accent-ink">Payout reliability</li>
                    <li className="rounded-full bg-lilac px-2.5 py-[5px] text-[13px] font-semibold text-lilac-ink">Support quality</li>
                  </ul>
                </div>
              </div>
              <a href={casino.attachment.affiliate_url} target="_blank" rel="nofollow sponsored noopener" className="btn-p inline-flex min-h-12 items-center justify-center self-start whitespace-nowrap px-8 text-[15px] font-bold">
                {COPY.casinos.visitCasino}
              </a>
            </div>
          </header>
        </div>

        {/* The review, on a light band. */}
        <section className="bg-day py-14 text-day-ink">
          <div className="mx-auto max-w-[94rem] px-4 sm:px-6 lg:px-8">
            <h2 className="font-display text-[30px] font-extrabold leading-none sm:text-[clamp(30px,4vw,48px)]">
              {casino.name} {COPY.casinos.glanceHeadingTail}
            </h2>
            {/* Every fact is conditional: a casino with no offers or no
                categories simply shows fewer. */}
            <dl className="mt-5 grid grid-cols-1 border-t-2 border-day-ink sm:grid-cols-3">
              <div className="border-b border-day-line px-1 py-[22px]">
                <dt className="text-xs font-bold uppercase tracking-[0.12em] text-day-muted">{COPY.casinos.rating}</dt>
                <dd className="font-display mt-1.5 text-2xl font-bold">{casino.rating} out of 5</dd>
              </div>
              {liveOffers > 0 && (
                <div className="border-b border-day-line px-1 py-[22px] sm:border-l sm:pl-[22px]">
                  <dt className="text-xs font-bold uppercase tracking-[0.12em] text-day-muted">Offers listed</dt>
                  <dd className="font-display mt-1.5 text-2xl font-bold">{liveOffers} {liveOffers === 1 ? 'offer' : 'offers'} on this page</dd>
                </div>
              )}
              {categoryNames.length > 0 && (
                <div className="border-b border-day-line px-1 py-[22px] sm:border-l sm:pl-[22px]">
                  <dt className="text-xs font-bold uppercase tracking-[0.12em] text-day-muted">Listed under</dt>
                  <dd className="font-display mt-1.5 text-xl font-bold leading-snug">{categoryNames.join(', ')}</dd>
                </div>
              )}
            </dl>

            {casino.description && (
              <>
                <h2 className="font-display mt-11 text-[28px] font-extrabold leading-none sm:text-[clamp(28px,3.4vw,40px)]">Full review</h2>
                <div className="prose prose-day mt-5 max-w-[70ch] text-lg leading-[1.8]" dangerouslySetInnerHTML={{ __html: casino.description }} />
              </>
            )}

            {casino.categories && casino.categories.length > 0 && (
              <ul className="mt-6 flex flex-wrap gap-2" role="list">
                {casino.categories.map((c) => (
                  <li key={c.id}>
                    <Link href={`/categories/${c.slug}`} className="inline-flex min-h-11 items-center rounded-full border-[1.5px] border-day-line bg-white px-3.5 text-sm font-semibold text-day-ink transition-colors hover:border-brand-dark hover:text-brand-dark">{c.name}</Link>
                  </li>
                ))}
              </ul>
            )}

            <CasinoSpecialOffers offers={casino.special_offers ?? []} logo={logo} />

            <div className="mt-8 flex flex-wrap items-center justify-between gap-5 rounded-[26px] bg-brand-btn p-8 text-white">
              <div>
                <p className="font-display text-[28px] font-extrabold leading-none sm:text-[clamp(28px,3.6vw,44px)]">Ready to play at {casino.name}?</p>
                <p className="mt-2 text-white">18+ · T&amp;Cs apply. Read the bonus terms before you deposit.</p>
              </div>
              <a href={casino.attachment.affiliate_url} target="_blank" rel="nofollow sponsored noopener" className="inline-flex min-h-12 items-center justify-center whitespace-nowrap rounded-full bg-white px-8 text-[15px] font-bold text-brand-dark transition-colors hover:bg-cream hover:text-white">
                {COPY.casinos.visitCasino}
              </a>
            </div>
          </div>
        </section>

        <section className="py-14">
          <div className="mx-auto max-w-[94rem] px-4 sm:px-6 lg:px-8">
            {/* Renders nothing at all until this site's "Visitor reviews"
                switch is on in the admin — the component gates itself on the
                endpoint's 404, so no per-site conditional is needed here. */}
            <div className="peer empty:hidden [&>*:first-child]:mt-0">
              <CasinoReviews casinoSlug={casino.slug} casinoName={casino.name} />
            </div>

            {others.length > 0 && (
              <div className="mt-14 peer-empty:mt-0">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <h2 className="font-display text-[30px] font-extrabold leading-none text-ink sm:text-[clamp(30px,4vw,48px)]">More top-rated casinos</h2>
                  <Link href="/casinos" className="inline-flex min-h-11 items-center font-bold text-brand-soft hover:text-ink">See all →</Link>
                </div>
                <ul className="mt-[22px] grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" role="list">
                  {others.map((c) => {
                    const otherLogo = resolveImageUrl(c.image_path ?? c.banner_image)
                    return (
                      <li key={c.id}>
                        <Link href={`/casinos/${c.slug}`} className="of-card flex h-full flex-col gap-2 rounded-[22px] p-5">
                          <span className="of-type self-start rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.1em]">Top-rated</span>
                          <span className="mt-1.5 flex items-center gap-3">
                            <span aria-hidden className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white p-1.5">
                              {otherLogo && <Image src={otherLogo} alt="" width={128} height={128} sizes="64px" className="h-full w-full object-contain" />}
                            </span>
                            <span className="min-w-0">
                              <span className="of-sub block text-[13px]">{COPY.casinos.rating} {c.rating.toFixed(1)}</span>
                              <span className="block text-[17px] font-bold leading-[1.2]">{c.name}</span>
                            </span>
                          </span>
                          {c.bonuses && <span className="font-display mt-1.5 text-[21px] font-bold leading-[1.2] [overflow-wrap:anywhere]">{c.bonuses}</span>}
                          <span className="mt-auto pt-2.5 text-sm font-bold">{COPY.casinos.readReview} →</span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </div>
        </section>
      </main>
    </>
  )
}
