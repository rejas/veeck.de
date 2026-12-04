import { CLASSIC, DEFAULT_BACKGROUND, MOTION_KEY, STORAGE_KEY, findBackground } from './registry';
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
	const seed = Math.floor(Math.random() * 2 ** 32);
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
		animation.frame((now - startTime) / 1000, delta);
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

	render();
}

function store(key: string, value: string) {
	try {
		localStorage.setItem(key, value);
	} catch {
		// Storage can be unavailable (private mode); the choice still applies.
	}
}

/** Persist and apply a background choice (used by the picker). */
export function setBackground(id: string) {
	const valid = id === CLASSIC || findBackground(id) ? id : DEFAULT_BACKGROUND;
	store(STORAGE_KEY, valid);
	document.documentElement.dataset.bg = valid;
}

/** Persist and apply the motion preference (used by the picker). */
export function setMotion(enabled: boolean) {
	const value = enabled ? 'on' : 'off';
	store(MOTION_KEY, value);
	document.documentElement.dataset.motion = value;
}
