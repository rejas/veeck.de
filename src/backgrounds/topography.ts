import { createNoise } from './noise';
import type { Background, RenderContext } from './types';
import { sampleGradient } from './util';

/**
 * Gradient topography: smooth, layered shapes. A low-frequency noise height
 * map is quantised into bands; each band gets a step of the accent gradient
 * and a soft rim highlight, so it reads like stacked paper layers. Animated,
 * the height map drifts through the third noise dimension, so the layers
 * slowly grow, merge and recede like a shifting landscape.
 */
function scene({ ctx, width, height, palette, random }: RenderContext, step: number) {
	const noise = createNoise(random);
	const levels = 9;
	// Render at reduced resolution and let the browser upscale smoothly.
	const w = Math.ceil(width / step);
	const h = Math.ceil(height / step);
	const tmp = document.createElement('canvas');
	tmp.width = w;
	tmp.height = h;
	const tctx = tmp.getContext('2d')!;
	const stops = [palette.base, ...palette.accents];
	const bands = Array.from({ length: levels }, (_, i) => sampleGradient(stops, i / (levels - 1)));
	const freq = 1 / 260;

	return (time: number) => {
		const image = tctx.createImageData(w, h);
		const data = image.data;

		for (let y = 0; y < h; y++) {
			for (let x = 0; x < w; x++) {
				const px = x * step;
				const py = y * step;
				// Two octaves plus a diagonal bias so layers rise towards a corner.
				let v =
					noise(px * freq, py * freq, 0.3 + time * 0.03) * 0.75 +
					noise(px * freq * 2.3, py * freq * 2.3, 4.2 + time * 0.05) * 0.25;
				v = v * 0.7 + ((px / width) * 0.4 + (py / height) * 0.6) * 0.3;
				const scaled = Math.min(levels - 1e-6, Math.max(0, (v - 0.25) * 2 * levels));
				const band = Math.floor(scaled);
				const frac = scaled - band;
				// Blend into the band below right at the edge: soft, anti-aliased
				// contours even at low resolution, plus a darker rim as drop shadow.
				const edge = Math.min(1, frac / 0.14);
				const lower = bands[Math.max(0, band - 1)];
				const upper = bands[band];
				const shade = 1 - (1 - edge) * (palette.dark ? 0.18 : 0.06);
				const blend = edge * edge * (3 - 2 * edge);
				const c0 = (lower[0] + (upper[0] - lower[0]) * blend) * shade;
				const c1 = (lower[1] + (upper[1] - lower[1]) * blend) * shade;
				const c2 = (lower[2] + (upper[2] - lower[2]) * blend) * shade;
				const o = (x + y * w) * 4;
				data[o] = c0;
				data[o + 1] = c1;
				data[o + 2] = c2;
				data[o + 3] = 255;
			}
		}

		tctx.putImageData(image, 0, 0);
		ctx.imageSmoothingEnabled = true;
		ctx.imageSmoothingQuality = 'high';
		ctx.drawImage(tmp, 0, 0, width, height);
	};
}

export const topography: Background = {
	id: 'topography',
	label: 'Topography',
	// Per-pixel work: a low frame rate and resolution keep it cheap, and the
	// motion is slow enough that it still looks smooth.
	fps: 15,
	render(rc) {
		scene(rc, 2)(0);
	},
	animate(rc) {
		const draw = scene(rc, 3);
		return { frame: (time) => draw(time) };
	},
};
