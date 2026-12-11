function stripCssCommentsOutsideStrings(css) {
  let output = "";
  let quote = "";
  let escaped = false;
  for (let index = 0; index < css.length; index += 1) {
    const char = css[index];
    const next = css[index + 1];
    if (quote) {
      output += char;
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === quote) quote = "";
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
      output += char;
      continue;
    }
    if (char === "/" && next === "*") {
      const end = css.indexOf("*/", index + 2);
      if (end === -1) break;
      index = end + 1;
      continue;
    }
    output += char;
  }
  return output;
}

const importKeyword = /@(?:i|\\0*69\s?|\\i)(?:m|\\0*6d\s?|\\m)(?:p|\\0*70\s?|\\p)(?:o|\\0*6f\s?|\\o)(?:r|\\0*72\s?|\\r)(?:t|\\0*74\s?|\\t)/gi;
const urlFunction = /(?:u|\\0*75\s?|\\u)(?:r|\\0*72\s?|\\r)(?:l|\\0*6c\s?|\\l)\(/gi;

export function normalizeCssReferenceTokens(value) {
  const css = stripCssCommentsOutsideStrings(String(value || ""));
  return css.replace(importKeyword, "@import").replace(urlFunction, "url(");
}
