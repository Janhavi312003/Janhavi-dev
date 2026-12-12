import { describe, expect, it } from 'vitest';
import { PANELS, type Item } from '../../src/abyss/content.ts';
import {
  challengesUnderDescription,
  projectFacts,
  projectStatus,
} from '../../src/abyss/projectCard.ts';

const projects = PANELS.projects.items;
const byTitle = (title: string) => {
  const project = projects.find((item) => item.title === title);
  if (!project) throw new Error(`No project ${title}`);
  return project;
};
const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

describe('project cards (owner: "short but clear", like the reference; D-050, D-051)', () => {
  it('keeps every card short: a one-sentence description, short features, a short challenge', () => {
    for (const project of projects) {
      expect(words(project.text ?? ''), project.title).toBeGreaterThan(5);
      expect(words(project.text ?? ''), project.title).toBeLessThanOrEqual(20);
      const features = project.features ?? [];
      expect(features.length, project.title).toBeGreaterThanOrEqual(4);
      expect(features.length, project.title).toBeLessThanOrEqual(5);
      for (const feature of features) expect(words(feature), feature).toBeLessThanOrEqual(4);
      expect(words(project.challenge ?? ''), project.title).toBeGreaterThan(10);
      expect(words(project.challenge ?? ''), project.title).toBeLessThanOrEqual(35);
    }
  });

  it('gives every project the owner’s role and a year checked against Git', () => {
    expect(projects.map((project) => [project.title, project.role, project.year])).toEqual([
      ['AgriChain', 'Independent Full-Stack Developer & Product Builder', '2025'],
      ['Ragora', 'Full-Stack & AI Developer', '2026'],
      ['ChainPay', 'Blockchain Developer', '2025'],
      ['StealthPay', 'Contributor', '2026'],
    ]);
  });

  it('keeps a "/" out of roles, since "/" separates the facts', () => {
    for (const project of projects) expect(project.role ?? '', project.title).not.toContain('/');
  });

  it('no longer carries the long CV bullets (they stay in the résumé)', () => {
    for (const project of projects) expect(project.points, project.title).toBeUndefined();
  });

  it('links every project to GitHub, and to a live demo where there is one', () => {
    for (const project of projects) {
      expect(project.links?.[0]?.label, project.title).toBe('GitHub');
    }
    expect(projectStatus(byTitle('AgriChain'))).toBe('Live demo');
    expect(projectStatus(byTitle('Ragora'))).toBe('Code only');
  });

  it('separates the team’s system from the owner’s own part on the team project', () => {
    const stealthPay = byTitle('StealthPay');
    expect(stealthPay.featuresTitle).toBe('My part');
    expect(stealthPay.flows?.map((flow) => flow.name)).toEqual([
      'Team’s system',
      'My part · x402 rail',
    ]);
  });

  it('shows only the facts given; placeholders only where asked for', () => {
    expect(projectFacts(byTitle('StealthPay'), false)).toEqual([
      { text: 'Contributor' },
      { text: '2026' },
      { text: 'Live demo' },
    ]);
    const bare: Item = { title: 'Example', links: [{ label: 'GitHub', href: '#' }] };
    expect(projectFacts(bare, false)).toEqual([{ text: 'Code only' }]);
    expect(projectFacts(bare, true)).toEqual([
      { text: 'Role', pending: true },
      { text: 'Year', pending: true },
      { text: 'Code only' },
    ]);
  });

  it('puts Challenges under the description beside a screenshot, so short screens fit (D-052)', () => {
    expect(projects.map((project) => [project.title, challengesUnderDescription(project)])).toEqual(
      [
        ['AgriChain', true],
        ['Ragora', false],
        ['ChainPay', true],
        ['StealthPay', true],
      ],
    );
  });

  it('names AgriChain’s framework as Next.js, as its repository does (D-052)', () => {
    const agriChain = byTitle('AgriChain');
    expect(agriChain.tags).toContain('Next.js');
    expect(agriChain.tags).not.toContain('React.js');
    const steps = agriChain.flows?.flatMap((flow) => flow.steps) ?? [];
    expect(steps).toContain('Next.js marketplace');
    expect(steps.join(' ')).not.toContain('React');
  });

  it('describes every screenshot for screen readers', () => {
    for (const project of projects) {
      if (project.image) expect(project.image.alt.length, project.title).toBeGreaterThan(10);
    }
    // Ragora has no live demo: its card shows the architecture instead.
    expect(byTitle('Ragora').image).toBeUndefined();
  });
});
