import { particles } from './particles';
import { perlin } from './perlin';
import { topography } from './topography';
import { trianglify } from './trianglify';
import { tunnel } from './tunnel';
import type { Background } from './types';

/** Order matches the picker. `classic` (the old image art) is handled in CSS. */
export const backgrounds: Background[] = [trianglify, particles, perlin, topography, tunnel];

export const CLASSIC = 'classic';
export const DEFAULT_BACKGROUND = perlin.id;
export const STORAGE_KEY = 'background';
/** 'on' | 'off'; when unset, motion follows prefers-reduced-motion. */
export const MOTION_KEY = 'background-motion';

export const options = [...backgrounds.map(({ id, label }) => ({ id, label })), { id: CLASSIC, label: 'Classic' }];

export const findBackground = (id: string | null | undefined) => backgrounds.find((b) => b.id === id);
