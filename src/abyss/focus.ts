import { createStore } from 'zustand/vanilla';

/**
 * The project file's hold on the camera (owner, 2026-12-08, D-048): while a
 * project is open the camera dives into the Projects network toward it, and
 * pulls back out when the file closes.
 *
 * `x` and `y` are where the project sits on screen, 0..1 across and down,
 * so the dive heads for the card the visitor chose.
 */
export interface FocusState {
  readonly project: number | null;
  readonly x: number;
  readonly y: number;
}

export const focus = createStore<FocusState>(() => ({ project: null, x: 0.5, y: 0.5 }));

export const focusActions = {
  open(project: number, x: number, y: number): void {
    focus.setState({ project, x, y });
  },
  close(): void {
    focus.setState({ project: null });
  },
};

/** How far the camera has dived, 0..1 (written by the camera every frame). */
export const dive = { weight: 0 };
