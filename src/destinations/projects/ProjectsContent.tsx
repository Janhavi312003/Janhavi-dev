import { pathFor } from '../../app/navigation/routes.ts';
import { publishedProjects } from '../../content/selectors.ts';
import type { PortfolioContent, Project } from '../../content/types.ts';
import { AppLink } from '../../ui/AppLink.tsx';

/** One-line preview from approved facts only (INTERACTIONS §9). */
function previewOf(project: Project): string | null {
  if (project.summary !== undefined) return project.summary;
  if (project.contributions !== undefined) return project.contributions.join(' · ');
  if (project.technologies !== undefined) return project.technologies.join(' · ');
  return null;
}

/**
 * Projects list. Hover or keyboard focus reveals a compact preview; one tap
 * on touch selects the project, and the preview appears in the showcase.
 */
export function ProjectsContent({ content }: { readonly content: PortfolioContent }) {
  return (
    <ul className="project-list">
      {publishedProjects(content).map((project) => {
        const preview = previewOf(project);
        const previewId = `project-preview-${project.slug}`;
        return (
          <li key={project.slug} className="project-item">
            <AppLink
              to={pathFor({ kind: 'project', slug: project.slug })}
              opens="project"
              className="control project-link"
              data-project-link={project.slug}
              {...(preview !== null ? { 'aria-describedby': previewId } : {})}
            >
              {project.name}
            </AppLink>
            {preview !== null ? (
              <p id={previewId} className="project-preview">
                {preview}
              </p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/** Project showcase: only the facts CONTENT.md approves (CONTENT.md §4, §10). */
export function ProjectShowcase({ project }: { readonly project: Project }) {
  return (
    <div className="project-showcase">
      {project.summary !== undefined ? <p>{project.summary}</p> : null}
      {project.contributions !== undefined ? (
        <section aria-labelledby="showcase-contribution">
          <h3 id="showcase-contribution">Contribution</h3>
          <ul>
            {project.contributions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ) : null}
      {project.technologies !== undefined ? (
        <section aria-labelledby="showcase-technologies">
          <h3 id="showcase-technologies">Technologies</h3>
          <ul>
            {project.technologies.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
