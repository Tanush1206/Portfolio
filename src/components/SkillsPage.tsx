import { stack } from '../data/stack';
import LogoRoll from './fx/LogoRoll';

const SkillsPage = () => (
  <main className="w-full">
    <LogoRoll
      skills={stack}
      onSkip={() => document.querySelector('footer')?.scrollIntoView({ behavior: 'smooth' })}
    >
      <p className="font-mono-accent text-[0.6875rem] font-medium uppercase tracking-[0.14em]">
        <span className="tabular mr-3 opacity-60">02</span>
        Stack
      </p>
      <h1 className="display mt-4 text-[clamp(2rem,4.5vw,4rem)]">What I use</h1>
    </LogoRoll>
  </main>
);

export default SkillsPage;
