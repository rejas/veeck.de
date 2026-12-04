import { createNoise } from './noise';
import type { Background } from './types';
import { sampleGradient } from './util';

/**
 * Gradient topography: smooth, layered shapes. A low-frequency noise height
 * map is quantised into bands; each band gets a step of the accent gradient
 * and a soft rim highlight, so it reads like stacked paper layers.
 */
export const topography: Background = {
	id: 'topography',
	label: 'Topography',
	render({ ctx, width, height, palette, random }) {
		const noise = createNoise(random);
		const levels = 9;
		// Render at reduced resolution and let the browser upscale smoothly.
		const step = 2;
		const w = Math.ceil(width / step);
		const h = Math.ceil(height / step);
		const image = ctx.createImageData(w, h);
		const data = image.data;
		const stops = [palette.base, ...palette.accents];
		const bands = Array.from({ length: levels }, (_, i) => sampleGradient(stops, i / (levels - 1)));
		const freq = 1 / 260;

		for (let y = 0; y < h; y++) {
			for (let x = 0; x < w; x++) {
				const px = x * step;
				const py = y * step;
				// Two octaves plus a diagonal bias so layers rise towards a corner.
				let v = noise(px * freq, py * freq, 0.3) * 0.75 + noise(px * freq * 2.3, py * freq * 2.3, 4.2) * 0.25;
				v = v * 0.7 + ((px / width) * 0.4 + (py / height) * 0.6) * 0.3;
				const scaled = Math.min(levels - 1e-6, Math.max(0, (v - 0.25) * 2 * levels));
				const band = Math.floor(scaled);
				const frac = scaled - band;
				const c = bands[band];
				// Darken just below each band edge to fake a drop shadow.
				const shade = frac < 0.12 ? (palette.dark ? 0.82 : 0.94) : 1;
				const o = (x + y * w) * 4;
				data[o] = c[0] * shade;
				data[o + 1] = c[1] * shade;
				data[o + 2] = c[2] * shade;
				data[o + 3] = 255;
			}
		}

		const tmp = document.createElement('canvas');
		tmp.width = w;
		tmp.height = h;
		tmp.getContext('2d')!.putImageData(image, 0, 0);
		ctx.imageSmoothingEnabled = true;
		ctx.imageSmoothingQuality = 'high';
		ctx.drawImage(tmp, 0, 0, width, height);
	},
};
