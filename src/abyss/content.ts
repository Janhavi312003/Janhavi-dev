import type { StopId } from './journey.ts';

/**
 * Journey content, from the owner (D-034).
 *
 * Source: the data files of the owner's public portfolio repository
 * (github.com/Janhavi312003/Portfolio-deploy, `utils/data/*`), selected by the
 * owner's answers of 2026-12-04. Two items not in that repository come from
 * the prototype's approved content inventory (CONTENT.md §6): Devcon 8 and
 * ETHGlobal Mumbai. StealthPay's tagline is from its team repository
 * (github.com/kilobyte-developer/stealth-pay-team1). The owner's CV
 * (2026-12-04) supplies the Experience internships, project descriptions,
 * the Rootstock work and the degrees (D-038). Text is transcribed, not rewritten; only punctuation and
 * date formatting are normalised. Nothing here is invented (D-009).
 */

export interface Link {
  readonly label: string;
  readonly href: string;
  /** A short handle shown under the label (profiles). */
  readonly handle?: string;
}

export interface Item {
  readonly title: string;
  /** Organisation, issuer or category. */
  readonly meta?: string;
  /** Period or date. */
  readonly date?: string;
  readonly text?: string;
  readonly points?: readonly string[];
  readonly tags?: readonly string[];
  readonly links?: readonly Link[];
  /** A small heading shown above the first item of each group. */
  readonly group?: string;
}

export interface Panel {
  readonly id: StopId;
  /** Short label for the navigation; the full label is the heading. */
  readonly short: string;
  readonly heading: string;
  /** A line under the heading (Home: the role title). */
  readonly role?: string;
  readonly lede?: string;
  readonly items: readonly Item[];
  /** Descriptions and links open on request ("Details"), not at first view. */
  readonly disclose?: boolean;
  /** Groups shown closed, as a label and a count, until opened. */
  readonly collapsedGroups?: readonly string[];
  /** Draw the list as a vertical timeline. */
  readonly timeline?: boolean;
}

export const OWNER_NAME = 'Janhavi Sonurkar';

const GITHUB = 'https://github.com/Janhavi312003';

/** The owner's CV (supplied 2026-12-04), served from app/public. */
export const RESUME_URL = '/Janhavi_Sonurkar_CV.pdf';

export const EMAIL = 'janhavisonurkar00@gmail.com';

/**
 * Proof points under the Home intro (owner: highlight Rootstock and Devcon 8;
 * the degree line is removed). Short, scannable, from the owner's own record.
 */
export const HIGHLIGHTS: readonly { readonly label: string; readonly value: string }[] = [
  { label: 'Open source', value: 'Rootstock contributor' },
  // Devcon is the Ethereum Foundation's conference (owner, 2026-12-07).
  { label: 'Community', value: 'Ethereum Foundation · Devcon 8 volunteer' },
];

/**
 * Achievements on Experience (owner, 2026-12-07: "highlight my achievements
 * like contributor in Rootstock, volunteer at Devcon 8, ETHGlobal"). Facts as
 * recorded in the Career timeline below; nothing added.
 */
export const ACHIEVEMENTS: readonly {
  /** Which emblem the badge carries (an original glyph, not the organisation's logo). */
  readonly kind: 'open-source' | 'community' | 'hackathon';
  readonly label: string;
  readonly title: string;
  readonly meta: string;
  readonly href?: string;
}[] = [
  {
    kind: 'open-source',
    label: 'Open source',
    title: 'Rootstock',
    meta: 'Contributor · merged PR',
    href: 'https://github.com/rsksmart/devportal/pull/480',
  },
  {
    kind: 'community',
    label: 'Community',
    title: 'Devcon 8',
    meta: 'Volunteer · Ethereum Foundation',
  },
  {
    kind: 'hackathon',
    label: 'Hackathon',
    title: 'ETHGlobal Mumbai',
    meta: 'Participant / hacker',
  },
];

/** Profiles: names on Home, cards with marks on Contact. */
export const SOCIAL: readonly Link[] = [
  { label: 'GitHub', href: GITHUB, handle: '@Janhavi312003' },
  {
    label: 'LinkedIn',
    href: 'https://www.linkedin.com/in/janhavi-sonurkar-134a70288',
    handle: 'Janhavi Sonurkar',
  },
  { label: 'Twitter', href: 'https://x.com/JSonurkar', handle: '@JSonurkar' },
];

