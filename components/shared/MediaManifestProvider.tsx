"use client";

import { createContext, useContext, useLayoutEffect, type ReactNode } from "react";
import type { MediaManifest } from "@/lib/media/types";

const ManifestContext = createContext<MediaManifest>({});

/** In the browser there is one visitor, so plain functions (preloadHero) can read it too. */
let browserManifest: MediaManifest = {};
export const managedImage = (stem: string) => browserManifest[stem];

/** Hands the published page photos (lib/media/manifest.ts) to every HeroImage. */
export function MediaManifestProvider({ manifest, children }: { manifest: MediaManifest; children: ReactNode }) {
  // Layout effects run before any component's effects, so HeroPrefetch sees the list.
  useLayoutEffect(() => {
    browserManifest = manifest;
  }, [manifest]);
  return <ManifestContext.Provider value={manifest}>{children}</ManifestContext.Provider>;
}

export const useMediaManifest = () => useContext(ManifestContext);

/** Shown only while previewing drafts from Tavaro Management. */
export function PreviewBanner() {
  return (
    <div
      role="status"
      style={{
        position: "fixed",
        bottom: 16,
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 1000,
        padding: "8px 14px",
        borderRadius: 999,
        background: "#1d1d1b",
        color: "#f4efe6",
        fontSize: 13,
        boxShadow: "0 4px 18px rgba(0,0,0,.3)",
      }}
    >
      Previewing draft photos ·{" "}
      <a href="/api/preview/exit" style={{ color: "inherit", textDecoration: "underline" }}>
        Exit preview
      </a>
    </div>
  );
}
