import { particles } from './particles';
import { perlin } from './perlin';
import { topography } from './topography';
import { trianglify } from './trianglify';
import { tunnel } from './tunnel';
import type { Background } from './types';

/** Order matches the picker. */
export const backgrounds: Background[] = [trianglify, particles, perlin, topography, tunnel];

export const DEFAULT_BACKGROUND = perlin.id;
/**
 * sessionStorage keys: the style (and its random seed) is picked at random on
 * every fresh page load and kept while navigating within the site.
 */
export const STORAGE_KEY = 'background';
export const SEED_KEY = 'background-seed';
/** Timestamp set when an internal link is clicked, so the next page keeps the style. */
export const NAV_KEY = 'background-nav';
/** localStorage, 'on' | 'off'; when unset, motion follows prefers-reduced-motion. */
export const MOTION_KEY = 'background-motion';

export const options = backgrounds.map(({ id, label }) => ({ id, label }));

export const findBackground = (id: string | null | undefined) => backgrounds.find((b) => b.id === id);
