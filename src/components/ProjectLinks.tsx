import type { Project } from '../data/projects';

/** The live version if there is one, then the code. `quiet` beside a main button. */
export const ProjectLinks = ({ project, quiet = false }: { project: Project; quiet?: boolean }) =>
  [
    { url: project.demoUrl, label: project.demoLabel ?? 'Live demo' },
    { url: project.sourceUrl, label: 'View source' },
  ]
    .filter(({ url }) => url && url !== '#')
    .map(({ url, label }, index) => (
      <a
        key={label}
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={quiet || index > 0 ? 'btn-ghost !border-fg/20 hover:!border-fg' : 'btn'}
      >
        {label} <span aria-hidden="true">↗</span>
      </a>
    ));