export const PANELS: Record<StopId, Panel> = {
  home: {
    id: 'home',
    short: 'Home',
    heading: OWNER_NAME,
    role: 'Full-Stack Developer × Web3 Builder',
    // Shortened from the owner's own line (owner: "short but clear").
    lede: 'I build full-stack apps, smart contracts and AI-assisted products.',
    items: [],
  },
  skills: {
    id: 'skills',
    short: 'Skills',
    // The nav keeps the plain word; the page carries its own (owner, 2026-12-07).
    heading: 'Tools I build with',
    // Five modules for the orbit (owner, 2026-12-07, after a reference): the
    // same 31 skills as before, regrouped; none added or removed.
    items: [
      {
        title: 'Frontend',
        tags: [
          'HTML',
          'CSS',
          'JavaScript',
          'TypeScript',
          'React',
          'Next.js',
          'Tailwind CSS',
          'Shadcn/UI',
          'ViteJS',
        ],
      },
      { title: 'Backend', tags: ['Node.js', 'NestJS', 'Python', 'FastAPI'] },
      {
        title: 'Smart contracts & Web3',
        tags: ['Solidity', 'Hardhat', 'Foundry', 'Ethers.js', 'Web3.js', 'MetaMask', 'IPFS'],
      },
      { title: 'Data', tags: ['Prisma ORM', 'MongoDB', 'PostgreSQL', 'pgvector'] },
      {
        title: 'Tools',
        tags: ['Git', 'GitHub', 'Figma', 'Jira', 'Postman', 'Canva', 'Vercel'],
      },
    ],
  },
  experience: {
    id: 'experience',
    short: 'Experience',
    heading: 'Work & milestones',
    // No lede: the earlier arc line no longer matches the CV's order of roles.
    // Most recent first: the first card is in front. Internships from the CV
    // (2026-12-04); SheFi from the portfolio repository (owner's choice).
    items: [
      {
        title: 'Frontend Developer Intern',
        meta: 'TimeChain Labs',
        date: 'Jan 2025 – Mar 2025',
        points: [
          'Built 15+ reusable React.js and Tailwind CSS UI components used across the product.',
          'Integrated REST APIs across 5+ core workflows, handling dynamic JSON data, loading states, and error handling.',
          'Implemented Neucron wallet authentication for secure login and wallet-based access control.',
          'Translated Figma designs into responsive, accessible interfaces.',
          'Debugged UI issues using Chrome DevTools; worked with a 5-person team using Git/GitHub.',
        ],
      },
      {
        title: 'Blockchain Developer Intern & Contributor',
        meta: 'TimeChain Labs',
        date: 'Jun 2024 – Oct 2024',
        points: [
          'Built a full-stack decentralized news portal on BSV using React, Node.js, and PostgreSQL.',
          'Integrated the Neucron Wallet SDK for subscription payments and wallet-balance-based access control.',
          'Contributed to smart-contract concepts and dApp architecture for the decentralized application.',
        ],
      },
      {
        title: 'Season 12 Scholar',
        meta: 'SheFi',
        date: 'Season 12',
        points: [
          'Worked through SheFi Season 12 modules on Web3 fundamentals, DeFi workflows, and wallet-security concepts alongside the cohort.',
          'Applied cohort lessons to how I review smart-contract logic and wallet-security assumptions in my own Solidity projects.',
        ],
      },
    ],
  },
  projects: {
    id: 'projects',
    short: 'Projects',
    heading: 'Selected builds',
    // Descriptions and stacks from the owner's CV (2026-12-04); links from
    // the portfolio repository.
    items: [
      {
        title: 'AgriChain',
        meta: 'Decentralized agriculture marketplace',
        text: 'Farmers sell directly to buyers. Solidity contracts handle listings and payments on Base Sepolia.',
        tags: ['Solidity', 'React.js', 'MetaMask', 'IPFS/Pinata', 'Base Sepolia'],
        links: [
          { label: 'Code', href: `${GITHUB}/AgriChain` },
          { label: 'Live demo', href: 'https://agri-chain-seven.vercel.app/' },
        ],
      },
      {
        title: 'Ragora',
        meta: 'Full-stack AI/RAG knowledge base',
        text: 'Chat with your own PDFs. FastAPI backend, pgvector semantic search, answers from Groq (Llama 3.3 70B).',
        tags: ['Python', 'FastAPI', 'PostgreSQL', 'pgvector', 'Groq API', 'Docker', 'Next.js'],
        links: [{ label: 'Code', href: `${GITHUB}/Ragora` }],
      },
      {
        title: 'ChainPay',
        meta: 'On-chain payroll dashboard',
        text: 'Pays a whole team in one transaction, with access control and duplicate-payment prevention.',
        tags: ['Solidity', 'Foundry', 'Next.js', 'Tailwind CSS', 'Ethers.js'],
        links: [
          { label: 'Code', href: `${GITHUB}/ChainPay` },
          { label: 'Live demo', href: 'https://chain-pay-15p3.vercel.app/' },
        ],
      },
      {
        // A team project: only the owner's own part is claimed, as worded
        // in her CV (pull requests #1 and #2, merged).
        title: 'StealthPay',
        meta: 'Team project · contributor',
        text: 'My part: x402 payment integration (PRs #1 and #2, merged) and the Fuji testnet setup guide.',
        tags: ['Avalanche', 'x402', 'Stealth addresses'],
        links: [
          { label: 'Code', href: 'https://github.com/kilobyte-developer/stealth-pay-team1' },
          { label: 'Live demo', href: 'https://stealth-pay-team1-pearl.vercel.app' },
        ],
      },
    ],
  },
  // The whole journey (owner, 2026-12-04: "mention my all journey"), in
  // stages. Within a stage, entries run oldest first. SheFi, Devcon 8 and
  // ETHGlobal Mumbai have no confirmed dates, so none are shown for them.
  career: {
    id: 'career',
    short: 'Career',
    heading: 'My journey',
    timeline: true,
    disclose: true,
    collapsedGroups: ['Certifications'],
    items: [
      // Degrees from the owner's CV.
      {
        group: 'Education',
        title: 'B.Sc. Computer Science',
        meta: 'RTM Nagpur University',
        date: 'Jul 2020 – Jun 2023',
      },
      {
        title: 'M.Sc. Blockchain Technology',
        meta: 'MIT World Peace University',
        date: 'Jul 2023 – Jun 2025',
      },
      {
        group: 'Industry & programmes',
        title: 'Blockchain Developer Intern & Contributor',
        meta: 'TimeChain Labs',
        date: 'Jun 2024 – Oct 2024',
      },
      { title: 'Frontend Developer Intern', meta: 'TimeChain Labs', date: 'Jan 2025 – Mar 2025' },
      { title: 'Season 12 Scholar', meta: 'SheFi' },
      {
        group: 'Open source',
        title: 'Rootstock contributor',
        meta: 'Rootstock (RSK) · Hacktivator program',
        date: 'May 2026',
        text: 'Built the RSK Bytecode Verifier and CREATE2 Workbench. Wrote the DeFi Developer Guide for the official docs.',
        links: [
          { label: 'Merged PR #480', href: 'https://github.com/rsksmart/devportal/pull/480' },
        ],
      },
      {
        title: 'StealthPay contributor',
        meta: 'Team project',
        date: 'Nov 2026',
        text: 'x402 payment integration (PRs #1 and #2, merged) and the Fuji testnet setup guide.',
        links: [{ label: 'Code', href: 'https://github.com/kilobyte-developer/stealth-pay-team1' }],
      },
      { group: 'Community', title: 'Devcon 8', meta: 'Volunteer · Jio World Centre, Mumbai' },
      { title: 'ETHGlobal Mumbai', meta: 'Participant / hacker' },
      {
        group: 'Certifications',
        title: 'Advanced Web3 Wallet Security',
        meta: 'Cyfrin Updraft',
        date: 'Mar 2026',
        links: [
          {
            label: 'Verify',
            href: 'https://profiles.cyfrin.io/u/janhavi/achievements/advanced-web3-wallet-security',
          },
        ],
      },
      {
        title: 'Full-Stack Web3 Development Crash Course',
        meta: 'Cyfrin Updraft',
        date: 'Mar 2026',
        links: [
          {
            label: 'Verify',
            href: 'https://profiles.cyfrin.io/u/janhavi/achievements/full-stack-web3-development-crash-course',
          },
        ],
      },
      {
        title: 'Blockchain Basics',
        meta: 'Cyfrin Updraft',
        date: 'Jul 2025',
        links: [
          {
            label: 'Verify',
            href: 'https://profiles.cyfrin.io/u/janhavi/achievements/blockchain-basics',
          },
        ],
      },
      {
        title: 'Blockchain Fundamentals',
        meta: '101 Blockchains',
        date: 'Sep 2024',
        links: [
          {
            label: 'Verify',
            href: 'https://www.credential.net/fbfc117c-eeaf-4b63-810b-9d53e5b127cb',
          },
        ],
      },
      {
        title: 'Bitcoin Enterprise Course',
        meta: 'BSV Academy',
        date: 'Jun 2024',
        links: [
          {
            label: 'Verify',
            href: 'https://academy.bsvblockchain.org/student/certificate/5f0f52c0bdb94435e26c6b504e7513ea',
          },
        ],
      },
      {
        title: 'Bitcoin Script Course',
        meta: 'BSV Academy',
        date: 'Jun 2024',
        links: [
          {
            label: 'Verify',
            href: 'https://academy.bsvblockchain.org/student/certificate/5cf0b0751a223522c722f87bc8a9628d',
          },
        ],
      },
      { title: 'Google Cloud Computing Fundamentals', meta: 'Google Cloud Skills Boost' },
    ],
  },
  contact: {
    id: 'contact',
    short: 'Contact',
    heading: "Let's connect",
    // Rendered by ContactPanel from EMAIL, SOCIAL and RESUME_URL.
    items: [],
  },
};
