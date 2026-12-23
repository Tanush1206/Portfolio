import type { Project } from '../data/projects';
import { ProjectLinks } from './ProjectLinks';
import ProjectResult from './ProjectResult';
import { colourOf, painted } from './fx/palette';

const readable = (value: string) => value.replace(/_/g, ' ');
const pad = (value: number) => String(value).padStart(2, '0');

/** Projects as plain cards, for anybody who has asked for less motion. */
const ProjectGrid = ({ items, onOpen }: { items: Project[]; onOpen: (project: Project) => void }) => (
  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
    {items.map((project, index) => (
      <article
        key={project.id}
        id={project.id}
        data-theme="light"
        style={painted(colourOf(project.id))}
        className="paint flex min-h-[19rem] flex-col rounded-3xl p-8 sm:p-10"
      >
        <div className="flex items-baseline justify-between gap-4">
          <span className="kicker tabular">{pad(index + 1)}</span>
          <span className="kicker">{readable(project.status)}</span>
        </div>
        <h3 className="display mt-8 text-[clamp(1.5rem,3vw,2.25rem)]">{readable(project.title)}</h3>
        <ProjectResult project={project} className="mt-6" />
        <p className="mt-5 line-clamp-3 max-w-md text-sm leading-relaxed text-muted">{project.description}</p>
        <div className="mt-auto flex flex-wrap gap-3 pt-10">
          <button type="button" onClick={() => onOpen(project)} className="btn">
            Read the full story
          </button>
          <ProjectLinks project={project} quiet />
        </div>
      </article>
    ))}
  </div>
);

export default ProjectGrid;
