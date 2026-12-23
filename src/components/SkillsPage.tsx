import { leading, stack } from '../data/stack';
import LogoRoll from './fx/LogoRoll';
import { Section, Shell } from './ui';

/** How wide each kind's box is, in twelfths. */
const WIDE: Record<string, string> = {
  Language: 'lg:col-span-4',
  'Machine learning': 'lg:col-span-8',
  'Speech and LLMs': 'lg:col-span-7',
  'Data and analytics': 'lg:col-span-5',
  Services: 'lg:col-span-5',
  Apps: 'lg:col-span-7',
  Tools: 'md:col-span-2 lg:col-span-12',
};

/** Every skill under what it is for, in the order they first come up. */
const KINDS = [...new Set(stack.map(({ kind }) => kind))].map((kind) => ({
  kind,
  skills: stack.filter((skill) => skill.kind === kind),
}));

const SkillsPage = () => (
  <main className="w-full">
    <LogoRoll
      skills={leading}
      onSkip={() => document.getElementById('all-skills')?.scrollIntoView({ behavior: 'smooth' })}
    >
      <p className="font-mono-accent text-[0.6875rem] font-medium uppercase tracking-[0.14em]">
        <span className="tabular mr-3 opacity-60">02</span>
        Stack
      </p>
      <h1 className="display mt-4 text-[clamp(2rem,4.5vw,4rem)]">What I use</h1>
    </LogoRoll>

    <Section theme="light" id="all-skills" className="pb-20 pt-28 md:pb-28">
      <Shell>
        <h2 className="display text-[clamp(1.75rem,3.6vw,3rem)]">All {stack.length}, by what they are for</h2>
        <ul className="mt-8 grid gap-3 md:grid-cols-2 lg:grid-cols-12 lg:gap-4">
          {KINDS.map(({ kind, skills }) => (
            <li
              key={kind}
              className={`flex flex-col justify-between gap-6 rounded-3xl border border-line bg-white p-5 sm:p-6 ${WIDE[kind] ?? 'lg:col-span-6'}`}
            >
              <h3 className="display text-2xl">{kind}</h3>
              <ul className="flex flex-wrap gap-2">
                {skills.map(({ name, logo }) => (
                  <li key={name} className="flex h-10 items-center gap-2 rounded-full bg-fg/[0.05] px-3.5 text-sm">
                    {logo && <img src={`/stack/${logo}.svg`} alt="" className="h-5 w-5 object-contain" />}
                    {name}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </Shell>
    </Section>
  </main>
);

export default SkillsPage;
