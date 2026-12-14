import { createFileRoute, Link } from "@tanstack/react-router";
import { MILESTONES, PARTNERS } from "@/lib/journal-catalog";

const CONTACT_EMAIL = "support@alldayna.xyz";
const CONTACT_MAILTO = `mailto:${CONTACT_EMAIL}?subject=Partner%20deal%20for%20ALL%20DAY%20NA`;

export const Route = createFileRoute("/partners")({
  head: () => ({
    meta: [
      { title: "Partner with ALL DAY NA" },
      {
        name: "description",
        content:
          "Put one clear offer in front of people in recovery. A named ad slot, a deal code, and a monthly count of redemptions.",
      },
    ],
  }),
  component: PartnersPage,
});

const SLOTS = MILESTONES.filter((milestone) => milestone.partnerId).map((milestone) => {
  const partner = PARTNERS.find((item) => item.id === milestone.partnerId);
  return { days: milestone.days, title: milestone.title, offer: partner?.offer ?? "" };
});

function PartnersPage() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-4 px-4 py-4">
          <Link to="/" className="font-display text-xl text-fg">
            ALL DAY NA
          </Link>
          <Link to="/" className="text-sm text-muted hover:text-fg">
            Meetings
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-10">
        <p className="text-sm font-medium text-primary">For local businesses</p>
        <h1 className="mt-2 font-display text-4xl text-fg">
          One clear offer, for people in recovery.
        </h1>
        <p className="mt-4 text-muted">
          ALL DAY NA is a free app for Narcotics Anonymous meetings, a clean-time journal, and
          private sponsor chat. Members open it every day to mark a clean day. That is where your
          card sits.
        </p>

        <section className="mt-10">
          <h2 className="font-display text-2xl text-fg">Where your card shows</h2>
          <p className="mt-2 text-muted">
            Beside the journal, in a column marked <span className="text-fg">Ad</span>. Each card
            has your name, one line about the place, your offer, and a code. The card opens when a
            member reaches a clean-time goal, so the offer lands on a good day.
          </p>
          <ul className="mt-4 divide-y divide-border rounded-lg border border-border bg-surface px-4">
            {SLOTS.map((slot) => (
              <li key={slot.days} className="flex flex-wrap items-baseline justify-between gap-2 py-3">
                <span className="text-sm text-fg">{slot.title}</span>
                <span className="text-sm text-muted">Opens at {slot.days} days clean</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-muted">
            Today the offers in those slots are examples. Your business can take one.
          </p>
        </section>

        <section className="mt-10">
          <h2 className="font-display text-2xl text-fg">What it costs</h2>
          <p className="mt-2 text-muted">Pick one of two ways to pay.</p>
          <ul className="mt-3 space-y-2 text-muted">
            <li>
              <span className="text-fg">$50 to $150 a month</span> for one slot. The longer the
              clean-time goal, the fewer members see it, so the price is lower.
            </li>
            <li>
              <span className="text-fg">$2 to $5 for each redeemed code</span>. You pay only when a
              member claims the offer.
            </li>
          </ul>
          <p className="mt-3 text-sm text-muted">
            Every month we send you the number of codes claimed. No card details from members, no
            member names.
          </p>
        </section>

        <section className="mt-10">
          <h2 className="font-display text-2xl text-fg">What we will not take</h2>
          <ul className="mt-3 space-y-2 text-muted">
            <li>Treatment centers that pay for referrals. We do not sell people.</li>
            <li>Alcohol, gambling, and payday loans.</li>
            <li>Anything that promises a cure, or sells a supplement for addiction.</li>
          </ul>
          <p className="mt-3 text-sm text-muted">
            People who need treatment get the public SAMHSA list, with no paid places in it.
          </p>
        </section>

        <section className="mt-10">
          <h2 className="font-display text-2xl text-fg">How it starts</h2>
          <ol className="mt-3 space-y-2 text-muted">
            <li>1. Email us the business name and the offer you have in mind.</li>
            <li>2. We agree the slot and the price in one short email.</li>
            <li>3. You approve the card text before it goes live.</li>
            <li>4. We send the monthly count and an invoice.</li>
          </ol>
        </section>

        <section className="mt-10 rounded-xl border border-border bg-surface p-5">
          <h2 className="font-display text-2xl text-fg">Start with one slot</h2>
          <p className="mt-2 text-sm text-muted">
            The first partners in a city get a founding rate for three months. Tell us the city and
            the offer.
          </p>
          <a
            href={CONTACT_MAILTO}
            className="mt-4 inline-flex h-12 items-center justify-center rounded-lg bg-primary px-5 font-semibold text-primary-fg"
          >
            Email about a partner deal
          </a>
          <p className="mt-3 break-all text-sm text-muted">{CONTACT_EMAIL}</p>
        </section>

        <footer className="mt-12 flex flex-wrap gap-x-5 gap-y-2 border-t border-border pt-6 text-sm text-muted">
          <Link to="/" className="hover:text-fg">
            Meetings
          </Link>
          <Link to="/terms" className="hover:text-fg">
            Terms
          </Link>
          <Link to="/privacy" className="hover:text-fg">
            Privacy
          </Link>
        </footer>
      </main>
    </div>
  );
}
