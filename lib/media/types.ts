/** One page photo published from Tavaro Management (the backend's manifest entry). */
export type ManagedImage = {
  alt: string;
  /** CSS object-position chosen in Management, e.g. "50% 30%". */
  position: string | null;
  width: number;
  height: number;
  /** Tiny WebP data URL, shown while the photo loads. */
  blur: string | null;
  color: string | null;
  /** [width, url] pairs, narrowest first. */
  avif: [number, string][];
  webp: [number, string][];
};

/** Photo name (e.g. "resorts-hero") → its managed version. Names not listed keep the built-in file. */
export type MediaManifest = Record<string, ManagedImage>;

export const MANIFEST_TAG = "media-manifest";

export const srcSetOf = (list: [number, string][]) => list.map(([w, url]) => `${url} ${w}w`).join(", ");
