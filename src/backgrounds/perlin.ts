import { createNoise } from './noise';
import type { Background, RGB } from './types';
import { rgba } from './util';

/**
 * Perlin-noise flow field (from the `perlin` branch): particles drift along a
 * noise vector field and leave faint trails. The static version simply lets
 * the simulation run for a fixed number of steps and keeps all trails, which
 * produces the characteristic hair-like streams in one frame.
 */
export const perlin: Background = {
	id: 'perlin',
	label: 'Perlin flow',
	render({ ctx, width, height, palette, random }) {
		ctx.fillStyle = rgba(palette.base);
		ctx.fillRect(0, 0, width, height);

		const noise = createNoise(random);
		const inc = 0.08; // noise step between grid cells
		const scl = 16; // grid cell size in px
		const maxSpeed = 1.4;
		// Short trails from many particles give an even, hair-like texture; long
		// trails would all collapse into the field's few attractor lines.
		const steps = 70;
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

		const colors: RGB[] = [palette.raw.light, palette.raw.regular];
		const count = Math.min(3500, Math.round((width * height) / 350));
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
