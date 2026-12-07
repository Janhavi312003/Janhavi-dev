import type { PortfolioContent } from './types.ts';

/**
 * Portfolio content — transcribed from docs/CONTENT.md, the source of truth.
 *
 * Only facts CONTENT.md states are included. Anything it marks as needing
 * verification (project descriptions, repositories, deployment status and
 * links; certificates; contact URLs; résumé) is either omitted or set to
 * `pending`, so it never renders (CONTENT.md §10).
 */
export const portfolio: PortfolioContent = {
  identity: {
    name: 'Janhavi Sonurkar',
    role: 'Software Engineer',
    focus: ['Full Stack', 'Blockchain', 'AI'],
    intro: 'Building thoughtful applications across Web, Blockchain and AI.',
  },

  // Approved display order (CONTENT.md §4).
  projects: [
    {
      slug: 'stealthpay',
      name: 'StealthPay',
      status: 'approved',
      contributions: ['x402 integration', 'ERC-5564 integration'],
    },
    {
      slug: 'agrichain',
      name: 'AgriChain',
      status: 'approved',
      technologies: [
        'Base Sepolia',
        'Solidity',
        'MetaMask and Coinbase wallet connectivity',
        'IPFS/Pinata',
        'Gemini AI',
      ],
    },
    {
      slug: 'chainpay',
      name: 'ChainPay',
      status: 'approved',
      summary: 'PayrollManager project.',
    },
    {
      slug: 'ragora',
      name: 'Ragora',
      status: 'approved',
      summary: 'AI PDF chat / retrieval-augmented generation application.',
      technologies: ['Next.js', 'FastAPI', 'PostgreSQL', 'pgvector', 'Groq', 'Docker'],
    },
  ],

  // Five groups (CONTENT.md §5).
  skills: [
    {
      id: 'frontend',
      name: 'Frontend',
      technologies: ['React', 'Next.js', 'TypeScript', 'JavaScript', 'Tailwind CSS'],
    },
    { id: 'backend', name: 'Backend', technologies: ['Node.js', 'Python', 'FastAPI', 'REST APIs'] },
    { id: 'databases', name: 'Databases', technologies: ['PostgreSQL', 'Prisma', 'pgvector'] },
    {
      id: 'blockchain-web3',
      name: 'Blockchain & Web3',
      technologies: ['Solidity', 'Foundry', 'ethers.js'],
    },
    {
      id: 'tools-infrastructure',
      name: 'Tools & Infrastructure',
      technologies: ['Git', 'GitHub', 'Docker'],
    },
  ],

  // Separate roles to communicate progression (CONTENT.md §3).
  experience: [
    {
      id: 'timechain-frontend',
      organization: 'TimeChain Labs',
      title: 'Frontend Developer Intern',
      period: 'Jan 2025 – Mar 2025',
      status: 'approved',
      highlights: [
        'Built 15+ reusable React and Tailwind CSS components.',
        'Integrated REST APIs across 5+ workflows.',
        'Implemented wallet authentication involving MetaMask and Neucron.',
        'Worked from Figma designs and collaborated through Git/GitHub in a five-person team.',
      ],
    },
    {
      id: 'timechain-blockchain',
      organization: 'TimeChain Labs',
      title: 'Blockchain Developer Intern',
      period: 'Sep 2024 – Oct 2024',
      status: 'approved',
      highlights: [
        'Worked on a decentralized news portal using React, Node.js and PostgreSQL.',
        'Integrated Neucron Wallet SDK for subscription payments and wallet-balance-based access.',
      ],
    },
    {
      id: 'timechain-rookie',
      organization: 'TimeChain Labs',
      title: 'Rookie Developer / Contributor',
      period: 'Jun 2024 – Sep 2024',
      status: 'approved',
      // Responsibilities not yet verified (CONTENT.md §3) — none listed.
      highlights: [],
    },
  ],

  // Community and events, separate from employment (CONTENT.md §6).
  events: [
    {
      id: 'devcon-8',
      name: 'Devcon 8',
      status: 'approved',
      details: ['Volunteer', 'Jio World Centre, Mumbai'],
    },
    {
      id: 'ethglobal-mumbai',
      name: 'ETHGlobal Mumbai',
      status: 'approved',
      details: ['Participant / hacker', 'First ETHGlobal hackathon experience'],
    },
  ],

  // No credential has been verified yet (CONTENT.md §7).
  certifications: [],

  // URLs not yet inserted and verified (CONTENT.md §8).
  contact: [
    { id: 'email', label: 'Email', status: 'pending' },
    { id: 'linkedin', label: 'LinkedIn', status: 'pending' },
    { id: 'github', label: 'GitHub', status: 'pending' },
    { id: 'x', label: 'X', status: 'pending' },
  ],

  // Approved PDF not yet confirmed (CONTENT.md §9).
  resume: { status: 'pending' },
};
