/**
 * Shared contract for all generated page backgrounds.
 *
 * Every background lives in its own module and only knows how to paint itself
 * onto a 2D canvas. Mounting, sizing, theme changes and the user's choice are
 * handled centrally in `controller.ts`, so a background never touches the DOM
 * outside the canvas it is given.
 *
 * Step 1 only implements `render` (a static frame). The animated step will add
 * optional `start`/`stop` hooks to this interface; the controller already owns
 * the lifecycle so modules stay drop-in.
 */

export type RGB = [number, number, number];

export interface Palette {
	/** Page background colour (`--gray-999`). */
	base: RGB;
	/** Accent colours from light to dark, already toned down against `base`. */
	accents: RGB[];
	/** Raw accent colours (`--accent-light/regular/dark`) for fine details. */
	raw: { light: RGB; regular: RGB; dark: RGB };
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
	/** Paint one static frame. May be async (e.g. waiting for an image). */
	render(rc: RenderContext): void | Promise<void>;
}
