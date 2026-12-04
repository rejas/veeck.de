import type { Background } from './types';
import { rgba } from './util';

/**
 * A full-bleed photo (the "Unsplash" slot from coolbackgrounds.io, using one of
 * the site's own photos instead of a third-party image), cover-fitted and
 * veiled with the page background so text stays readable.
 */
let cached: { src: string; img: Promise<HTMLImageElement> } | undefined;

function load(src: string) {
	if (cached?.src !== src) {
		cached = {
			src,
			img: new Promise((resolve, reject) => {
				const img = new Image();
				img.decoding = 'async';
				img.onload = () => resolve(img);
				img.onerror = reject;
				img.src = src;
			}),
		};
	}
	return cached.img;
}

export const photo: Background = {
	id: 'photo',
	label: 'Photo',
	async render({ ctx, width, height, palette }) {
		ctx.fillStyle = rgba(palette.base);
		ctx.fillRect(0, 0, width, height);

		const src = ctx.canvas.dataset.photo;
		if (!src) return;
		const img = await load(src);

		const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
		const dw = img.naturalWidth * scale;
		const dh = img.naturalHeight * scale;
		// A slight blur keeps the photo atmospheric instead of competing with text.
		ctx.filter = 'blur(2px)';
		ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);
		ctx.filter = 'none';

		ctx.fillStyle = rgba(palette.base, 0.7);
		ctx.fillRect(0, 0, width, height);
	},
};
