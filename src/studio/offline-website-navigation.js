const MAIN_OPEN = '<main id="main-content">';
const MAIN_CLOSE = "</main>";

function extractMainContent(html) {
  const source = String(html || "");
  const start = source.indexOf(MAIN_OPEN);
  if (start < 0) throw new Error("Exported page is missing its main content container.");
  const contentStart = start + MAIN_OPEN.length;
  const end = source.indexOf(MAIN_CLOSE, contentStart);
  if (end < 0) throw new Error("Exported page has an incomplete main content container.");
  return { start, end: end + MAIN_CLOSE.length, content: source.slice(contentStart, end) };
}

function safeSlug(value) {
  const slug = String(value || "").toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new TypeError("Offline page navigation requires a portable page slug.");
  }
  return slug;
}

/**
 * Make an exported page navigate within its own document. This avoids sibling-file
 * access, which some Android file managers expose through restricted content URIs.
 * Published pages continue to use normal multi-file URLs.
 */
export function buildOfflineWebsitePageHTML(pageHTML, pages, currentSlug) {
  const current = safeSlug(currentSlug);
  const source = String(pageHTML || "");
  const main = extractMainContent(source);
  if (!Array.isArray(pages) || pages.length < 1 || pages.length > 8) {
    throw new TypeError("Offline website export requires between one and eight pages.");
  }

  const payload = pages.map(page => {
    const slug = safeSlug(page?.slug);
    const pageMain = extractMainContent(page?.html);
    return {
      slug,
      title: String(page?.title || slug).slice(0, 150),
      content: pageMain.content
    };
  });
  if (!payload.some(page => page.slug === current)) {
    throw new Error("The current offline page is missing from the exported page list.");
  }
  const json = JSON.stringify(payload).replace(/</g, "\\u003c");
  const navigationScript = `<script type="application/json" id="acu-offline-pages">${json}</script>
<script>
(function(){
  const dataNode=document.getElementById("acu-offline-pages");
  const main=document.getElementById("main-content");
  if(!dataNode||!main)return;
  let pages;
  try{pages=JSON.parse(dataNode.textContent||"[]");}catch(_){return;}
  const bySlug=new Map(pages.map(page=>[page.slug,page]));
  function render(slug){
    const page=bySlug.get(slug);
    if(!page)return;
    main.innerHTML=page.content;
    document.title=page.title;
  }
  document.addEventListener("click",function(event){
    const link=event.target.closest("a[data-acu-offline-page]");
    if(!link)return;
    const slug=link.getAttribute("data-acu-offline-page");
    if(!bySlug.has(slug))return;
    event.preventDefault();
    if(location.hash==="#acu-page-"+slug)render(slug);
    else location.hash="acu-page-"+slug;
  });
  window.addEventListener("hashchange",function(){
    const slug=decodeURIComponent(location.hash.replace(/^#acu-page-/,""));
    render(slug);
  });
  if(location.hash.startsWith("#acu-page-")){
    render(decodeURIComponent(location.hash.slice("#acu-page-".length)));
  }
})();
</script>`;
  const rewritten = source.slice(0, main.start) +
    MAIN_OPEN + main.content + MAIN_CLOSE +
    source.slice(main.end);
  const bodyEnd = rewritten.toLowerCase().lastIndexOf("</body>");
  if (bodyEnd < 0) throw new Error("Exported page is missing its body closing tag.");
  return rewritten.slice(0, bodyEnd) + navigationScript + rewritten.slice(bodyEnd);
}
