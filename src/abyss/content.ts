import type { StopId } from './journey.ts';
import agrichainShot from '../assets/projects/agrichain.jpg';
import chainpayShot from '../assets/projects/chainpay.jpg';
import stealthpayShot from '../assets/projects/stealthpay.jpg';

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
  /**
   * Projects: how the parts connect, one named chain of steps per flow
   * (drawn in the project file). Steps use the CV's own terms (D-048).
   */
  readonly flows?: readonly Flow[];
  /**
   * Project cards (owner, 2026-12-09, after the reference's card; D-050).
   * Role and year only as the owner gives them; until then the card leaves
   * them out (a marked placeholder shows on the dev server only).
   */
  readonly role?: string;
  readonly year?: string;
  /** Short features: up to five, a few words each. */
  readonly features?: readonly string[];
  /** The features panel's heading when it is not "Features" (a team project: "My part"). */
  readonly featuresTitle?: string;
  /** One short paragraph, approved by the owner (D-051). */
  readonly challenge?: string;
  /** The live demo's first screen (captured 2026-12-09). */
  readonly image?: { readonly src: string; readonly alt: string };
}

export interface Flow {
  readonly name: string;
  readonly steps: readonly string[];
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
    // Facts from the owner's CV (2026-12-04) and the projects' own code and
    // Git history (read 2026-12-09); links from the portfolio repository.
    // Roles and years: the owner's (2026-12-10), years checked against Git.
    // Wording follows the reference's lengths (owner, 2026-12-10, D-051): a
    // one-sentence description, features of a few words, challenges as one
    // short paragraph. The CV's full bullets stay in the CV.
    items: [
      {
        title: 'AgriChain',
        meta: 'Decentralized agriculture marketplace',
        role: 'Independent Full-Stack Developer & Product Builder',
        year: '2025',
        text: 'A decentralized marketplace where farmers list harvests and buyers pay them directly on-chain.',
        features: [
          'Farmer profiles',
          'Harvest listings',
          'Direct on-chain payments',
          'IPFS listing storage',
          'Wallet connection',
        ],
        challenge:
          'On-chain storage is costly, so photos and details live on IPFS with only a reference in the contract. Each harvest is marked sold before payment, so it can’t sell twice.',
        image: {
          src: agrichainShot,
          alt: 'AgriChain live demo: the home page, headed “empowering farmers through blockchain”, with a Connect Wallet button.',
        },
        flows: [
          {
            name: 'Trade',
            steps: ['Next.js marketplace', 'MetaMask wallet', 'Solidity contracts · Base Sepolia'],
          },
          { name: 'Storage', steps: ['Listing data', 'IPFS / Pinata'] },
        ],
        tags: ['Solidity', 'Next.js', 'MetaMask', 'IPFS/Pinata', 'Base Sepolia'],
        links: [
          { label: 'GitHub', href: `${GITHUB}/AgriChain` },
          { label: 'Live demo', href: 'https://agri-chain-seven.vercel.app/' },
        ],
      },
      {
        title: 'Ragora',
        meta: 'Full-stack AI/RAG knowledge base',
        role: 'Full-Stack & AI Developer',
        year: '2026',
        text: 'A knowledge base where you upload PDFs and chat with them, with answers grounded in your documents.',
        features: [
          'PDF upload and processing',
          'Semantic search (pgvector)',
          'Grounded AI chat',
          'JWT authentication',
          'Live processing status',
        ],
        challenge:
          'Prisma can’t store vector columns, so embeddings are written and searched with raw SQL in pgvector. Heavy PDF processing runs off the request loop, and scanned PDFs fail clearly.',
        flows: [
          {
            name: 'Ask a document',
            steps: [
              'PDF extraction',
              'Chunking',
              'Embeddings · 384-d',
              'pgvector search',
              'Groq · Llama 3.3 70B',
            ],
          },
          {
            name: 'Backend layers',
            steps: ['Routers', 'Services', 'Prisma data access', 'PostgreSQL'],
          },
        ],
        tags: [
          'Python',
          'FastAPI',
          'PostgreSQL',
          'pgvector',
          'Prisma',
          'Sentence Transformers',
          'Groq API',
          'Docker',
          'Next.js',
          'TypeScript',
          'Tailwind CSS',
        ],
        links: [{ label: 'GitHub', href: `${GITHUB}/Ragora` }],
      },
      {
        title: 'ChainPay',
        meta: 'On-chain payroll dashboard',
        role: 'Blockchain Developer',
        year: '2025',
        text: 'An on-chain payroll dashboard that pays a whole team in one transaction.',
        features: [
          'Batch salary payments',
          'Employer-only controls',
          'Double-pay protection',
          'Payroll dashboard',
          'Foundry-tested contracts',
        ],
        challenge:
          'A salary must never be paid twice in one cycle, so the contract checks the due date and records the payment before moving funds. Salaries stay in the employer’s wallet until paid.',
        image: {
          src: chainpayShot,
          alt: 'ChainPay live demo: the landing page, headed “Automate Payroll On-Chain”, beside a preview of employee salaries.',
        },
        flows: [
          {
            name: 'Payroll run',
            steps: [
              'Next.js admin dashboard',
              'MetaMask / Ethers.js',
              'Payroll contract',
              'One transaction pays the team',
            ],
          },
        ],
        tags: ['Solidity', 'Foundry', 'Next.js', 'Tailwind CSS', 'Ethers.js'],
        links: [
          { label: 'GitHub', href: `${GITHUB}/ChainPay` },
          { label: 'Live demo', href: 'https://chain-pay-15p3.vercel.app/' },
        ],
      },
      {
        // A team project: the card claims only the owner's own part, pull
        // requests #1 and #2 (merged 2026-11-13), and shows the team's system
        // and the owner's x402 rail as separate rows (owner, 2026-12-10).
        title: 'StealthPay',
        meta: 'Stealth-address payments · team project',
        role: 'Contributor',
        year: '2026',
        text: 'A team’s stealth-address payments app on Avalanche. I added a USDC payment rail using x402 (two merged PRs).',
        featuresTitle: 'My part',
        features: [
          'x402 USDC payment rail',
          'EIP-3009 signature checks',
          'Facilitator settlement',
          'ERC-5564 announcement relayer',
          'Fuji testnet setup guide',
        ],
        challenge:
          'x402 settles outside the team’s router, so the ERC-5564 announcement waits for a receipt-confirmed transfer. Each stealth address takes one payment, and lost facilitator replies are recovered from the chain.',
        image: {
          src: stealthpayShot,
          alt: 'StealthPay live demo: the home page, headed “Your wallet. Your privacy. Your control.”, above a diagram of one-time stealth addresses.',
        },
        flows: [
          {
            name: 'Team’s system',
            steps: [
              'Stealth address (browser)',
              'Payment router · AVAX / stUSD',
              'ERC-5564 announcement',
              'Receiver’s scanner',
            ],
          },
          {
            name: 'My part · x402 rail',
            steps: [
              '402 payment request',
              'EIP-3009 USDC signature',
              'Facilitator settles',
              'Relayer announces (ERC-5564)',
            ],
          },
        ],
        tags: ['Next.js', 'TypeScript', 'viem', 'x402', 'EIP-3009', 'ERC-5564', 'Avalanche Fuji'],
        links: [
          { label: 'GitHub', href: 'https://github.com/kilobyte-developer/stealth-pay-team1' },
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
