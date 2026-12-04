import { createNoise } from './noise';
import type { Animation, Background, RGB, RenderContext } from './types';
import { rgba } from './util';

/**
 * Perlin-noise flow field (from the `perlin` branch): particles drift along a
 * noise vector field and leave faint trails. The static version simply lets
 * the simulation run for a fixed number of steps and keeps all trails, which
 * produces the characteristic hair-like streams in one frame.
 *
 * Animated, it behaves like the original sketch: the field slowly evolves
 * (third noise dimension = time), particles keep following it and old trails
 * dissolve, so the static frame gradually turns into a living flow.
 */
export const perlin: Background = {
	id: 'perlin',
	label: 'Perlin flow',
	animate: animateFlow,
	render({ ctx, width, height, palette, random }) {
		ctx.fillStyle = rgba(palette.base);
		ctx.fillRect(0, 0, width, height);

		const noise = createNoise(random);
		const inc = 0.08; // noise step between grid cells
		const scl = 16; // grid cell size in px
		const maxSpeed = 1.4;
		// Short trails from many particles give an even, hair-like texture; long
		// trails would all collapse into the field's few attractor lines.
		const steps = 55;
		const alpha = palette.dark ? 0.16 : 0.12;

		const cols = Math.floor(width / scl) + 1;
		const rows = Math.floor(height / scl) + 1;
		const field = new Float32Array(cols * rows * 2);
		for (let y = 0; y < rows; y++) {
			for (let x = 0; x < cols; x++) {
				const angle = noise(x * inc, y * inc, 0) * Math.PI * 4;
				field[(x + y * cols) * 2] = Math.cos(angle);
				field[(x + y * cols) * 2 + 1] = Math.sin(angle);
			}
		}

		const colors: RGB[] = [palette.lines.light, palette.lines.regular];
		const count = Math.min(3000, Math.round((width * height) / 450));
		ctx.lineWidth = 1;
		ctx.lineCap = 'round';

		for (let c = 0; c < colors.length; c++) {
			ctx.strokeStyle = rgba(colors[c], alpha);
			for (let i = c; i < count; i += colors.length) {
				let x = random() * width;
				let y = random() * height;
				let vx = 0;
				let vy = 0;
				ctx.beginPath();
				ctx.moveTo(x, y);
				for (let s = 0; s < steps; s++) {
					const idx = (Math.floor(x / scl) + Math.floor(y / scl) * cols) * 2;
					vx += field[idx] ?? 0;
					vy += field[idx + 1] ?? 0;
					const mag = Math.hypot(vx, vy);
					if (mag > maxSpeed) {
						vx = (vx / mag) * maxSpeed;
						vy = (vy / mag) * maxSpeed;
					}
					x += vx;
					y += vy;
					if (x < 0 || x > width || y < 0 || y > height) {
						// Wrap around like the original sketch, starting a new sub-path.
						x = (x + width) % width;
						y = (y + height) % height;
						ctx.moveTo(x, y);
						continue;
					}
					ctx.lineTo(x, y);
				}
				ctx.stroke();
			}
		}
	},
};

function animateFlow({ ctx, width, height, palette, random }: RenderContext): Animation {
	const noise = createNoise(random);
	const inc = 0.08;
	const scl = 16;
	const maxSpeed = 1.4; // px per 60 fps frame, like the original sketch
	const alpha = palette.dark ? 0.2 : 0.16;
	const cols = Math.floor(width / scl) + 1;
	const rows = Math.floor(height / scl) + 1;
	const field = new Float32Array(cols * rows * 2);
	const strokes = [rgba(palette.lines.light, alpha), rgba(palette.lines.regular, alpha)];
	const count = Math.min(1400, Math.round((width * height) / 800));

	const particles = Array.from({ length: count }, (_, i) => {
		const x = random() * width;
		const y = random() * height;
		return { x, y, px: x, py: y, vx: 0, vy: 0, color: i % strokes.length };
	});

	ctx.lineWidth = 1;
	ctx.lineCap = 'round';

	let sinceCleanup = 0;

	return {
		frame(time, delta) {
			const steps = delta * 60; // movement independent of the frame-rate cap
			const fade = Math.min(1, 0.012 * steps);

			// Dissolve old trails. The canvas sits on the page background, so
			// erasing to transparent reveals exactly the same colour.
			ctx.globalCompositeOperation = 'destination-out';
			ctx.fillStyle = `rgba(0, 0, 0, ${fade})`;
			ctx.fillRect(0, 0, width, height);
			ctx.globalCompositeOperation = 'source-over';

			// 8-bit alpha never fades all the way: once alpha * fade < 0.5 the
			// value stops dropping, so faint ghost trails would pile up. Every
			// few seconds, clear whatever is stuck below that threshold.
			sinceCleanup += delta;
			if (sinceCleanup > 3 && fade > 0) {
				sinceCleanup = 0;
				const { width: w, height: h } = ctx.canvas;
				const image = ctx.getImageData(0, 0, w, h);
				const px = image.data;
				const threshold = Math.ceil(0.5 / fade) + 2;
				for (let i = 3; i < px.length; i += 4) if (px[i] < threshold) px[i] = 0;
				ctx.putImageData(image, 0, 0);
			}

			const z = time * 0.09;
			for (let y = 0; y < rows; y++) {
				for (let x = 0; x < cols; x++) {
					const angle = noise(x * inc, y * inc, z) * Math.PI * 4;
					field[(x + y * cols) * 2] = Math.cos(angle);
					field[(x + y * cols) * 2 + 1] = Math.sin(angle);
				}
			}

			// Particles bunch up in the field's attractor lines over time;
			// respawning a few per frame keeps the whole screen covered.
			const respawn = Math.ceil(count * 0.004 * steps);
			for (let i = 0; i < respawn; i++) {
				const p = particles[Math.floor(random() * count)];
				p.x = random() * width;
				p.y = random() * height;
				p.vx = 0;
				p.vy = 0;
			}

			for (let c = 0; c < strokes.length; c++) {
				ctx.strokeStyle = strokes[c];
				ctx.beginPath();
				for (const p of particles) {
					if (p.color !== c) continue;
					const idx = (Math.floor(p.x / scl) + Math.floor(p.y / scl) * cols) * 2;
					p.vx += (field[idx] ?? 0) * steps;
					p.vy += (field[idx + 1] ?? 0) * steps;
					const mag = Math.hypot(p.vx, p.vy);
					if (mag > maxSpeed) {
						p.vx = (p.vx / mag) * maxSpeed;
						p.vy = (p.vy / mag) * maxSpeed;
					}
					p.px = p.x;
					p.py = p.y;
					p.x += p.vx * steps;
					p.y += p.vy * steps;
					if (p.x < 0 || p.x > width || p.y < 0 || p.y > height) {
						p.x = (p.x + width) % width;
						p.y = (p.y + height) % height;
						continue; // no line across the screen when wrapping
					}
					ctx.moveTo(p.px, p.py);
					ctx.lineTo(p.x, p.y);
				}
				ctx.stroke();
			}
		},
	};
}
