import { motion } from 'framer-motion';
import { useRef, useState } from 'react';
import { certificates } from '../data/certificates';
import GlowWall from './fx/GlowWall';
import LineReveal from './fx/LineReveal';
import PhotoTunnel from './fx/PhotoTunnel';
import type { Photo } from './fx/PhotoTunnel';
import { fullSize, smallCopy } from './fx/smallCopy';
import { useBend } from './fx/useBend';
import { Kicker, PageHead, Section, Shell } from './ui';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

const pad = (value: number) => String(value).padStart(2, '0');

const PHOTOS: Photo[] = certificates.flatMap(({ image, date }) => (image ? [{ image, date }] : []));

const LEDE =
  'Machine learning and analytics first, engineering after. Where the issuer publishes a verification page, the link goes there rather than to an image I control.';

/** Everyone who has issued more than one, most first. */
const ISSUERS = (() => {
  const count = new Map<string, number>();
  certificates.forEach(({ issuer1, issuer2 }) =>
    [issuer1, issuer2].forEach((name) => name && count.set(name, (count.get(name) ?? 0) + 1)),
  );
  return [...count].filter(([, many]) => many > 1).sort((a, b) => b[1] - a[1]);
})();

const CertificatesPage = () => {
  const [from, setFrom] = useState<string | null>(null);
  const shown = certificates.filter(({ issuer1, issuer2 }) => from === null || issuer1 === from || issuer2 === from);
  const listRef = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  useBend(listRef);

  return (
  <main className="w-full">
    {!reduced && (
      <PhotoTunnel photos={PHOTOS} onSkip={() => listRef.current?.scrollIntoView({ behavior: 'smooth' })}>
        <div>
          <Kicker>{certificates.length} credentials</Kicker>
          <LineReveal
            as="h1"
            text="Verified"
            delay={0.08}
            immediate
            className="display mt-5 text-[clamp(3.25rem,11vw,9.5rem)] [&_.w-fit]:mx-auto"
          />
          <p className="mx-auto mt-6 max-w-[13rem] text-[0.9375rem] sm:max-w-sm leading-relaxed text-muted">
            Scroll to fly through them, oldest to newest.
          </p>
        </div>
      </PhotoTunnel>
    )}

    <Section theme="dark">
      <GlowWall>
      {reduced ? (
        <PageHead index="03" label="Credentials" title="Verified" lede={LEDE} />
      ) : (
        <Shell className="pt-16 md:pt-24">
          <p className="max-w-2xl text-[clamp(1.25rem,2vw,1.85rem)] leading-[1.4] tracking-[-0.015em]">{LEDE}</p>
        </Shell>
      )}

      <Shell className="mt-12 pb-32 md:pb-44">
        <div role="group" aria-label="Show credentials from" className="mb-8 flex flex-wrap gap-2">
          {[[null, certificates.length] as const, ...ISSUERS].map(([name, many]) => (
            <button
              key={name ?? 'all'}
              type="button"
              aria-pressed={from === name}
              onClick={() => setFrom(name)}
              className={`relative rounded-full border px-4 py-2.5 text-sm transition-colors duration-300 ${
                from === name ? 'border-transparent text-bg' : 'border-fg/20 bg-bg/60 hover:border-fg/60'
              }`}
            >
              {from === name && (
                <motion.span layoutId="issuer" transition={{ type: 'spring', stiffness: 380, damping: 30 }} className="absolute inset-0 rounded-full bg-fg" />
              )}
              <span className="relative">
                {name ?? 'All'} <span className="tabular opacity-60">{many}</span>
              </span>
            </button>
          ))}
        </div>

        <div ref={listRef} className="relative grid scroll-mt-24 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((certificate, index) => (
            // Dealt on to the table: up, over, and settling.
            <motion.div
              key={certificate.id}
              layout={!reduced}
              initial={{ opacity: 0, y: 90, rotate: [-7, 4, 8][index % 3], scale: 0.86 }}
              whileInView={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 130, damping: 17, delay: (index % 3) * 0.07 }}
              className="h-full"
            >
              <a
                href={certificate.link}
                target="_blank"
                rel="noopener noreferrer"
                data-mouse-content={`Verify with ${certificate.issuer1}`}
                data-bend=""
                data-glow={certificate.image && smallCopy(certificate.image)}
                className="group flip-hover flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-fg/10 bg-bg p-3 will-change-transform"
              >
                {certificate.image && (
                  <div className="flex h-52 items-center justify-center overflow-hidden rounded-[1.15rem] bg-fg/[0.07] p-5">
                    <img
                      src={smallCopy(certificate.image)}
                      onError={fullSize(certificate.image)}
                      alt={`${certificate.title} certificate`}
                      loading="lazy"
                      className="max-h-full w-auto max-w-full rounded-lg transition-transform duration-700 group-hover:scale-[1.05]"
                    />
                  </div>
                )}

                <div className="flex flex-1 flex-col p-4 pt-6">
                  {/* Issuers */}
                  <div className="flex items-center gap-3">
                    {certificate.logo1 && (
                      <img
                        src={certificate.logo1}
                        alt=""
                        aria-hidden="true"
                        loading="lazy"
                        className="h-5 w-5 shrink-0 object-contain"
                      />
                    )}

                    <span className="kicker truncate">
                      {certificate.issuer1}
                    </span>

                    {certificate.issuer2 && (
                      <>
                        <span className="kicker">·</span>

                        {certificate.logo2 && (
                          <img
                            src={certificate.logo2}
                            alt=""
                            aria-hidden="true"
                            loading="lazy"
                            className="h-5 w-5 shrink-0 object-contain"
                          />
                        )}

                        <span className="kicker truncate">
                          {certificate.issuer2}
                        </span>
                      </>
                    )}

                    <span className="kicker tabular ml-auto shrink-0">
                      {certificate.date}
                    </span>
                  </div>

                  <h2 className="mt-6 text-lg leading-snug">
                    {certificate.title}
                  </h2>

                  <p className="kicker mt-3 break-all">
                    ID {certificate.id}
                  </p>

                  <div className="mt-auto flex items-center justify-between pt-8">
                    <span className="kicker tabular">
                      {pad(certificates.indexOf(certificate) + 1)}
                    </span>

                    <span className="kicker transition-transform duration-300 group-hover:translate-x-1">
                      View credential ↗
                    </span>
                  </div>
                </div>
              </a>
            </motion.div>
          ))}
        </div>
      </Shell>
      </GlowWall>
    </Section>
  </main>
  );
};

export default CertificatesPage;
