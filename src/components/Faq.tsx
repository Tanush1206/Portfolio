import { useState } from 'react';
import { personalInfo } from '../data/personal';
import { Kicker, Reveal } from './ui';

// ─────────────────────────────────────────────────────────────────────
// FAQ
//
// An agency site uses this to pre-empt sales questions. A portfolio should
// pre-empt the recruiter's: what are you after, where are you, when can you
// start, and can I see the code. Answering those on the page saves a whole
// email round trip.
// ─────────────────────────────────────────────────────────────────────

const ITEMS = [
  {
    q: 'What kind of roles are you looking for?',
    a: `AI/ML engineering first, and data science or analytics second. The
        common thread is owning a problem end to end — raw data through to a
        recommendation, or a schema through to deployment — rather than being
        handed a narrow slice of it.`,
  },
  {
    q: 'Where are you based, and how do you work?',
    a: `${personalInfo.location}, ${personalInfo.timezone}. I have shipped
        production work for a client in Cairo, so working across timezones is
        already normal rather than an experiment.`,
  },
  {
    q: 'What does the stack actually look like?',
    a: `Python and SQL are the core. Around them: scikit-learn and pandas for
        modelling and wrangling, embeddings and vector retrieval for RAG work,
        FastAPI for serving, PostgreSQL and Power BI for the analytics side,
        and React where an interface is needed.`,
  },
  {
    q: 'Is the work on this site actually yours?',
    a: `Every project links to its own repository, and the certificates link to
        their issuers' verification pages rather than to images I control. The
        numbers quoted in the case studies come from the analyses themselves.`,
  },
  {
    q: 'Are you available now?',
    a: personalInfo.statusText,
  },
];

/**
 * A pile of letters that have already been answered. One is open at a time:
 * two answers at once make the pile hard to scan, which defeats its point.
 */
const Faq = ({ onAsk }: { onAsk: () => void }) => {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-8">
      <Reveal className="lg:col-span-4">
        <Kicker>Questions</Kicker>
        <h2 className="display mt-6 text-[clamp(2.25rem,5vw,3.75rem)]">
          Before you
          <br />
          ask
        </h2>
        <p className="mt-6 max-w-xs text-[0.9375rem] leading-relaxed text-muted sm:text-base">
          These are answered already, so you can save the stamp.
        </p>
        <button type="button" onClick={onAsk} className="btn-ghost mt-8">
          Ask something else
          <span aria-hidden="true">↑</span>
        </button>
      </Reveal>

      <Reveal delay={0.08} className="lg:col-span-7 lg:col-start-6">
        <ul className="letters">
          {ITEMS.map((item, index) => {
            const isOpen = open === index;
            const panelId = `faq-panel-${index}`;
            const buttonId = `faq-button-${index}`;

            return (
              <li key={item.q} data-theme="light" data-open={isOpen || undefined} className="letter">
                <h3>
                  <button
                    type="button"
                    id={buttonId}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpen(isOpen ? null : index)}
                    className="flex w-full items-start gap-4 px-5 py-5 text-left sm:gap-6 sm:px-8"
                  >
                    <span aria-hidden="true" className="kicker tabular mt-2">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="flex-1 font-chalk text-[1.375rem] leading-tight sm:text-[1.625rem]">{item.q}</span>

                    {/* A plus that rotates into a minus — one glyph, two states. */}
                    <span aria-hidden="true" className="relative mt-2 block h-3.5 w-3.5 shrink-0">
                      <span className="absolute left-0 top-1/2 h-0.5 w-full -translate-y-1/2 bg-fg" />
                      <span
                        className={`absolute left-1/2 top-0 h-full w-0.5 -translate-x-1/2 bg-fg transition-transform duration-300 ease-entrance ${
                          isOpen ? 'rotate-90' : ''
                        }`}
                      />
                    </span>
                  </button>
                </h3>

                {/* Grid-rows trick: animates to the content's real height
                    without hardcoding one, and collapses cleanly to zero. */}
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  className={`grid transition-all duration-500 ease-entrance ${
                    isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="px-5 pb-6 pt-1 sm:pl-[4.75rem] sm:pr-14">
                      <p className="leading-relaxed text-fg/80 [text-wrap:pretty]">{item.a}</p>
                      <p aria-hidden="true" className="mt-4 -rotate-2 text-right font-chalk text-2xl">
                        {personalInfo.name.split(' ')[0]}
                      </p>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </Reveal>
    </div>
  );
};

export default Faq;
