import { useEffect, useRef } from 'react';
import type { Project } from '../data/projects';
import { ProjectLinks } from './ProjectLinks';
import { colourOf, painted } from './fx/palette';

const readable = (value: string) => value.replace(/_/g, ' ');

/** One project written out in full, over whatever page it was opened from. */
const CaseStudy = ({ project, onClose }: { project: Project | null; onClose: () => void }) => {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !project) return undefined;
    dialog.showModal();
    // The page behind must not drive on while this is being read.
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = '';
      dialog.close();
    };
  }, [project]);

  return (
    <dialog
      ref={ref}
      data-theme="light"
      aria-labelledby="case-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="m-auto max-h-[86svh] w-[min(52rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-3xl bg-bg p-0 text-fg backdrop:bg-black/70 backdrop:backdrop-blur-sm open:animate-fade-rise"
    >
      {project && (
        <article>
          <header data-theme="light" style={painted(colourOf(project.id))} className="paint px-7 pb-8 pt-7 sm:px-12 sm:pb-10 sm:pt-10">
            <div className="flex items-start justify-between gap-6">
              <p className="kicker pt-3">{readable(project.status)}</p>
              <button type="button" onClick={onClose} className="btn-ghost !px-5 !py-2.5">
                Close
              </button>
            </div>
            <h2 id="case-title" className="display mt-6 text-[clamp(1.75rem,4.5vw,3rem)]">
              {readable(project.title)}
            </h2>
          </header>
          <div className="px-7 pb-7 pt-1 sm:px-12 sm:pb-12">
            <p className="mt-7 text-[0.9375rem] leading-[1.8] text-muted sm:text-base sm:leading-[1.8]">{project.description}</p>
            <p className="mt-8 flex flex-wrap gap-x-4 gap-y-2">
              {project.tags.map((tag) => (
                <span key={tag} className="kicker">
                  {readable(tag)}
                </span>
              ))}
            </p>
            <div className="mt-10 flex flex-wrap gap-3">
              <ProjectLinks project={project} />
            </div>
          </div>
        </article>
      )}
    </dialog>
  );
};

export default CaseStudy;
