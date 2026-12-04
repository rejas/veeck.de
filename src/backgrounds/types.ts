/**
 * Shared contract for all generated page backgrounds.
 *
 * Every background lives in its own module and only knows how to paint itself
 * onto a 2D canvas. Mounting, sizing, theme changes and the user's choice are
 * handled centrally in `controller.ts`, so a background never touches the DOM
 * outside the canvas it is given.
 *
 * A background always provides `render` (one static frame, used when motion
 * is off or reduced). It may also provide `animate`, which sets up a scene on
 * the given context and returns a `frame` function; the controller owns the
 * loop (start/stop, frame-rate cap, pausing in hidden tabs), so modules never
 * call requestAnimationFrame themselves.
 */

export type RGB = [number, number, number];

export interface Palette {
	/** Page background colour (`--gray-999`). */
	base: RGB;
	/** Accent colours from light to dark, toned down against `base`; readable under text. */
	accents: RGB[];
	/**
	 * Accent colours (`--accent-light/regular/dark`) for thin lines and dots,
	 * as strong as possible while text crossing them keeps 3:1 contrast.
	 * Overlapping strokes can at most reach these colours. Not for surfaces.
	 */
	lines: { light: RGB; regular: RGB; dark: RGB };
	/** Pull any colour towards `base` until text on it meets WCAG AA. */
	readable(color: RGB): RGB;
	dark: boolean;
}

export interface RenderContext {
	ctx: CanvasRenderingContext2D;
	/** Size in CSS pixels (the context is already scaled by devicePixelRatio). */
	width: number;
	height: number;
	palette: Palette;
	/** Deterministic random source, seeded per page load. */
	random: () => number;
	seed: number;
}

export interface Background {
	id: string;
	label: string;
	/** Paint one static frame. */
	render(rc: RenderContext): void;
	/** Optional animated version. `frame` gets seconds since start and since the last frame. */
	animate?(rc: RenderContext): Animation;
	/** Frame-rate cap for the animation (default 24). Heavier scenes use less. */
	fps?: number;
}

export interface Animation {
	frame(time: number, delta: number): void;
}
