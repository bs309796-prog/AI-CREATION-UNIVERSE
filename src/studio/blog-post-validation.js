const BLOG_STATUSES = new Set(["draft", "published", "archived"]);

export function createBlogSlug(value) {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/[\\u0300-\\u036f]/g, "")
    .toLocaleLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 180)
    .replace(/-+$/g, "");
}

export function prepareBlogPostPayload(draft) {
  const source = draft && typeof draft === "object" ? draft : {};
  const title = String(source.title ?? "").trim();
  const slug = createBlogSlug(source.slug || title);
  const status = String(source.status || "draft").toLowerCase();
  const tags = (Array.isArray(source.tags) ? source.tags : String(source.tags ?? "").split(","))
    .map(tag => String(tag).trim()).filter(Boolean).slice(0, 20);
  const errors = [];
  if (!title) errors.push("Article title is required.");
  if (!slug) errors.push("Add a title or a valid URL slug using letters and numbers.");
  if (!BLOG_STATUSES.has(status)) errors.push("Choose Draft, Published or Archived status.");
  let coverImageUrl = String(source.coverImageUrl ?? "").trim();
  if (coverImageUrl) {
    try {
      const url = new URL(coverImageUrl);
      if (url.protocol !== "https:" || !url.hostname || url.username || url.password || coverImageUrl.length > 2048) {
        errors.push("Cover image must be a valid HTTPS URL without embedded credentials.");
      } else coverImageUrl = url.href;
    } catch {
      errors.push("Cover image must be a valid HTTPS URL.");
    }
  }
  return {
    errors,
    payload: {
      ...source,
      title,
      slug,
      status,
      coverImageUrl,
      excerpt: String(source.excerpt ?? "").trim(),
      authorName: String(source.authorName ?? "").trim(),
      contentMarkdown: String(source.contentMarkdown ?? ""),
      seoTitle: String(source.seoTitle ?? "").trim(),
      seoDescription: String(source.seoDescription ?? "").trim(),
      tags
    }
  };
}
