import { particles } from './particles';
import { perlin } from './perlin';
import { photo } from './photo';
import { topography } from './topography';
import { trianglify } from './trianglify';
import type { Background } from './types';

/** Order matches the picker. `classic` (the old image art) is handled in CSS. */
export const backgrounds: Background[] = [trianglify, particles, perlin, topography, photo];

export const CLASSIC = 'classic';
export const DEFAULT_BACKGROUND = perlin.id;
export const STORAGE_KEY = 'background';

export const options = [...backgrounds.map(({ id, label }) => ({ id, label })), { id: CLASSIC, label: 'Classic' }];

export const findBackground = (id: string | null | undefined) => backgrounds.find((b) => b.id === id);
