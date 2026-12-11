const normalize = value => String(value ?? "").trim().toLocaleLowerCase();

export function filterBlogPosts(posts, query = "", status = "all") {
  const rows = Array.isArray(posts) ? posts : [];
  const needle = normalize(query);
  const selectedStatus = normalize(status) || "all";
  return rows.filter(post => {
    if (!post || typeof post !== "object") return false;
    const postStatus = normalize(post.status);
    if (selectedStatus !== "all" && postStatus !== selectedStatus) return false;
    if (!needle) return true;
    const tags = Array.isArray(post.tags) ? post.tags.join(" ") : String(post.tags ?? "");
    const searchable = [post.title, post.excerpt, post.authorName, post.slug, tags]
      .map(normalize)
      .join(" ");
    return searchable.includes(needle);
  });
}
