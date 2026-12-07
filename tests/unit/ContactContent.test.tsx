import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { portfolio } from '../../src/content/portfolio.ts';
import type { PortfolioContent } from '../../src/content/types.ts';
import { ContactContent } from '../../src/destinations/contact/ContactContent.tsx';

// Test data only: the real URLs are not yet verified (CONTENT.md §8).
const verified: PortfolioContent = {
  ...portfolio,
  contact: [
    { id: 'email', label: 'Email', status: 'approved', href: 'mailto:someone@example.com' },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      status: 'approved',
      href: 'https://www.linkedin.com/in/example',
    },
    { id: 'github', label: 'GitHub', status: 'approved', href: 'https://github.com/example' },
    { id: 'x', label: 'X', status: 'pending' },
  ],
};

describe('Contact (INTERACTIONS §11)', () => {
  it('shows nothing while no destination is verified: no placeholder', () => {
    const { container } = render(<ContactContent content={portfolio} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows each verified option as a real link, and only those', () => {
    render(<ContactContent content={verified} />);
    const links = screen.getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      'mailto:someone@example.com',
      'https://www.linkedin.com/in/example',
      'https://github.com/example',
    ]);
    expect(screen.queryByText('X')).toBeNull();
  });

  it('reveals where each option leads', () => {
    render(<ContactContent content={verified} />);
    expect(screen.getByRole('link', { name: /Email/ })).toHaveTextContent('someone@example.com');
    expect(screen.getByRole('link', { name: /GitHub/ })).toHaveTextContent('github.com/example');
  });

  it('opens platforms in a new tab safely and says so', () => {
    render(<ContactContent content={verified} />);
    const github = screen.getByRole('link', { name: /GitHub.*opens in a new tab/ });
    expect(github).toHaveAttribute('target', '_blank');
    expect(github).toHaveAttribute('rel', 'noopener noreferrer');
    // Email opens the mail client in place.
    expect(screen.getByRole('link', { name: /Email/ })).not.toHaveAttribute('target');
  });
});
