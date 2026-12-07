import { describe, expect, it } from 'vitest';
import { portfolio } from '../../src/content/portfolio.ts';
import { published, publishedProjects, relatedProjects } from '../../src/content/selectors.ts';
import { validateContent } from '../../src/content/validate.ts';
import type { PortfolioContent } from '../../src/content/types.ts';

describe('portfolio content', () => {
  it('passes validation', () => {
    expect(validateContent(portfolio)).toEqual([]);
  });

  it('lists the five approved skill groups in order', () => {
    expect(portfolio.skills.map((group) => group.name)).toEqual([
      'Frontend',
      'Backend',
      'Databases',
      'Blockchain & Web3',
      'Tools & Infrastructure',
    ]);
  });

  it('keeps the approved project order', () => {
    expect(portfolio.projects.map((project) => project.name)).toEqual([
      'StealthPay',
      'AgriChain',
      'ChainPay',
      'Ragora',
    ]);
  });

  it('shows TimeChain Labs roles as three separate roles, newest first', () => {
    expect(portfolio.experience.map((role) => role.title)).toEqual([
      'Frontend Developer Intern',
      'Blockchain Developer Intern',
      'Rookie Developer / Contributor',
    ]);
  });

  it('does not publish unverified contact destinations or a résumé link', () => {
    expect(published(portfolio.contact)).toEqual([]);
    expect(portfolio.resume.status).toBe('pending');
  });

  it('does not publish placeholder credentials', () => {
    expect(published(portfolio.certifications)).toEqual([]);
  });
});

describe('validateContent', () => {
  const base: PortfolioContent = portfolio;

  it('rejects duplicate project slugs', () => {
    const [first] = base.projects;
    if (!first) throw new Error('fixture needs a project');
    const errors = validateContent({ ...base, projects: [first, first] });
    expect(errors).toContain(`Duplicate project slug: ${first.slug}`);
  });

  it('rejects a pending item that carries a public link', () => {
    const errors = validateContent({
      ...base,
      contact: [
        { id: 'email', label: 'Email', status: 'pending', href: 'mailto:someone@example.com' },
      ],
    });
    expect(errors).toContain('Pending contact "email" must not have a link');
  });

  it('rejects an approved contact option without a link', () => {
    const errors = validateContent({
      ...base,
      contact: [{ id: 'email', label: 'Email', status: 'approved' }],
    });
    expect(errors).toContain('Approved contact "email" needs a link');
  });
});

describe('selectors', () => {
  it('only returns approved projects', () => {
    const slugs = publishedProjects(portfolio).map((project) => project.slug);
    expect(slugs.every((slug) => portfolio.projects.some((p) => p.slug === slug))).toBe(true);
    expect(
      publishedProjects({
        ...portfolio,
        projects: portfolio.projects.map((p) => ({ ...p, status: 'pending' as const })),
      }),
    ).toEqual([]);
  });

  it('relates a technology only to projects that list it exactly', () => {
    expect(relatedProjects(portfolio, 'Solidity').map((p) => p.slug)).toEqual(['agrichain']);
    expect(relatedProjects(portfolio, 'FastAPI').map((p) => p.slug)).toEqual(['ragora']);
    expect(relatedProjects(portfolio, 'Foundry')).toEqual([]);
  });
});
