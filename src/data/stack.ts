// ─────────────────────────────────────────────
// STACK DATA: every language, framework, library and tool, with its logo.
//
// Used by the Skills page and by the tunnel on the home page. To add one,
// drop its SVG in public/stack and add a line. `find` is what to look for in
// projects, experience and certificates, which is where the "Used in" line
// comes from: nothing is claimed here that is not written down there.
// ─────────────────────────────────────────────
import { certificates } from './certificates';
import { experiences } from './experience';
import { projects } from './projects';

export interface Skill {
  name: string;
  kind: string;
  /** File in public/stack, without the extension. */
  logo?: string;
  /** For the few without a logo: the colour its name is set in. */
  ink?: string;
  /** Page colour behind it. */
  page: string;
  find: RegExp;
}

export const stack: Skill[] = [
  { name: 'Python', kind: 'Language', logo: 'python', page: '#17324a', find: /python/i },
  { name: 'SQL', kind: 'Language', ink: '#fff1dc', page: '#e2542c', find: /\bSQL\b|postgresql/i },
  { name: 'JavaScript', kind: 'Language', logo: 'javascript', page: '#2b2c29', find: /javascript/i },

  { name: 'scikit-learn', kind: 'Machine learning', logo: 'scikitlearn', page: '#dcecf5', find: /scikit.learn/i },
  { name: 'LightGBM', kind: 'Machine learning', ink: '#d6ff9e', page: '#0d5a37', find: /lightgbm/i },
  { name: 'pandas', kind: 'Machine learning', logo: 'pandas', page: '#e3d3ff', find: /\bpandas\b/i },
  { name: 'NumPy', kind: 'Machine learning', logo: 'numpy', page: '#0f1f38', find: /\bnumpy\b/i },
  { name: 'Jupyter', kind: 'Machine learning', logo: 'jupyter', page: '#ffe9d6', find: /jupyter/i },

  { name: 'Whisper', kind: 'Speech and LLMs', logo: 'openai', page: '#19b48d', find: /whisper/i },
  { name: 'Ollama', kind: 'Speech and LLMs', logo: 'ollama', page: '#f4d3bd', find: /ollama/i },
  { name: 'Groq', kind: 'Speech and LLMs', logo: 'groq', page: '#2a1410', find: /\bgroq/i },
  { name: 'ChromaDB', kind: 'Speech and LLMs', logo: 'chroma', page: '#17151f', find: /chromadb/i },
  { name: 'LangChain', kind: 'Speech and LLMs', logo: 'langchain', page: '#84cbff', find: /langchain/i },
  { name: 'LlamaIndex', kind: 'Speech and LLMs', logo: 'llamaindex', page: '#1b1030', find: /llamaindex/i },

  { name: 'PostgreSQL', kind: 'Data and analytics', logo: 'postgresql', page: '#cfdfeb', find: /postgresql/i },
  { name: 'Power BI', kind: 'Data and analytics', logo: 'powerbi', page: '#2c2410', find: /power.bi/i },
  { name: 'Google Analytics', kind: 'Data and analytics', logo: 'googleanalytics', page: '#fff1cf', find: /google.analytics/i },

  { name: 'FastAPI', kind: 'Services', logo: 'fastapi', page: '#c9f7ec', find: /fastapi/i },
  { name: 'Celery', kind: 'Services', logo: 'celery', page: '#12301a', find: /celery/i },
  { name: 'Docker', kind: 'Services', logo: 'docker', page: '#d9efff', find: /docker/i },
  { name: 'Render', kind: 'Services', logo: 'render', page: '#8debcf', find: /\brender\b/i },

  { name: 'React', kind: 'Apps', logo: 'react', page: '#20232a', find: /\breact\b/i },
  { name: 'Next.js', kind: 'Apps', logo: 'nextjs', page: '#e9e9ec', find: /next\.js/i },
  { name: 'Flutter', kind: 'Apps', logo: 'flutter', page: '#0b2743', find: /flutter/i },
  { name: 'Firebase', kind: 'Apps', logo: 'firebase', page: '#ffe7b3', find: /firebase/i },
  { name: 'Streamlit', kind: 'Apps', logo: 'streamlit', page: '#24151a', find: /streamlit/i },
  { name: 'Vercel', kind: 'Apps', logo: 'vercel', page: '#cfcfd6', find: /vercel/i },

  { name: 'Git', kind: 'Tools', logo: 'git', page: '#2a2523', find: /\bgit\b/i },
  { name: 'GitHub', kind: 'Tools', logo: 'github', page: '#c8b7ff', find: /\bgithub\b(?! actions)/i },
  { name: 'GitHub Actions', kind: 'Tools', logo: 'githubactions', page: '#0e1a30', find: /github actions/i },
  { name: 'pytest', kind: 'Tools', logo: 'pytest', page: '#eef0e4', find: /pytest/i },
  { name: 'FFmpeg', kind: 'Tools', logo: 'ffmpeg', page: '#1a2415', find: /ffmpeg/i },
  { name: 'Cursor', kind: 'Tools', logo: 'cursor', page: '#e8e2d6', find: /\bcursor\b/i },
  { name: 'Copilot', kind: 'Tools', logo: 'githubcopilot', page: '#10151b', find: /\bcopilot\b/i },
];

/** The ones the Skills page rolls past one by one. The list below them has the rest. */
const LEADING = ['Python', 'SQL', 'scikit-learn', 'LightGBM', 'Whisper', 'ChromaDB', 'Power BI', 'FastAPI', 'Docker', 'Flutter'];
export const leading = stack.filter(({ name }) => LEADING.includes(name));

const readable = (value: string) => value.replace(/_/g, ' ');

/** Where a skill shows up in the rest of the site, or null if only here. */
export const proof = ({ find }: Skill): string | null => {
  const used = [
    ...projects
      .filter(({ tags, description }) => find.test(`${tags.map(readable).join(' ')} ${description}`))
      .map(({ title }) => readable(title)),
    ...experiences
      .filter(({ tech }) => tech.some((item) => find.test(readable(item))))
      .map(({ company }) => company.replace('@', '').replace(/_/g, ' ')),
  ];
  if (used.length > 0) return `Used in ${used.slice(0, 3).join(', ')}${used.length > 3 ? ` and ${used.length - 3} more` : ''}`;
  const studied = certificates.find(({ title }) => find.test(title));
  return studied ? `Certificate: ${studied.title}` : null;
};

/** Dark or light, whichever can be read over a colour. */
export const inkFor = (page: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(page.slice(at, at + 2), 16) / 255);
  return r * 0.299 + g * 0.587 + b * 0.114 > 0.55 ? 'light' : 'dark';
};
