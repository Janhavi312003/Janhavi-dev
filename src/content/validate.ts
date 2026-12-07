import type { PortfolioContent } from './types.ts';

/**
 * Structural checks that protect the claims policy (CONTENT.md §10).
 * Returns human-readable errors; an empty array means the content is valid.
 */
export function validateContent(content: PortfolioContent): string[] {
  const errors: string[] = [];

  const seen = new Set<string>();
  for (const project of content.projects) {
    if (seen.has(project.slug)) errors.push(`Duplicate project slug: ${project.slug}`);
    seen.add(project.slug);
    if (!/^[a-z0-9-]+$/.test(project.slug)) errors.push(`Invalid project slug: ${project.slug}`);
    if (project.name.trim() === '') errors.push(`Project "${project.slug}" needs a name`);
  }

  for (const option of content.contact) {
    if (option.status === 'pending' && option.href !== undefined) {
      errors.push(`Pending contact "${option.id}" must not have a link`);
    }
    if (option.status === 'approved' && (option.href === undefined || option.href === '')) {
      errors.push(`Approved contact "${option.id}" needs a link`);
    }
  }

  for (const credential of content.certifications) {
    if (credential.status === 'approved' && credential.verificationUrl === undefined) {
      errors.push(`Approved certification "${credential.id}" needs a verification link`);
    }
  }

  if (content.resume.status === 'pending' && content.resume.href !== undefined) {
    errors.push('Pending résumé must not have a link');
  }
  if (content.resume.status === 'approved' && content.resume.href === undefined) {
    errors.push('Approved résumé needs a link');
  }

  const groupIds = new Set<string>();
  for (const group of content.skills) {
    if (groupIds.has(group.id)) errors.push(`Duplicate skill group: ${group.id}`);
    groupIds.add(group.id);
  }

  return errors;
}
