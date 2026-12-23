import { useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { personalInfo } from '../data/personal';
import ElasticName from './fx/ElasticName';
import { ButtonLink, Kicker, Shell } from './ui';

const CHANNELS = [
  { label: 'GitHub', href: personalInfo.github },
  { label: 'LinkedIn', href: personalInfo.linkedin },
  { label: 'X', href: personalInfo.twitter },
  { label: 'Instagram', href: personalInfo.instagram },
];

/** Pages that end on white. The footer carries on in whatever the page ends on. */
const ENDS_LIGHT = ['/home', '/skills'];

const SMALL_LINK = 'kicker transition-colors duration-300 hover:text-fg touch:py-3.5';

/**
 * The channel list, with a dot that slides to whichever row the pointer is
 * on and fades out when it leaves. It is the smallest possible piece of
 * feedback and it makes a plain stack of links feel like an instrument.
 *
 * The dot is positioned from measurement rather than from an index, so it
 * stays correct when the rows wrap or the type resizes.
 */
const ChannelList = () => {
  const hostRef = useRef<HTMLDivElement>(null);
  const [dot, setDot] = useState({ y: 0, on: false });

  const track = (event: MouseEvent<HTMLLIElement>) => {
    const host = hostRef.current;
    if (!host) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const base = host.getBoundingClientRect();
    setDot({ y: rect.top - base.top + rect.height / 2, on: true });
  };

  return (
    <div
      ref={hostRef}
      className="relative"
      onMouseLeave={() => setDot((value) => ({ ...value, on: false }))}
    >
      <span
        aria-hidden="true"
        style={{ transform: `translateY(${dot.y}px)`, opacity: dot.on ? 1 : 0 }}
        className="pointer-events-none absolute -left-5 top-0 -mt-[3px] h-1.5 w-1.5 rounded-full bg-accent transition-all duration-300 ease-entrance"
      />

      <ul className="flex flex-col gap-2 touch:gap-0">
        {CHANNELS.map((channel) => (
          <li key={channel.label} onMouseEnter={track}>
            <a
              href={channel.href}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-2 text-sm text-muted transition-colors duration-300 hover:text-fg touch:py-3"
            >
              {channel.label}
              <span
                aria-hidden="true"
                className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              >
                ↗
              </span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
};

const SiteFooter = () => {
  const { pathname } = useLocation();

  // The pitch belongs where someone has just finished reading the work. On
  // the contact page it would be asking for something they are already doing.
  const showCta = pathname !== '/contact';

  return (
    <footer data-theme={ENDS_LIGHT.includes(pathname) ? 'light' : 'dark'} data-band="" className="section relative z-10 isolate overflow-hidden">
      <Shell className="pt-16 md:pt-24">
        <div className="grid grid-cols-1 gap-14 lg:grid-cols-12 lg:gap-8">
          {showCta && (
            <div className="lg:col-span-7">
              <Kicker>Next</Kicker>
              <Link to="/contact" data-mouse-content="Start a conversation" className="mt-6 block w-fit">
                <h2 className="display text-[clamp(2.5rem,7vw,6rem)]">
                  Let&rsquo;s build
                  <br />
                  something
                </h2>
              </Link>
              <p className="mt-6 max-w-md text-[0.9375rem] leading-relaxed text-muted">{personalInfo.statusText}</p>
              <div className="mt-8">
                <ButtonLink to="/contact">Say hello</ButtonLink>
              </div>
            </div>
          )}

          <div className={`grid grid-cols-1 gap-10 sm:grid-cols-2 ${showCta ? 'lg:col-span-4 lg:col-start-9 lg:grid-cols-1' : 'lg:col-span-12'}`}>
            <div>
              <p className="text-[0.9375rem] font-medium tracking-tight">{personalInfo.name}</p>
              <a href={`mailto:${personalInfo.email}`} className="link-grow mt-3 inline-block text-sm text-muted touch:mt-1 touch:py-3">
                {personalInfo.email}
              </a>
              <p className="kicker mt-4">
                {personalInfo.location} — {personalInfo.timezone}
              </p>
            </div>
            <nav aria-label="Elsewhere">
              <ChannelList />
            </nav>
          </div>
        </div>

        <div className="mt-14 flex flex-wrap items-center justify-between gap-x-8 gap-y-4 border-t border-line pt-6">
          <p className="kicker tabular">
            © {new Date().getFullYear()} {personalInfo.name}
          </p>
          <div className="flex flex-wrap items-center gap-x-7 gap-y-3 touch:gap-y-0">
            <a href={personalInfo.resume} target="_blank" rel="noopener noreferrer" className={SMALL_LINK}>
              Resume
            </a>
            <a href={personalInfo.portfolio} target="_blank" rel="noopener noreferrer" className={SMALL_LINK}>
              Portfolio
            </a>
            <Link to="/contact" className={SMALL_LINK}>
              Contact
            </Link>
            <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className={SMALL_LINK}>
              Back to top ↑
            </button>
          </div>
        </div>
      </Shell>

      <ElasticName word={personalInfo.name.split(' ')[0].toUpperCase()} />
    </footer>
  );
};

export default SiteFooter;
