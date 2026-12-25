import type { Background, RGB, RenderContext } from './types';
import { mix, rgba, sampleGradient } from './util';

/**
 * Spiralling tunnel: rings of folded, shingle-like tiles winding into a
 * vanishing point, inspired by the woven-metal facade photo in the
 * "Unsplash" slot of coolbackgrounds.io. Each ring is a little bigger than the
 * previous one (exponential growth fakes perspective) and slightly rotated,
 * which turns the rings into a spiral. Every tile gets its own light-to-dark
 * fold (a lit and a shaded half) so it reads like a bent metal strip. Animated, the rings travel
 * outwards (an endless flight into the tunnel) while the spiral slowly turns.
 */
function scene({ ctx, width, height, palette, random }: RenderContext, seams: boolean) {
	const { base, lines, readable, dark } = palette;
	// Light and shadow tones, kept close to the page background for readability.
	const tones: RGB[] = (
		dark
			? [base, mix(base, lines.regular, 0.6), lines.dark]
			: [mix(base, lines.regular, 0.7), mix(base, lines.light, 0.35), base]
	).map(readable);
	const background = rgba(base);

	// Vanishing point up and to the right, like looking up into the facade.
	const cx = width * (0.6 + random() * 0.1);
	const cy = height * (0.18 + random() * 0.08);
	const squash = 0.72; // vertical squash of the rings = viewing angle
	const tiles = 30;
	const growth = 1.15;
	const twist = 0.15; // radians of rotation per ring -> the spiral
	const maxR = Math.hypot(Math.max(cx, width - cx), Math.max(cy, height - cy) / squash) * 1.1;
	const rings = Math.ceil(Math.log(maxR) / Math.log(growth)) + 1;
	const step = (Math.PI * 2) / tiles;

	const point = (r: number, a: number): [number, number] => [cx + Math.cos(a) * r, cy + Math.sin(a) * r * squash];

	const tri = (a: [number, number], b: [number, number], c: [number, number], color: string) => {
		ctx.fillStyle = color;
		ctx.beginPath();
		ctx.moveTo(a[0], a[1]);
		ctx.lineTo(b[0], b[1]);
		ctx.lineTo(c[0], c[1]);
		ctx.closePath();
		ctx.fill();
		if (seams) {
			ctx.strokeStyle = color; // same-colour hairline hides anti-aliasing seams
			ctx.stroke();
		}
	};

	return (time: number) => {
		ctx.lineWidth = 0.75;
		ctx.fillStyle = background;
		ctx.fillRect(0, 0, width, height);

		// Rings move outwards by one ring every few seconds; the fractional
		// part shifts every ring a bit, the integer part is invisible because
		// all rings look alike.
		const travel = (time * 0.18) % 1;
		const spin = time * 0.04;

		for (let ring = -1; ring < rings; ring++) {
			const k = ring + travel;
			const r = growth ** k;
			const r2 = r * growth;
			if (r2 < 2) continue; // sub-pixel rings in the vanishing point
			// Inner rings are brighter, like light falling in through the opening.
			const depth = Math.min(1, Math.max(0, k / 28));
			for (let t = 0; t < tiles; t++) {
				const a = t * step + k * twist + spin;
				const p1 = point(r, a);
				const p2 = point(r, a + step);
				const p3 = point(r2, a + step + twist * 1.6);
				const p4 = point(r2, a + twist * 1.6);

				// Light from the top left: tiles facing it are lighter.
				const facing = (Math.cos(a + step / 2 + Math.PI * 0.75) + 1) / 2;
				const light = dark ? (0.3 + facing * 0.7) * (1 - depth * 0.5) : 1 - (1 - facing) * (0.35 + depth * 0.65);
				// Each tile is folded along its diagonal: a lit and a shaded half.
				// Two flat fills are far cheaper per frame than a gradient per tile.
				tri(p1, p2, p3, rgba(sampleGradient(tones, light)));
				tri(p1, p3, p4, rgba(sampleGradient(tones, light * 0.6)));
			}
		}
	};
}

export const tunnel: Background = {
	id: 'tunnel',
	label: 'Tunnel',
	render(rc) {
		scene(rc, true)(0);
	},
	animate(rc) {
		const draw = scene(rc, false); // moving: seams are invisible, skip the extra strokes
		return { frame: (time) => draw(time) };
	},
};
