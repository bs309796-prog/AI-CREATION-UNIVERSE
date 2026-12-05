const importKeyword = /@(?:i|\\\\0*69\\s?|\\\\i)(?:m|\\\\0*6d\\s?|\\\\m)(?:p|\\\\0*70\\s?|\\\\p)(?:o|\\\\0*6f\\s?|\\\\o)(?:r|\\\\0*72\\s?|\\\\r)(?:t|\\\\0*74\\s?|\\\\t)/gi;
const urlFunction = /(?:u|\\\\0*75\\s?|\\\\u)(?:r|\\\\0*72\\s?|\\\\r)(?:l|\\\\0*6c\\s?|\\\\l)\\(/gi;

export function normalizeCssReferenceTokens(value) {
  const css = String(value || "");
  return css.replace(importKeyword, "@import").replace(urlFunction, "url(");
}
