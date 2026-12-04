import type { Background, RGB } from './types';
import { mix, rgba, sampleGradient } from './util';

/**
 * Spiralling tunnel: rings of folded, shingle-like tiles winding into a
 * vanishing point, inspired by the woven-metal facade photo in the
 * "Unsplash" slot of coolbackgrounds.io. Each ring is a little bigger than the
 * previous one (exponential growth fakes perspective) and slightly rotated,
 * which turns the rings into a spiral. Every tile gets its own light-to-dark
 * gradient so it reads like a bent metal strip.
 */
export const tunnel: Background = {
	id: 'tunnel',
	label: 'Tunnel',
	render({ ctx, width, height, palette, random }) {
		const { base, raw, dark } = palette;
		ctx.fillStyle = rgba(base);
		ctx.fillRect(0, 0, width, height);

		// Light and shadow tones, kept close to the page background for readability.
		const tones: RGB[] = dark
			? [base, mix(base, raw.regular, 0.45), mix(base, raw.dark, 0.6)]
			: [mix(base, raw.regular, 0.42), mix(base, raw.light, 0.22), base];

		// Vanishing point up and to the right, like looking up into the facade.
		const cx = width * (0.6 + random() * 0.1);
		const cy = height * (0.18 + random() * 0.08);
		const squash = 0.72; // vertical squash of the rings = viewing angle
		const tiles = 30;
		const growth = 1.15;
		const twist = 0.15; // radians of rotation per ring -> the spiral
		const maxR = Math.hypot(Math.max(cx, width - cx), Math.max(cy, height - cy) / squash) * 1.1;
		const step = (Math.PI * 2) / tiles;

		const point = (r: number, a: number): [number, number] => [cx + Math.cos(a) * r, cy + Math.sin(a) * r * squash];

		for (let r = 1, ring = 0; r < maxR; r *= growth, ring++) {
			const r2 = r * growth;
			// Inner rings are brighter, like light falling in through the opening.
			const depth = Math.min(1, ring / 28);
			for (let t = 0; t < tiles; t++) {
				const a = t * step + ring * twist;
				const p1 = point(r, a);
				const p2 = point(r, a + step);
				const p3 = point(r2, a + step + twist * 1.6);
				const p4 = point(r2, a + twist * 1.6);

				// Light from the top left: tiles facing it are lighter.
				const facing = (Math.cos(a + step / 2 + Math.PI * 0.75) + 1) / 2;
				const light = dark ? (0.3 + facing * 0.7) * (1 - depth * 0.5) : 1 - (1 - facing) * (0.35 + depth * 0.65);
				const gradient = ctx.createLinearGradient(p1[0], p1[1], p2[0], p2[1]);
				gradient.addColorStop(0, rgba(sampleGradient(tones, light * 0.55)));
				gradient.addColorStop(1, rgba(sampleGradient(tones, light)));

				ctx.fillStyle = gradient;
				ctx.beginPath();
				ctx.moveTo(p1[0], p1[1]);
				ctx.lineTo(p2[0], p2[1]);
				ctx.lineTo(p3[0], p3[1]);
				ctx.lineTo(p4[0], p4[1]);
				ctx.closePath();
				ctx.fill();
			}
		}
	},
};
