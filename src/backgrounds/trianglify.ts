import { createNoise } from './noise';
import type { Background, RenderContext } from './types';
import { rgba, sampleGradient } from './util';

/**
 * Low-poly triangles in the spirit of Trianglify: a jittered point grid split
 * into triangles, each filled with the diagonal accent gradient sampled at its
 * centroid plus a little noise-based shading for depth. Animated, every point
 * sways on its own slow orbit, so the mesh gently breathes and the facets
 * shift colour as they move.
 */
function scene({ ctx, width, height, palette, random }: RenderContext) {
	const cell = Math.max(60, Math.min(width, height) / 9);
	const cols = Math.ceil(width / cell) + 2;
	const rows = Math.ceil(height / cell) + 2;
	const jitter = cell * 0.4;
	const sway = cell * 0.18;
	const noise = createNoise(random);
	const stops = [palette.base, ...palette.accents];

	const points = Array.from({ length: rows }, (_, y) =>
		Array.from({ length: cols }, (_, x) => ({
			x: (x - 1) * cell + (random() * 2 - 1) * jitter,
			y: (y - 1) * cell + (random() * 2 - 1) * jitter,
			phase: random() * Math.PI * 2,
			speed: 0.25 + random() * 0.35,
		})),
	);
	const pos = points.map((row) => row.map(() => [0, 0] as [number, number]));

	const fill = (a: [number, number], b: [number, number], c: [number, number], time: number) => {
		const cx = (a[0] + b[0] + c[0]) / 3;
		const cy = (a[1] + b[1] + c[1]) / 3;
		// Diagonal gradient from top-left to bottom-right, like the old hero art.
		const t = (cx / width) * 0.55 + (cy / height) * 0.45;
		const shade = (noise(cx / 220, cy / 220, 0.5 + time * 0.05) - 0.5) * 0.35;
		const color = rgba(sampleGradient(stops, t + shade));
		ctx.fillStyle = color;
		ctx.strokeStyle = color;
		ctx.beginPath();
		ctx.moveTo(a[0], a[1]);
		ctx.lineTo(b[0], b[1]);
		ctx.lineTo(c[0], c[1]);
		ctx.closePath();
		ctx.fill();
		// Hairline stroke in the same colour hides anti-aliasing seams.
		ctx.stroke();
	};

	return (time: number) => {
		ctx.lineWidth = 0.75;
		for (let y = 0; y < rows; y++) {
			for (let x = 0; x < cols; x++) {
				const p = points[y][x];
				const angle = p.phase + time * p.speed;
				pos[y][x][0] = p.x + Math.cos(angle) * sway;
				pos[y][x][1] = p.y + Math.sin(angle * 1.3) * sway;
			}
		}
		for (let y = 0; y < rows - 1; y++) {
			for (let x = 0; x < cols - 1; x++) {
				const tl = pos[y][x];
				const tr = pos[y][x + 1];
				const bl = pos[y + 1][x];
				const br = pos[y + 1][x + 1];
				// Alternate the split direction for a less regular mesh.
				if ((x + y) % 2 === 0) {
					fill(tl, tr, br, time);
					fill(tl, br, bl, time);
				} else {
					fill(tl, tr, bl, time);
					fill(tr, br, bl, time);
				}
			}
		}
	};
}

export const trianglify: Background = {
	id: 'trianglify',
	label: 'Triangles',
	render(rc) {
		scene(rc)(0);
	},
	animate(rc) {
		const draw = scene(rc);
		return { frame: (time) => draw(time) };
	},
};
