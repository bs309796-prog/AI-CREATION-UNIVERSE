-- Website Studio Blog/CMS foundation. Tenant-owned content is tied to the private cloud project.
CREATE TABLE IF NOT EXISTS website_blog_categories (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES website_cloud_projects(project_id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(project_id, slug),
  UNIQUE(project_id, name)
);
CREATE INDEX IF NOT EXISTS idx_website_blog_categories_project ON website_blog_categories(project_id, name);

CREATE TABLE IF NOT EXISTS website_blog_posts (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES website_cloud_projects(project_id) ON DELETE CASCADE,
  category_id TEXT REFERENCES website_blog_categories(id) ON DELETE SET NULL,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  excerpt TEXT NOT NULL DEFAULT '',
  content_markdown TEXT NOT NULL DEFAULT '',
  author_name TEXT NOT NULL DEFAULT '',
  cover_image_url TEXT NOT NULL DEFAULT '',
  tags_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),
  seo_title TEXT NOT NULL DEFAULT '',
  seo_description TEXT NOT NULL DEFAULT '',
  published_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(project_id, slug)
);
CREATE INDEX IF NOT EXISTS idx_website_blog_posts_public ON website_blog_posts(project_id, status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_website_blog_posts_category ON website_blog_posts(project_id, category_id, status);
