import type { Background, RenderContext } from './types';
import { rgba } from './util';

/**
 * Particles in the style of particles.js: small dots, and thin lines between
 * dots that are close to each other ("precise technical lines"). Animated, the
 * dots drift slowly and wrap around the edges; links fade in and out with
 * distance.
 */
function scene({ ctx, width, height, palette, random }: RenderContext) {
	const count = Math.min(160, Math.round((width * height) / 9000));
	const maxDist = Math.min(170, Math.max(110, width / 10));
	const dotColor = rgba(palette.dark ? palette.lines.dark : palette.lines.regular, 0.55);
	const lineColor = palette.dark ? palette.lines.dark : palette.lines.light;
	const base = rgba(palette.base);

	const pts = Array.from({ length: count }, () => {
		const angle = random() * Math.PI * 2;
		const speed = 6 + random() * 14; // px per second
		return {
			x: random() * width,
			y: random() * height,
			vx: Math.cos(angle) * speed,
			vy: Math.sin(angle) * speed,
			r: 1 + random() * 2,
		};
	});

	return (delta: number) => {
		for (const p of pts) {
			p.x = (p.x + p.vx * delta + width) % width;
			p.y = (p.y + p.vy * delta + height) % height;
		}

		ctx.fillStyle = base;
		ctx.fillRect(0, 0, width, height);

		ctx.lineWidth = 1;
		for (let i = 0; i < pts.length; i++) {
			for (let j = i + 1; j < pts.length; j++) {
				const dx = pts[i].x - pts[j].x;
				const dy = pts[i].y - pts[j].y;
				if (Math.abs(dx) > maxDist || Math.abs(dy) > maxDist) continue;
				const d = Math.hypot(dx, dy);
				if (d > maxDist) continue;
				ctx.strokeStyle = rgba(lineColor, (1 - d / maxDist) * 0.35);
				ctx.beginPath();
				ctx.moveTo(pts[i].x, pts[i].y);
				ctx.lineTo(pts[j].x, pts[j].y);
				ctx.stroke();
			}
		}

		ctx.fillStyle = dotColor;
		for (const p of pts) {
			ctx.beginPath();
			ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
			ctx.fill();
		}
	};
}

export const particles: Background = {
	id: 'particles',
	label: 'Particles',
	render(rc) {
		scene(rc)(0);
	},
	animate(rc) {
		const draw = scene(rc);
		return { frame: (_time, delta) => draw(delta) };
	},
};
