import { Link } from 'react-router-dom';
import { certificates } from '../data/certificates';
import { personalInfo } from '../data/personal';
import { projects } from '../data/projects';
import { domainFocus } from '../data/skills';
import Hero from './Hero';
import FlowText, { Clock } from './fx/FlowText';
import type { Disc } from './fx/FlowText';
import Lanyard from './fx/Lanyard';
import LineReveal from './fx/LineReveal';
import ProjectCube from './fx/ProjectCube';
import SkillTunnel from './fx/SkillTunnel';
import SlotCycle from './fx/SlotCycle';
import { fullSize, smallCopy } from './fx/smallCopy';
import { ButtonLink, Kicker, Reveal, Section, SectionHead, Shell } from './ui';

// The data still carries SCREAMING_SNAKE labels from the terminal-era UI.
const readable = (value: string) => value.replace(/_/g, ' ');
const pad = (value: number) => String(value).padStart(2, '0');

// Six, matching the density the reference uses for a selected-works grid:
// enough to show range, few enough that each one still gets looked at.
const SELECTED = projects.slice(0, 4);

// The strongest credential leads the list, so it is the one worth featuring.
const HEADLINE_CERT = certificates[0];

/** The five who have issued the most, for the back of the badge. */
const ISSUERS = (() => {
  const count = new Map<string, number>();
  certificates.forEach(({ issuer1, issuer2 }) =>
    [issuer1, issuer2].forEach((name) => name && count.set(name, (count.get(name) ?? 0) + 1)),
  );
  return [...count].sort((a, b) => b[1] - a[1]).slice(0, 5);
})();

const focuses = domainFocus.map((focus) => readable(focus.label));

/** What there is to know at a glance, lying about on the bio. */
const FACTS: Disc[] = [
  {
    label: personalInfo.location,
    value: personalInfo.timezone,
    wide: { size: 0.19, x: 0.88, y: 0.24 },
    narrow: { size: 0.42, x: 0.76, y: 0.14 },
    solid: true,
    face: <Clock zone={personalInfo.timezone} />,
  },
  {
    label: 'Currently',
    value: focuses.join(', '),
    wide: { size: 0.17, x: 0.68, y: 0.7 },
    narrow: { size: 0.4, x: 0.22, y: 0.46 },
    face: <SlotCycle items={focuses} className="text-[0.74em]" />,
  },
  {
    label: 'Availability',
    value: 'Open to roles',
    wide: { size: 0.135, x: 0.92, y: 0.78 },
    narrow: { size: 0.34, x: 0.82, y: 0.68 },
    solid: true,
    face: (
      <>
        <span className="mx-auto mb-[0.6em] block h-[0.6em] w-[0.6em] animate-pulse rounded-full bg-accent" />
        Open to roles
      </>
    ),
  },
  {
    label: 'Role',
    value: personalInfo.role,
    wide: { size: 0.115, x: 0.4, y: 0.4 },
    narrow: { size: 0.3, x: 0.2, y: 0.88 },
  },
];

