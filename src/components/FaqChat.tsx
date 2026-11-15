/**
 * The home page FAQ as a support chat, from sites/partnerplaypro-redesign.html:
 * each question a bubble from "You", each answer a bubble from the site.
 *
 * Every question and answer is rendered, in order — the page emits FAQPage
 * structured data from the same items, and Google requires the answers to be
 * on the page. (The mockup revealed the later questions on click; showing them
 * all keeps the content in the HTML without any client script.)
 */
export default function FaqChat({ items, siteName }: { items: ReadonlyArray<{ question: string; answer: string }>; siteName: string }) {
  if (items.length === 0) return null

  return (
    <div className="mt-[30px] flex max-w-[860px] flex-col gap-3.5">
    <dl className="flex flex-col gap-3.5">
      {items.map((item) => (
        <div key={item.question} className="contents">
          <dt className="flex max-w-full flex-row-reverse items-end gap-3 self-end sm:max-w-[88%]">
            <span aria-hidden className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-full bg-day-2 font-display text-[13px] font-extrabold text-day-muted">You</span>
            <span className="rounded-[22px] rounded-br-md bg-day-ink px-[18px] py-3.5 font-semibold leading-[1.6] text-white">{item.question}</span>
          </dt>
          <dd className="flex max-w-full items-end gap-3 sm:max-w-[88%]">
            <span aria-hidden className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-full bg-brand-btn font-display text-[15px] font-extrabold text-white">P</span>
            <span className="rounded-[22px] rounded-bl-md border border-day-line bg-white px-[18px] py-3.5 leading-[1.6] text-day-muted">
              <b className="mb-1 block text-[13px] text-day-ink">{siteName}</b>
              {item.answer}
            </span>
          </dd>
        </div>
      ))}
    </dl>
      <div aria-hidden className="typing inline-flex items-center gap-[5px] self-start rounded-[22px] border border-day-line bg-white px-[18px] py-3.5 ml-[50px]">
        <i /><i /><i />
      </div>
    </div>
  )
}
