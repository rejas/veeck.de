import { DEFAULT_BACKGROUND, MOTION_KEY, NAV_KEY, STORAGE_KEY, findBackground } from './registry';
import type { Animation, Background, RenderContext } from './types';
import { createRandom, readPalette } from './util';

/**
 * Owns the single background canvas: picks the active background from
 * `<html data-bg>`, decides between a static frame and the animation
 * (`<html data-motion>`), sizes the canvas, and restarts when the choice, the
 * theme/accent or the viewport width changes. Backgrounds themselves are pure
 * render modules (see `types.ts`).
 */
export function mountBackground(canvas: HTMLCanvasElement) {
	const ctx = canvas.getContext('2d');
	if (!ctx) return;

	const root = document.documentElement;
	// Seed chosen in MainHead together with the style, so the same picture
	// carries over when navigating between pages.
	const seed = Number(root.dataset.bgSeed) || Math.floor(Math.random() * 2 ** 32);
	const forcedColors = window.matchMedia('(forced-colors: active)');
	let lastWidth = 0;
	let lastHeight = 0;
	let rafId = 0;
	let animation: Animation | undefined;
	let animationFps = 24;
	let startTime = 0;
	let lastFrame = 0;

	const current = (): Background | undefined => findBackground(root.dataset.bg);
	const motionEnabled = () => root.dataset.motion !== 'off';

	function context(target: CanvasRenderingContext2D, width: number, height: number): RenderContext {
		return { ctx: target, width, height, palette: readPalette(), random: createRandom(seed), seed };
	}

	function stop() {
		cancelAnimationFrame(rafId);
		rafId = 0;
	}

	function loop(now: number) {
		rafId = requestAnimationFrame(loop);
		if (!animation) return;
		// Cap the frame rate: a background does not need 120 fps, and this
		// keeps CPU and battery usage low.
		if (lastFrame && now - lastFrame < 1000 / animationFps - 1) return;
		const delta = lastFrame ? Math.min(0.1, (now - lastFrame) / 1000) : 0;
		lastFrame = now;
		if (!startTime) startTime = now;
		try {
			animation.frame((now - startTime) / 1000, delta);
		} catch (error) {
			// Fall back to the static frame instead of failing on every frame.
			console.warn('[background] animation failed, stopping it', error);
			animation = undefined;
			stop();
		}
	}

	function play() {
		if (rafId || !animation || document.hidden) return;
		lastFrame = 0;
		rafId = requestAnimationFrame(loop);
	}

	function render() {
		stop();
		animation = undefined;
		startTime = 0;

		const bg = current();
		if (!bg || forcedColors.matches) {
			canvas.hidden = true;
			return;
		}

		const rect = canvas.getBoundingClientRect();
		const width = Math.round(rect.width) || window.innerWidth;
		const height = Math.round(rect.height) || window.innerHeight;
		const animate = motionEnabled() && bg.animate;
		// Animated frames are redrawn constantly, so a lower pixel density is a
		// good trade: the backgrounds are soft and nobody can tell.
		const dpr = Math.min(window.devicePixelRatio || 1, animate ? 1.5 : 2);
		lastWidth = width;
		lastHeight = height;

		// Always paint the static frame first (offscreen, then copied in one
		// go) so switching never shows a blank canvas.
		const buffer = document.createElement('canvas');
		buffer.width = Math.round(width * dpr);
		buffer.height = Math.round(height * dpr);
		const bctx = buffer.getContext('2d')!;
		bctx.scale(dpr, dpr);
		try {
			bg.render(context(bctx, width, height));
		} catch (error) {
			console.warn(`[background] ${bg.id} failed to render`, error);
			return;
		}
		canvas.width = buffer.width;
		canvas.height = buffer.height;
		ctx!.setTransform(1, 0, 0, 1, 0, 0);
		ctx!.drawImage(buffer, 0, 0);
		canvas.hidden = false;

		if (animate) {
			ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
			animation = bg.animate!(context(ctx!, width, height));
			animationFps = bg.fps ?? 24;
			play();
		}
	}

	// Restart when the picker changes `data-bg`/`data-motion`, or theme/accent change.
	new MutationObserver(() => render()).observe(root, {
		attributes: true,
		attributeFilter: ['data-bg', 'data-motion', 'data-accent', 'class'],
	});
	forcedColors.addEventListener('change', () => render());

	// Re-render when the pixel density changes (window moved to another
	// screen, browser zoom); a resize event does not always fire for that.
	let dprQuery: MediaQueryList | undefined;
	const watchDpr = () => {
		dprQuery?.removeEventListener('change', onDprChange);
		dprQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
		dprQuery.addEventListener('change', onDprChange);
	};
	function onDprChange() {
		watchDpr();
		render();
	}
	watchDpr();

	// Follow OS-level reduced-motion changes while the page is open, unless
	// the visitor made an explicit choice with the play/pause button.
	window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (event) => {
		if (read('localStorage', MOTION_KEY)) return;
		root.dataset.motion = event.matches ? 'off' : 'on';
	});

	// Pause while the tab is hidden.
	document.addEventListener('visibilitychange', () => (document.hidden ? stop() : play()));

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

	// Mark internal link clicks so the next page keeps this background
	// (MainHead picks a new random one on any other kind of page load).
	document.addEventListener('click', (event) => {
		const link = (event.target as Element | null)?.closest?.('a');
		if (link && link.origin === location.origin && link.target !== '_blank') {
			store('sessionStorage', NAV_KEY, String(Date.now()));
		}
	});

	// Painting the first frame can take a few hundred milliseconds on slow
	// phones; do it after the page has painted so it never delays content.
	if ('requestIdleCallback' in window) requestIdleCallback(() => render(), { timeout: 600 });
	else setTimeout(render, 50);
}

function read(storage: 'localStorage' | 'sessionStorage', key: string) {
	try {
		return window[storage].getItem(key);
	} catch {
		return null;
	}
}

function store(storage: 'localStorage' | 'sessionStorage', key: string, value: string) {
	try {
		window[storage].setItem(key, value);
	} catch {
		// Storage can be unavailable (private mode); the choice still applies.
	}
}

/** Apply a background choice for this visit (used by the picker). */
export function setBackground(id: string) {
	const valid = findBackground(id) ? id : DEFAULT_BACKGROUND;
	store('sessionStorage', STORAGE_KEY, valid);
	document.documentElement.dataset.bg = valid;
}

/** Persist and apply the motion preference (used by the picker). */
export function setMotion(enabled: boolean) {
	const value = enabled ? 'on' : 'off';
	store('localStorage', MOTION_KEY, value);
	document.documentElement.dataset.motion = value;
}
