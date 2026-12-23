import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import { experiences } from '../data/experience';
import DiscWall from './fx/DiscWall';
import { Emphasis, Kicker, Shell } from './ui';

const readable = (value: string) => value.replace(/_/g, ' ');
const pad = (value: number) => String(value).padStart(2, '0');

/**
 * What the wall shows for each role: its city first, then one scene for each
 * line of `highlights`, in the same order. A role added without an entry here
 * simply leaves the wall blank behind its words.
 */
const BEATS: Record<string, string[]> = {
  '@AIESEC_in_Bengaluru': ['bengaluru', 'outgoing', 'incoming', 'together'],
  '@CYPARTA': ['cairo', 'screens', 'trip', 'report'],
};

/** One screenful: the wall changes picture as it reaches the middle. */
const Beat = ({ scene, children }: { scene: string; children: ReactNode }) => (
  <div
    data-beat={scene}
    className="flex min-h-[100svh] items-end pb-14 group-data-[flat]/wall:min-h-0 group-data-[flat]/wall:pb-8 side:items-center side:pb-0 low:pt-16"
  >
    <Shell>
      <div data-words="" className="side:w-[42%]">
        {children}
      </div>
    </Shell>
  </div>
);

const ExperiencePage = () => (
  <main className="w-full">
    <DiscWall title="ROLES">
      <div data-beat="opening" className="flex min-h-[100svh] items-end pb-14 group-data-[flat]/wall:min-h-0 group-data-[flat]/wall:pt-40 lg:pb-16">
        <Shell>
          <h1 className="display sr-only text-[clamp(2.5rem,8vw,6.5rem)] group-data-[flat]/wall:not-sr-only">Roles</h1>
          <div className="w-fit rounded-3xl bg-bg/90 p-6 group-data-[flat]/wall:mt-10 group-data-[flat]/wall:!p-0 sm:p-7">
            <Kicker>
              <span className="tabular mr-3 opacity-60">05</span>
              Experience
            </Kicker>
            <p className="mt-4 max-w-md text-[0.9375rem] leading-relaxed text-muted sm:text-base">
              In reverse order. Each entry lists what was actually built or owned rather than what the title implied.
            </p>
          </div>
        </Shell>
      </div>

      {experiences.map((entry, index) => {
        const scenes = BEATS[entry.company] ?? [];
        return (
          <article key={`${entry.company}-${entry.period}`}>
            <Beat scene={scenes[0] ?? 'blank'}>
              <p className="kicker tabular flex gap-6">
                <span>{pad(index + 1)}</span>
                <span>{entry.period}</span>
              </p>
              <h2 className="display mt-6 text-[clamp(2.25rem,5.6vw,5.5rem)]">{readable(entry.role)}</h2>
              <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-base text-muted sm:text-lg">
                <span className="text-fg">{readable(entry.company.replace('@', ''))}</span>
                {entry.location && (
                  <>
                    <span className="opacity-40">/</span>
                    <span>{entry.location}</span>
                  </>
                )}
              </p>
            </Beat>

            {entry.highlights.map((highlight, line) => (
              <Beat key={highlight} scene={scenes[line + 1] ?? 'blank'}>
                <p className="kicker tabular">
                  {pad(line + 1)} / {pad(entry.highlights.length)}
                </p>
                <p className="mt-5 text-[clamp(1.35rem,2.2vw,2.15rem)] leading-[1.35] tracking-[-0.015em] text-muted">
                  <Emphasis text={highlight} />
                </p>
                {line === entry.highlights.length - 1 && (
                  <>
                    <p className="mt-8 flex flex-wrap gap-2">
                      {entry.tech.map((tech) => (
                        <span key={tech} className="kicker rounded-full border border-fg/15 px-3.5 py-2">
                          {readable(tech)}
                        </span>
                      ))}
                    </p>
                    {entry.projectLink && (
                      <Link to={entry.projectLink} className="group btn mt-8">
                        See the shipped project
                        <span aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1">
                          →
                        </span>
                      </Link>
                    )}
                  </>
                )}
              </Beat>
            ))}
          </article>
        );
      })}
    </DiscWall>
  </main>
);

export default ExperiencePage;
