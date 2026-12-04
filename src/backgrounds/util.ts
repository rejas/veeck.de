import type { Palette, RGB } from './types';

/** Small, fast seeded PRNG (mulberry32). */
export function createRandom(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export const mix = (a: RGB, b: RGB, t: number): RGB => [
	a[0] + (b[0] - a[0]) * t,
	a[1] + (b[1] - a[1]) * t,
	a[2] + (b[2] - a[2]) * t,
];

export const rgba = (c: RGB, alpha = 1) =>
	`rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${alpha})`;

/** Sample a multi-stop gradient at t in [0, 1]. */
export function sampleGradient(stops: RGB[], t: number): RGB {
	const clamped = Math.min(1, Math.max(0, t));
	const scaled = clamped * (stops.length - 1);
	const i = Math.min(stops.length - 2, Math.floor(scaled));
	return mix(stops[i], stops[i + 1], scaled - i);
}

function parseColor(raw: string, fallback: RGB): RGB {
	const value = raw.trim();
	const hex = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
	if (hex) {
		const full =
			hex[1].length === 3
				? hex[1]
						.split('')
						.map((c) => c + c)
						.join('')
				: hex[1];
		const int = parseInt(full, 16);
		return [(int >> 16) & 255, (int >> 8) & 255, int & 255];
	}
	const rgb = value.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
	if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
	return fallback;
}

/**
 * Build the palette from the current design tokens, so backgrounds follow the
 * light/dark theme and the per-section `data-accent` colours automatically.
 */
export function readPalette(): Palette {
	const style = getComputedStyle(document.documentElement);
	const get = (name: string, fallback: RGB) => parseColor(style.getPropertyValue(name), fallback);
	const dark = document.documentElement.classList.contains('theme-dark');

	const base = get('--gray-999', dark ? [9, 11, 17] : [255, 255, 255]);
	const raw = {
		light: get('--accent-light', [197, 97, 246]),
		regular: get('--accent-regular', [118, 17, 166]),
		dark: get('--accent-dark', [28, 0, 86]),
	};
	// Keep the art calm enough for text on top: blend accents into the base.
	// (In dark mode the tokens are flipped, so `light` is the deepest tone.)
	const strength = dark ? [0.55, 0.45, 0.3] : [0.22, 0.3, 0.38];
	const accents = [raw.light, raw.regular, raw.dark].map((c, i) => mix(base, c, strength[i]));

	return { base, accents, raw, dark };
}