const HomePage = () => (
  <main className="w-full">
    <Hero />

    {/* ── SELECTED WORKS ─────────────────────────────────────────────── */}
    <Section theme="light">
      <Shell className="pb-16 pt-24 md:pb-24 md:pt-36">
        <SectionHead
          index="01"
          label="Selected works"
          title="Things I have shipped"
          aside={`${pad(SELECTED.length)} of ${pad(projects.length)}`}
        />
      </Shell>
    </Section>

    <ProjectCube items={SELECTED} total={projects.length} />

    {/* ── SKILLS + FEATURED CREDENTIAL ─────────────────────────────────── */}
    <Section theme="dark">
      <SkillTunnel />

      {/* One credential, given the weight an award would get: it hangs there
          on its own strap, and can be taken hold of. */}
      <Lanyard
        print={`${certificates.length} CREDENTIALS • ${personalInfo.name.toUpperCase()} • `}
        front={
          <>
            <span className="flex items-center gap-2.5 text-xs font-medium lg:text-sm">
              <img src={HEADLINE_CERT.logo1} alt="" className="h-6 w-6 rounded-md object-contain" />
              {HEADLINE_CERT.issuer1}
            </span>
            {HEADLINE_CERT.image && (
              <img
                src={smallCopy(HEADLINE_CERT.image)}
                onError={fullSize(HEADLINE_CERT.image)}
                alt={`${HEADLINE_CERT.title} certificate`}
                draggable={false}
                className="mt-3 w-full rounded-xl"
              />
            )}
            <span className="display mt-4 text-[1.35rem] !leading-none lg:mt-5 lg:text-[1.8rem]">{personalInfo.name}</span>
            <span className="kicker mt-2 !text-[0.5625rem] lg:!text-[0.625rem]">{HEADLINE_CERT.date}</span>
            {/* A barcode made of the credential's own number. */}
            <span className="mt-auto flex h-6 items-stretch gap-[2px] lg:h-9">
              {[...HEADLINE_CERT.id].map((digit, index) => (
                <span key={index} className="bg-fg" style={{ flexGrow: (parseInt(digit, 36) % 4) + 1, opacity: index % 2 === 0 ? 1 : 0 }} />
              ))}
            </span>
          </>
        }
        back={
          <>
            <span className="display text-[5.5rem] !leading-[0.8] lg:text-[8rem]">{certificates.length}</span>
            <span className="kicker mt-4">Credentials</span>
            <span className="mt-auto block divide-y divide-fg/15 border-t border-fg/15">
              {ISSUERS.map(([name, many]) => (
                <span key={name} className="flex justify-between py-2 text-xs lg:py-2.5 lg:text-sm">
                  {name}
                  <span className="tabular opacity-60">{many}</span>
                </span>
              ))}
            </span>
          </>
        }
      >
        <Kicker>Featured credential</Kicker>
        <LineReveal
          as="h2"
          text={HEADLINE_CERT.title}
          className="display mt-8 text-[clamp(2.75rem,7vw,6.75rem)] !leading-[0.92]"
        />
        <Reveal delay={0.15}>
          <p className="mt-8 text-lg text-muted">
            {HEADLINE_CERT.issuer1} — {HEADLINE_CERT.date}
          </p>

          <div className="mt-10 flex flex-wrap gap-3">
            <a
              href={HEADLINE_CERT.link}
              target="_blank"
              rel="noopener noreferrer"
              data-mouse-content={`Verify with ${HEADLINE_CERT.issuer1}`}
              className="group btn"
            >
              Verify credential
              <span
                aria-hidden="true"
                className="transition-transform duration-300 group-hover:translate-x-1"
              >
                →
              </span>
            </a>
            <ButtonLink to="/certificates" tone="ghost">
              All credentials
            </ButtonLink>
          </div>
        </Reveal>
      </Lanyard>
    </Section>

    {/* ── PROFILE ──────────────────────────────────────────────────────── */}
    <Section theme="light" className="overflow-hidden">
      <Shell className="py-24 md:py-36">
        <Kicker>Profile</Kicker>
        <FlowText
          text={personalInfo.bio}
          discs={FACTS}
          className="mt-10 text-[clamp(1.3rem,2.7vw,2.5rem)] leading-[1.34] tracking-[-0.02em]"
        />

        <div className="mt-12 flex flex-wrap items-center gap-3">
          <ButtonLink to="/about" tone="ghost">
            About me
          </ButtonLink>
          <ButtonLink to="/experience" tone="ghost">
            Experience
          </ButtonLink>
          <Link
            to="/contact"
            data-mouse-content="Send a message"
            className="link-grow mt-2 text-lg sm:ml-auto sm:mt-0 sm:text-xl touch:py-2"
          >
            {personalInfo.email}
          </Link>
        </div>
      </Shell>
    </Section>
  </main>
);

export default HomePage;
