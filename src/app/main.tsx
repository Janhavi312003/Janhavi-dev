import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AbyssShell } from '../abyss/AbyssShell.tsx';
import { GlowCursor } from '../abyss/GlowCursor.tsx';
import { PointerMotes } from '../abyss/PointerMotes.tsx';
import { SceneHost } from '../engine/SceneHost.tsx';
// Self-hosted variable fonts (owner choice, D-035): no third-party requests.
import '@fontsource-variable/inter';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/jetbrains-mono';
import '../styles/global.css';

// Prototype P1: the journey shell replaces the hub-and-spoke Shell and its
// router. The old Shell stays in the codebase, unused, until P4 decides.
const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found');
}

createRoot(rootElement).render(
  <StrictMode>
    {/* One persistent 3D layer behind the HTML interface. */}
    <SceneHost />
    {/* Beads trailing the cursor or finger, between the scene and the text. */}
    <PointerMotes />
    <AbyssShell />
    {/* Mouse only: a glowing ring in place of the system cursor. */}
    <GlowCursor />
  </StrictMode>,
);
