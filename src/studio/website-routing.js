import { slugifyPortablePath } from "./website-normalization.js";

export function getWebsitePageFileName(slug) {
  return slug === "index" ? "index.html" : `${slugifyPortablePath(slug)}.html`;
}

export function getWebsitePageHref(slug) {
  return `./${getWebsitePageFileName(slug)}`;
}

export function getWebsitePageSitemapPath(slug) {
  return slug === "index" ? "/" : `/${getWebsitePageFileName(slug)}`;
}
