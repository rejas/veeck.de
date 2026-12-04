import { createNoise } from './noise';
import type { Background } from './types';
import { rgba, sampleGradient } from './util';

/**
 * Low-poly triangles in the spirit of Trianglify: a jittered point grid split
 * into triangles, each filled with the diagonal accent gradient sampled at its
 * centroid plus a little noise-based shading for depth.
 */
export const trianglify: Background = {
	id: 'trianglify',
	label: 'Triangles',
	render({ ctx, width, height, palette, random }) {
		const cell = Math.max(60, Math.min(width, height) / 9);
		const cols = Math.ceil(width / cell) + 2;
		const rows = Math.ceil(height / cell) + 2;
		const jitter = cell * 0.4;
		const noise = createNoise(random);

		const points: [number, number][][] = [];
		for (let y = 0; y < rows; y++) {
			const row: [number, number][] = [];
			for (let x = 0; x < cols; x++) {
				row.push([(x - 1) * cell + (random() * 2 - 1) * jitter, (y - 1) * cell + (random() * 2 - 1) * jitter]);
			}
			points.push(row);
		}

		const stops = [palette.base, ...palette.accents];
		const fill = (a: [number, number][]) => {
			const cx = (a[0][0] + a[1][0] + a[2][0]) / 3;
			const cy = (a[0][1] + a[1][1] + a[2][1]) / 3;
			// Diagonal gradient from top-left to bottom-right, like the old hero art.
			const t = (cx / width) * 0.55 + (cy / height) * 0.45;
			const shade = (noise(cx / 220, cy / 220, 0.5) - 0.5) * 0.35;
			const c = sampleGradient(stops, t + shade);
			ctx.fillStyle = rgba(c);
			ctx.strokeStyle = rgba(c);
			ctx.beginPath();
			ctx.moveTo(a[0][0], a[0][1]);
			ctx.lineTo(a[1][0], a[1][1]);
			ctx.lineTo(a[2][0], a[2][1]);
			ctx.closePath();
			ctx.fill();
			// Hairline stroke in the same colour hides anti-aliasing seams.
			ctx.lineWidth = 0.75;
			ctx.stroke();
		};

		for (let y = 0; y < rows - 1; y++) {
			for (let x = 0; x < cols - 1; x++) {
				const tl = points[y][x];
				const tr = points[y][x + 1];
				const bl = points[y + 1][x];
				const br = points[y + 1][x + 1];
				// Alternate the split direction for a less regular mesh.
				if ((x + y) % 2 === 0) {
					fill([tl, tr, br]);
					fill([tl, br, bl]);
				} else {
					fill([tl, tr, bl]);
					fill([tr, br, bl]);
				}
			}
		}
	},
};
