import { motion } from 'framer-motion';
import { educationEntries } from '../data/education';
import { personalInfo } from '../data/personal';
import Blueprint from './fx/Blueprint';
import Chalkboard, { Doodle, Written } from './fx/Chalkboard';
import DraftText from './fx/DraftText';
import LineReveal from './fx/LineReveal';
import { ButtonAnchor, Kicker, Reveal, Section, Shell } from './ui';

const readable = (value: string) => value.replace(/_/g, ' ');
const pad = (value: number) => String(value).padStart(2, '0');

/** `DEEP_LEARNING` as somebody would write it on a board. Short ones are initials. */
const spoken = (tag: string) =>
  readable(tag)
    .split(' ')
    .map((word) => (word.length < 4 ? word : word === 'LEETCODE' ? 'LeetCode' : word[0] + word.slice(1).toLowerCase()))
    .join(' ');

/** Science and mathematics, for the school years, which list no subjects. */
const SCHOOL_DRAWINGS = ['atom', 'circle', 'throwing'];

const AboutPage = () => (
  <main className="w-full">
    <Blueprint>
      <div className="pointer-events-none absolute inset-0 mx-auto flex max-w-shell flex-col gap-7 px-5 pb-10 pt-28 sm:px-8 lg:px-12 lg:pb-12 side:justify-between low:pb-6 low:pt-20">
        <div className="flex justify-between font-mono-accent text-[0.6875rem] font-medium uppercase tracking-[0.12em]">
          <p>
            <span className="tabular mr-3 opacity-60">04</span>
            Profile
          </p>
          <p className="text-right leading-relaxed opacity-80">
            Front elevation
            <br />
            Scale 1:1
          </p>
        </div>
        <LineReveal
          as="h1"
          text={'Drawn up.\nThen built.'}
          immediate
          delay={0.1}
          className="display text-[clamp(2.75rem,7.5vw,7rem)]"
        />
      </div>
    </Blueprint>

    <Section theme="dark" className="overflow-hidden py-24 md:py-36">
      {/* The same squared paper he was drawn on. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[linear-gradient(rgb(var(--fg)/0.05)_1px,transparent_1px),linear-gradient(90deg,rgb(var(--fg)/0.05)_1px,transparent_1px)] bg-[size:28px_28px]"
      />
      <Shell className="relative">
        <div className="grid grid-cols-1 gap-14 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-8">
            <DraftText
              text={personalInfo.bio}
              className="text-[clamp(1.3rem,2.35vw,2.2rem)] leading-[1.4] tracking-[-0.015em]"
            />

            <div className="mt-12 flex flex-wrap gap-3">
              <ButtonAnchor href={personalInfo.resume} tone="solid">
                Resume
              </ButtonAnchor>
              <ButtonAnchor href={personalInfo.portfolio}>Portfolio</ButtonAnchor>
              <ButtonAnchor href={personalInfo.github}>GitHub</ButtonAnchor>
              <ButtonAnchor href={personalInfo.linkedin}>LinkedIn</ButtonAnchor>
            </div>
          </div>

          {/* The box in the corner of the sheet that says whose drawing it is. */}
          <motion.div
            initial="blank"
            whileInView="ruled"
            viewport={{ once: true, amount: 0.3 }}
            className="lg:sticky lg:top-28 lg:col-span-3 lg:col-start-10 lg:self-start"
          >
            <dl className="border-2 border-fg/70 bg-bg">
              {[
                ['Drawing', personalInfo.name],
                ['Role', personalInfo.role],
                ['Based', personalInfo.location],
                ['Timezone', personalInfo.timezone],
                ['Availability', 'Open to roles'],
                ['Focus', personalInfo.tagline],
              ].map(([label, value], index) => (
                <motion.div
                  key={label}
                  className="border-b border-fg/30 px-4 py-3 last:border-b-0"
                  variants={{ blank: { clipPath: 'inset(0 100% 0 0)' }, ruled: { clipPath: 'inset(0 0% 0 0)' } }}
                  transition={{ duration: 0.6, delay: 0.25 + index * 0.09, ease: [0.16, 1, 0.3, 1] }}
                >
                  <dt className="kicker !text-[0.625rem]">{label}</dt>
                  <dd className="mt-1 text-sm leading-relaxed">{value}</dd>
                </motion.div>
              ))}
            </dl>
          </motion.div>
        </div>
      </Shell>
    </Section>

    <Chalkboard>
      <Shell className="pb-20 pt-24 md:pb-28 md:pt-32">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <Kicker>Education</Kicker>
          <p className="kicker">{pad(educationEntries.length)} entries</p>
        </div>
        <h2>
          <Written className="mt-5 w-fit text-[clamp(4rem,11vw,9.5rem)] leading-[0.9]">Training</Written>
        </h2>

        {educationEntries.map((entry, index) => {
          const drawings = entry.tags.length > 0 ? entry.tags : SCHOOL_DRAWINGS;
          return (
            <article
              key={entry.index}
              className="mt-20 grid grid-cols-1 items-center gap-12 first-of-type:mt-14 lg:grid-cols-12 lg:gap-8"
            >
              <div className={`lg:col-span-5 ${index % 2 === 1 ? 'lg:order-2 lg:col-start-8' : ''}`}>
                <p className="kicker tabular flex gap-6">
                  <span>{entry.index}</span>
                  <span>{entry.period}</span>
                </p>
                <h3>
                  <Written delay={0.15} className="mt-4 text-[clamp(2.4rem,4.6vw,4.25rem)] leading-[0.95] text-[#ffd76b]">
                    {readable(entry.institution)}
                  </Written>
                </h3>
                <p>
                  <Written delay={0.45} className="mt-4 text-[1.6rem] leading-tight">
                    {readable(entry.degree)}
                  </Written>
                </p>
                <Reveal delay={0.3}>
                  <p className="mt-6 max-w-lg text-[0.9375rem] leading-relaxed text-muted sm:text-base">{entry.description}</p>
                </Reveal>
              </div>

              <ul className={`grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 ${index % 2 === 1 ? 'lg:col-span-6 lg:col-start-1 lg:row-start-1' : 'lg:col-span-7'}`}>
                {drawings.map((name, spot) => (
                  <li key={name}>
                    <Doodle name={name} late={spot * 0.22} />
                    {entry.tags.length > 0 && (
                      <p className="font-chalk mt-2 text-center text-[1.35rem] leading-tight [filter:url(#chalk)]">{spoken(name)}</p>
                    )}
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </Shell>
    </Chalkboard>
  </main>
);

export default AboutPage;
