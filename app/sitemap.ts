import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { publicUrl } from "@/lib/metadata";
import { sectionOf, siteOf } from "@/lib/subdomains";
import { getAllEvents } from "@/lib/content/ticketed";

const ROUTES = [
  "/",
  "/about",
  "/contact",
  "/experiences",
  "/mare",
  "/residences",
  "/resorts",
  "/resorts/accommodations",
  "/resorts/location",
  "/resorts/photos",
  "/resorts/venues",
  "/resorts/things-to-do/explore",
  "/resorts/things-to-do/create",
  "/residences/leela",
  "/residences/leela/location",
  "/residences/bhairavi-nilayam",
  "/wellness",
];

/** The main domain's own list: the group pages plus each brand's home, at its subdomain address (tavaro.in/resorts
 * only redirects there, and Google reports redirecting sitemap entries as errors). */
const MAIN = ["/", "/resorts", "/residences", "/experiences", "/wellness", "/mare", "/about", "/contact"];

/** Each subdomain lists only its own pages; tavaro.in lists MAIN. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = siteOf((await headers()).get("host") ?? "");
  if (site === "") return MAIN.map((path) => ({ url: publicUrl(path) }));
  return [...ROUTES, ...(await getAllEvents()).map((e) => `/experiences/${e.id}`)]
    .filter((path) => site === undefined || sectionOf(path) === site)
    .map((path) => ({ url: publicUrl(path) }));
}
