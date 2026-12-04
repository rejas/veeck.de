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

const luminance = (c: RGB) => {
	const [r, g, b] = c.map((v) => {
		const s = v / 255;
		return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const contrast = (a: RGB, b: RGB) => {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
};

/** WCAG AA for normal text (4.5), plus a margin for blending and 8-bit rounding. */
const MIN_CONTRAST = 4.7;
/**
 * Thin lines and dots only cross text instead of sitting behind it, so they
 * get the looser 3:1 (WCAG non-text contrast), again with a small margin.
 */
const MIN_LINE_CONTRAST = 3.2;

/**
 * Returns `color`, pulled towards `base` just far enough that `text` stays
 * readable on top of it (binary search on the mix factor).
 */
function makeReadable(base: RGB, text: RGB, min = MIN_CONTRAST) {
	return (color: RGB): RGB => {
		if (contrast(color, text) >= min) return color;
		let lo = 0;
		let hi = 1;
		for (let i = 0; i < 12; i++) {
			const mid = (lo + hi) / 2;
			if (contrast(mix(base, color, mid), text) >= min) lo = mid;
			else hi = mid;
		}
		return mix(base, color, lo);
	};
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
	// Text sits on top of the art everywhere, so every colour a background
	// paints must keep the muted text colour (`--gray-300`, the weakest text
	// token) at WCAG AA contrast.
	const text = get('--gray-300', dark ? [163, 172, 200] : [80, 93, 132]);
	const readable = makeReadable(base, text);

	// Blend accents into the base for calm surfaces.
	// (In dark mode the tokens are flipped, so `light` is the deepest tone.)
	const strength = dark ? [0.55, 0.45, 0.3] : [0.22, 0.3, 0.38];
	const accents = [raw.light, raw.regular, raw.dark].map((c, i) => readable(mix(base, c, strength[i])));
	const readableLine = makeReadable(base, text, MIN_LINE_CONTRAST);
	const lines = {
		light: readableLine(raw.light),
		regular: readableLine(raw.regular),
		dark: readableLine(raw.dark),
	};

	return { base, accents, lines, readable, dark };
}
