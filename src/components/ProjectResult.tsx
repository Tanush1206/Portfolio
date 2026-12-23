import type { Project } from '../data/projects';

/** What came of a project, in one figure: the first thing to read about it. */
const ProjectResult = ({ project, className = '' }: { project: Project; className?: string }) =>
  project.result ? (
    <p className={`flex items-center gap-4 ${className}`}>
      <span className="display tabular shrink-0 text-[clamp(2.1rem,3.6vw,3.4rem)] !leading-none">{project.result.figure}</span>
      <span className="max-w-[17rem] text-sm leading-snug">{project.result.means}</span>
    </p>
  ) : null;

export default ProjectResult;
