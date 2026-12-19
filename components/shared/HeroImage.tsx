"use client";

import Image, { getImageProps, type ImageLoader, type ImageProps } from "next/image";
import { preload as preloadResource } from "react-dom";
import { getImageBlurSvg } from "next/dist/shared/lib/image-blur-svg";
import { HERO_IMAGES } from "@/lib/content/heroImages";
import { managedImage, useMediaManifest } from "./MediaManifestProvider";
import { srcSetOf, type ManagedImage, type MediaManifest } from "@/lib/media/types";

/** "resorts-hero" from "/images/heroes/resorts-hero.jpg" or a static import's "/_next/static/media/resorts-hero.<hash>.jpg". */
const stemOf = (src: string) => src.split("/").pop()!.split(".")[0];
const entry = (src: string) => HERO_IMAGES[stemOf(src)];
const srcOf = (src: ImageProps["src"]) => (typeof src === "string" ? src : "default" in src ? src.default.src : src.src);

/** Screens that get a hero's upright "<name>-mobile" version, when `npm run heroes` has made one. */
const PHONE = "(max-width: 640px)";
const phoneStem = (stem: string) => (HERO_IMAGES[`${stem}-mobile`] ? `${stem}-mobile` : undefined);

/**
 * Serves the ready-made WebP made by `npm run heroes` (smallest one at least as wide as asked), so a hero never
 * waits on the server converting it. Photos not made yet fall back to the usual optimizer.
 */
export const heroLoader: ImageLoader = ({ src, width, quality }) => {
  const e = entry(src);
  if (!e) return `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=${quality ?? 75}`;
  const w = e.w.find((x) => x >= width) ?? e.w[e.w.length - 1];
  return `/heroes/${stemOf(src)}-${e.h}-${w}.webp`;
};

const loading = new Map<string, Promise<void>>();

/**
 * Downloads and decodes a full-width hero (the same file the page's HeroImage with sizes="100vw" will pick), so
 * the page opens with it sharp. Resolves when it is ready (or failed); repeat calls share one download.
 */
export function preloadHero(stem: string, priority: "high" | "low"): Promise<void> {
  const phone = phoneStem(stem);
  if (phone && window.matchMedia(PHONE).matches) stem = phone;
  let p = loading.get(stem);
  if (!p) {
    const managed = managedImage(stem);
    const { srcSet, sizes } = managed
      ? { srcSet: srcSetOf(managed.webp), sizes: "100vw" }
      : getImageProps({ src: `/${stem}.jpg`, alt: "", fill: true, sizes: "100vw", loader: heroLoader }).props;
    const img = new window.Image();
    // Low for fetching ahead, so it never slows the page or a navigation the visitor is waiting on.
    img.fetchPriority = priority;
    img.sizes = sizes ?? "100vw";
    img.srcset = srcSet ?? "";
    p = img.decode().catch(() => {});
    loading.set(stem, p);
  }
  return p;
}

/**
 * next/image for large photos at the top of a page: the ready-made files, and a soft preview while they load.
 * The preview is the photo element's own background, kept for good: the photo covers it once painted. (Next's
 * placeholder is removed when the file has loaded, a frame before the photo paints, and showed one dark frame;
 * a separate layer under the photo got drawn over it where the photo has a negative z-index.)
 */
export function HeroImage({ alt, style, ...props }: ImageProps) {
  const manifest = useMediaManifest();
  const stem = stemOf(srcOf(props.src));
  // Published from Tavaro Management: that photo replaces the built-in one.
  if (manifest[stem]) return <ManagedHeroImage stem={stem} manifest={manifest} alt={alt} style={style} {...props} />;

  const blur = entry(srcOf(props.src))?.blur;
  const preview = blur && {
    backgroundSize: "cover",
    backgroundPosition: "center",
    backgroundImage: `url("data:image/svg+xml;charset=utf-8,${getImageBlurSvg({ blurDataURL: blur, objectFit: "cover" })}")`,
  };
  const phone = phoneStem(stemOf(srcOf(props.src)));
  if (!phone) return <Image alt={alt} {...props} style={{ ...preview, ...style }} loader={heroLoader} />;

  // A wide photo cropped to a tall phone screen shows only a sliver: phones get the upright version instead.
  const { preload, ...rest } = props;
  const { props: img } = getImageProps({ alt, ...rest, style: { ...preview, ...style }, loader: heroLoader });
  const { props: { srcSet: phoneSet } } = getImageProps({ alt, ...rest, src: `/${phone}.jpg`, loader: heroLoader });
  if (preload) {
    // One preload per screen size, so a phone never downloads the wide version too.
    const sizes = img.sizes ?? "100vw";
    preloadResource(img.src, { as: "image", imageSrcSet: img.srcSet, imageSizes: sizes, media: `not all and ${PHONE}`, fetchPriority: "high" });
    preloadResource(`/${phone}.jpg`, { as: "image", imageSrcSet: phoneSet, imageSizes: sizes, media: PHONE, fetchPriority: "high" });
  }
  return (
    <picture>
      <source media={PHONE} srcSet={phoneSet} sizes={img.sizes} />
      <img {...img} alt={alt} loading={preload ? "eager" : img.loading} fetchPriority={preload ? "high" : img.fetchPriority} />
    </picture>
  );
}

/** Same contract as HeroImage, for a photo published from Tavaro Management (AVIF first, then WebP). */
function ManagedHeroImage({
  stem,
  manifest,
  alt,
  style,
  fill,
  sizes = "100vw",
  preload,
  priority,
  className,
  width,
  height,
}: ImageProps & { stem: string; manifest: MediaManifest }) {
  const image = manifest[stem] as ManagedImage;
  // An upright phone version, if one is published too (e.g. "residences-hero-mobile").
  const phone: ManagedImage | undefined = manifest[`${stem}-mobile`];
  const eager = Boolean(preload || priority);
  const largest = image.webp[image.webp.length - 1]?.[1];

  if (eager) {
    // AVIF where supported; browsers that can't use it ignore a typed preload.
    preloadResource(image.avif[image.avif.length - 1]?.[1] ?? largest, {
      as: "image",
      type: "image/avif",
      imageSrcSet: srcSetOf(image.avif),
      imageSizes: sizes,
      fetchPriority: "high",
      ...(phone ? { media: `not all and ${PHONE}` } : {}),
    });
  }

  const preview = image.blur
    ? { backgroundSize: "cover", backgroundPosition: "center", backgroundImage: `url("${image.blur}")` }
    : image.color
      ? { backgroundColor: image.color }
      : undefined;
  const fillStyle = fill
    ? { position: "absolute" as const, inset: 0, width: "100%", height: "100%", objectFit: "cover" as const }
    : undefined;

  return (
    <picture>
      {phone && <source media={PHONE} type="image/avif" srcSet={srcSetOf(phone.avif)} sizes={sizes} />}
      {phone && <source media={PHONE} type="image/webp" srcSet={srcSetOf(phone.webp)} sizes={sizes} />}
      <source type="image/avif" srcSet={srcSetOf(image.avif)} sizes={sizes} />
      {/* Already resized and optimised by the backend, so no next/image here. */}
      <img
        src={largest}
        srcSet={srcSetOf(image.webp)}
        sizes={sizes}
        alt={image.alt || (alt ?? "")}
        className={className}
        width={fill ? undefined : (width as number | undefined) ?? image.width}
        height={fill ? undefined : (height as number | undefined) ?? image.height}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : undefined}
        decoding="async"
        style={{ ...fillStyle, ...preview, ...(image.position ? { objectPosition: image.position } : {}), ...style }}
      />
    </picture>
  );
}
