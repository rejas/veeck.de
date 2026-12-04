import type { Background } from './types';
import { rgba } from './util';

/**
 * Particles in the style of particles.js: small dots, and thin lines between
 * dots that are close to each other ("precise technical lines").
 */
export const particles: Background = {
	id: 'particles',
	label: 'Particles',
	render({ ctx, width, height, palette, random }) {
		ctx.fillStyle = rgba(palette.base);
		ctx.fillRect(0, 0, width, height);

		const count = Math.min(220, Math.round((width * height) / 9000));
		const maxDist = Math.min(170, Math.max(110, width / 10));
		const dotColor = palette.dark ? palette.raw.dark : palette.raw.regular;
		const lineColor = palette.dark ? palette.raw.dark : palette.raw.light;

		const pts = Array.from({ length: count }, () => ({
			x: random() * width,
			y: random() * height,
			r: 1 + random() * 2,
		}));

		ctx.lineWidth = 1;
		for (let i = 0; i < pts.length; i++) {
			for (let j = i + 1; j < pts.length; j++) {
				const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
				if (d > maxDist) continue;
				ctx.strokeStyle = rgba(lineColor, (1 - d / maxDist) * 0.35);
				ctx.beginPath();
				ctx.moveTo(pts[i].x, pts[i].y);
				ctx.lineTo(pts[j].x, pts[j].y);
				ctx.stroke();
			}
		}

		ctx.fillStyle = rgba(dotColor, 0.55);
		for (const p of pts) {
			ctx.beginPath();
			ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
			ctx.fill();
		}
	},
};
