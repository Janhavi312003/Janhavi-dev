/**
 * Content model. Every publishable item carries a verification status
 * (CONTENT.md §10): only `approved` items render or receive a route.
 * Optional fields are omitted — never filled with placeholders — until the
 * detail is confirmed.
 */

export type Status = 'approved' | 'pending';

export interface Identity {
  readonly name: string;
  readonly role: string;
  readonly focus: readonly string[];
  readonly intro: string;
}

export interface Project {
  readonly slug: string;
  readonly name: string;
  readonly status: Status;
  /** One-line summary, only where CONTENT.md states what the project is. */
  readonly summary?: string;
  /** Janhavi's identified personal contributions. */
  readonly contributions?: readonly string[];
  readonly technologies?: readonly string[];
}

export interface SkillGroup {
  readonly id: string;
  readonly name: string;
  readonly technologies: readonly string[];
}

export interface Role {
  readonly id: string;
  readonly organization: string;
  readonly title: string;
  readonly period: string;
  readonly status: Status;
  readonly highlights: readonly string[];
}

export interface CommunityEvent {
  readonly id: string;
  readonly name: string;
  readonly status: Status;
  readonly details: readonly string[];
}

export interface Certification {
  readonly id: string;
  readonly name: string;
  readonly issuer: string;
  readonly status: Status;
  readonly verificationUrl?: string;
}

export interface ContactOption {
  readonly id: 'email' | 'linkedin' | 'github' | 'x';
  readonly label: string;
  readonly status: Status;
  readonly href?: string;
}

export interface Resume {
  readonly status: Status;
  readonly href?: string;
}

export interface PortfolioContent {
  readonly identity: Identity;
  readonly projects: readonly Project[];
  readonly skills: readonly SkillGroup[];
  readonly experience: readonly Role[];
  readonly events: readonly CommunityEvent[];
  readonly certifications: readonly Certification[];
  readonly contact: readonly ContactOption[];
  readonly resume: Resume;
}
