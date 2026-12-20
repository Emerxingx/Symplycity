// Repo images for CMS blocks (agreed with the media producer and the CMS engineer). A block stores
// `src` relative to src/assets (CMS uploads land in src/assets/media/<city>/), and this module turns it
// into Astro image metadata so it goes through the image pipeline (AVIF/WebP, widths, width/height).
// A path with no file fails the build: a page never ships a broken image.
import type { ImageMetadata } from 'astro';
import type { FOCUS } from './blocks';

const files = import.meta.glob<{ default: ImageMetadata }>('/src/assets/**/*.{jpg,png,svg}', {
  eager: true,
});

export function resolveImage(src: string): ImageMetadata {
  const file = files[`/src/assets/${src}`];
  if (!file) {
    throw new Error(
      `Image not found: src/assets/${src}. Block image paths are relative to src/assets (for example media/maple-meadows/cover.jpg).`,
    );
  }
  return file.default;
}

/** CSS object-position for a block image's `focus` (where to keep the subject when cropping). */
export const FOCUS_POSITION: Record<(typeof FOCUS)[number], string> = {
  centre: '50% 50%',
  top: '50% 0%',
  bottom: '50% 100%',
  left: '0% 50%',
  right: '100% 50%',
  attention: '50% 35%',
};

const previews = new Map<string, Promise<string>>();

/**
 * A lightweight same-cover preview: the approved cover itself, reduced to about 24 px wide and inlined as a data URI (well under 2 KB), so the
 * real artwork is visible on the first paint while the optimised source loads. Never a generic placeholder; the full image paints over it.
 * Built from the source file at render time (no network request, no extra file).
 */
export function coverPreview(src: string): Promise<string> {
  let p = previews.get(src);
  if (!p) {
    p = (async () => {
      const [{ default: sharp }, { readFile }, path] = await Promise.all([
        import('sharp'),
        import('node:fs/promises'),
        import('node:path'),
      ]);
      const file = path.join(process.cwd(), 'src', 'assets', src);
      const buf = await sharp(await readFile(file))
        .resize({ width: 24, withoutEnlargement: true })
        .jpeg({ quality: 45, mozjpeg: true })
        .toBuffer();
      return `data:image/jpeg;base64,${buf.toString('base64')}`;
    })();
    previews.set(src, p);
  }
  return p;
}
