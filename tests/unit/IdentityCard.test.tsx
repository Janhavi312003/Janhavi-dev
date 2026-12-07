import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { portfolio } from '../../src/content/portfolio.ts';
import { IdentityCard } from '../../src/ui/IdentityCard.tsx';
import type { PortfolioContent } from '../../src/content/types.ts';

function renderCard(content: PortfolioContent) {
  const router = createMemoryRouter([{ path: '*', element: <IdentityCard content={content} /> }]);
  return render(<RouterProvider router={router} />);
}

describe('IdentityCard', () => {
  it('shows the approved identity copy', () => {
    renderCard(portfolio);
    expect(screen.getByRole('heading', { level: 1, name: 'Janhavi Sonurkar' })).toBeInTheDocument();
    expect(screen.getByText('Software Engineer')).toBeInTheDocument();
    expect(screen.getByText('Full Stack · Blockchain · AI')).toBeInTheDocument();
    expect(
      screen.getByText('Building thoughtful applications across Web, Blockchain and AI.'),
    ).toBeInTheDocument();
  });

  it('labels the primary action without reading out the arrow', () => {
    renderCard(portfolio);
    expect(screen.getByRole('link', { name: 'Explore Work' })).toHaveAttribute('href', '/projects');
  });

  it('hides the Resume action until an approved résumé exists', () => {
    renderCard(portfolio);
    expect(screen.queryByRole('link', { name: /Resume/ })).not.toBeInTheDocument();
  });

  it('shows the Resume action once approved', () => {
    renderCard({ ...portfolio, resume: { status: 'approved', href: '/resume.pdf' } });
    expect(screen.getByRole('link', { name: 'Resume' })).toHaveAttribute('href', '/resume.pdf');
  });
});
