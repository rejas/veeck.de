import { CLASSIC, DEFAULT_BACKGROUND, STORAGE_KEY, findBackground } from './registry';
import type { Background } from './types';
import { createRandom, readPalette } from './util';

/**
 * Owns the single background canvas: picks the active background from
 * `<html data-bg>`, sizes the canvas, and re-renders when the choice, the
 * theme/accent or the viewport width changes. Backgrounds themselves are pure
 * render modules (see `types.ts`).
 */
export function mountBackground(canvas: HTMLCanvasElement) {
	const ctx = canvas.getContext('2d');
	if (!ctx) return;

	const root = document.documentElement;
	const seed = Math.floor(Math.random() * 2 ** 32);
	let renderToken = 0;
	let lastWidth = 0;
	let lastHeight = 0;

	const current = (): Background | undefined => findBackground(root.dataset.bg);

	async function render() {
		const bg = current();
		const token = ++renderToken;
		if (!bg || window.matchMedia('(forced-colors: active)').matches) {
			canvas.hidden = true;
			return;
		}

		const rect = canvas.getBoundingClientRect();
		const width = Math.round(rect.width) || window.innerWidth;
		const height = Math.round(rect.height) || window.innerHeight;
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		lastWidth = width;
		lastHeight = height;

		// Draw into an offscreen buffer first so switching never shows a blank frame.
		const buffer = document.createElement('canvas');
		buffer.width = Math.round(width * dpr);
		buffer.height = Math.round(height * dpr);
		buffer.dataset.photo = canvas.dataset.photo ?? '';
		const bctx = buffer.getContext('2d')!;
		bctx.scale(dpr, dpr);

		try {
			await bg.render({
				ctx: bctx,
				width,
				height,
				palette: readPalette(),
				random: createRandom(seed),
				seed,
			});
		} catch (error) {
			console.warn(`[background] ${bg.id} failed to render`, error);
			return;
		}
		if (token !== renderToken) return; // a newer render superseded this one

		canvas.width = buffer.width;
		canvas.height = buffer.height;
		ctx!.drawImage(buffer, 0, 0);
		canvas.hidden = false;
	}

	// Re-render when the picker changes `data-bg`, or theme/accent change.
	new MutationObserver(() => render()).observe(root, {
		attributes: true,
		attributeFilter: ['data-bg', 'data-accent', 'class'],
	});

	// Only re-render on real size changes; mobile URL bars resize the height a
	// lot while scrolling, so small height changes are ignored.
	let resizeTimer = 0;
	window.addEventListener('resize', () => {
		window.clearTimeout(resizeTimer);
		resizeTimer = window.setTimeout(() => {
			const rect = canvas.getBoundingClientRect();
			const widthChanged = Math.round(rect.width) !== lastWidth;
			const heightChanged = Math.abs(rect.height - lastHeight) > lastHeight * 0.2;
			if (widthChanged || heightChanged) render();
		}, 200);
	});

	render();
}

/** Persist and apply a background choice (used by the picker). */
export function setBackground(id: string) {
	const valid = id === CLASSIC || findBackground(id) ? id : DEFAULT_BACKGROUND;
	try {
		localStorage.setItem(STORAGE_KEY, valid);
	} catch {
		// Storage can be unavailable (private mode); the choice still applies.
	}
	document.documentElement.dataset.bg = valid;
}
