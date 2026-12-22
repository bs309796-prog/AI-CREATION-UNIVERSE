import test from "node:test";
import assert from "node:assert/strict";
import { auditCustomHtmlAccessibility, findSectionsMissingImageAltText } from "../src/studio/accessibility-audit.js";

test("accepts named links and buttons", () => {
  assert.deepEqual(
    auditCustomHtmlAccessibility('<a href="/about">About</a><button aria-label="Close"></button>'),
    []
  );
});

test("reports links and buttons without accessible names", () => {
  const findings = auditCustomHtmlAccessibility('<a href="/next"><img src="next.png" alt=""></a><button><span></span></button>');
  assert.deepEqual(findings.map(item => item.code), ["unnamed-links", "unnamed-buttons"]);
  assert.equal(findings[0].count, 1);
  assert.equal(findings[1].count, 1);
});

test("recognizes aria-labelledby as an accessible name for links and buttons", () => {
  const html = '<span id="next-label">Next</span><a href="/next" aria-labelledby="next-label"></a><span id="save-label">Save</span><button aria-labelledby="save-label"></button>';
  assert.deepEqual(auditCustomHtmlAccessibility(html), []);
});

test("reports aria-labelledby references when every referenced ID is missing", () => {
  const findings = auditCustomHtmlAccessibility('<a href="/next" aria-labelledby="missing-label"></a><button aria-labelledby="also-missing"></button>');
  assert.deepEqual(findings.map(item => item.code), ["unnamed-links", "unnamed-buttons"]);
  assert.equal(findings[0].count, 1);
  assert.equal(findings[1].count, 1);
});

test("reports aria-labelledby references to empty elements", () => {
  const findings = auditCustomHtmlAccessibility('<span id="empty-label"></span><a href="/next" aria-labelledby="empty-label"></a><span id="space-label">   </span><button aria-labelledby="space-label"></button>');
  assert.deepEqual(findings.map(item => item.code), ["unnamed-links", "unnamed-buttons"]);
});

test("treats whitespace character references as empty aria-labelledby text", () => {
  const findings = auditCustomHtmlAccessibility('<span id="numeric-space">&#32;</span><a href="/space" aria-labelledby="numeric-space"></a><span id="named-space">&Tab;&NewLine;</span><button aria-labelledby="named-space"></button>');
  assert.deepEqual(findings.map(item => item.code), ["unnamed-links", "unnamed-buttons"]);
});

test("validates aria-labelledby references on form controls", () => {
  const findings = auditCustomHtmlAccessibility('<input aria-labelledby="missing-control-label"><textarea aria-labelledby="empty-control-label"></textarea><span id="empty-control-label"></span>');
  assert.deepEqual(findings.map(item => item.code), ["unlabeled-controls"]);
  assert.equal(findings[0].count, 2);
});

test("accepts a form control with a meaningful aria-labelledby target", () => {
  assert.deepEqual(auditCustomHtmlAccessibility('<span id="email-label">Email address</span><input aria-labelledby="email-label">'), []);
});

test("resolves aria-labelledby references to self-closing elements with accessible text", () => {
  const html = '<img id=icon-label src=save.svg alt=Save><a href=/save aria-labelledby=icon-label></a>';
  assert.deepEqual(auditCustomHtmlAccessibility(html), []);
});

test("uses meaningful text from valid IDs in a multi-ID aria-labelledby reference", () => {
  const html = '<span id="first-label">Continue</span><span id="second-label"></span><a href="/next" aria-labelledby="missing-label first-label second-label"></a>';
  assert.deepEqual(auditCustomHtmlAccessibility(html), []);
});

test("recognizes explicit and wrapping labels and ignores hidden inputs", () => {
  const html = '<label for="email">Email</label><input id="email"><label>Name <input></label><input type="hidden" name="token">';
  assert.deepEqual(auditCustomHtmlAccessibility(html), []);
});

test("does not accept empty or whitespace-only associated labels", () => {
  const findings = auditCustomHtmlAccessibility('<label for="a"></label><input id="a"><label for="b">&Tab;&NewLine;</label><select id="b"></select><label><textarea></textarea></label>');
  assert.deepEqual(findings.map(item => item.code), ["unlabeled-controls"]);
  assert.equal(findings[0].count, 3);
});

test("accepts meaningful explicit and wrapping label text", () => {
  assert.deepEqual(auditCustomHtmlAccessibility('<label for="a">Email address</label><input id="a"><label>Message <textarea></textarea></label>'), []);
});

test("recognizes unquoted aria labels, references, visible labels and image alt", () => {
  const html = '<span id=save-name>Save</span><button aria-label=Close></button><a href=/save aria-labelledby=save-name></a><label for=email>Email</label><input id=email><img src=team.png alt=Team photo><iframe src=map title=Map></iframe>';
  assert.deepEqual(auditCustomHtmlAccessibility(html), []);
});

test("does not accept whitespace-only unquoted accessibility attributes", () => {
  const findings = auditCustomHtmlAccessibility('<button aria-label=&#32;></button><iframe title=&#x20;></iframe><img src=blank.png alt=&#32;>');
  assert.deepEqual(findings.map(item => item.code), ["images-missing-alt", "unnamed-buttons", "untitled-frames"]);
});

test("accepts native input button values and image alt as accessible names", () => {
  const html = '<input type="submit" value="Send"><input type="button" value="Open"><input type="reset" value="Clear"><input type="image" src="search.png" alt="Search">';
  assert.deepEqual(auditCustomHtmlAccessibility(html), []);
});

test("recognizes unquoted native input type, value and alt attributes", () => {
  const html = '<input type=hidden><input type=submit value=Send><input type=button value=Open><input type=image alt=Search>';
  assert.deepEqual(auditCustomHtmlAccessibility(html), []);
});

test("does not accept whitespace-only native input values or image alt", () => {
  const html = '<input type="submit" value="&#32"><input type="image" src="blank.png" alt="&nbsp">';
  const findings = auditCustomHtmlAccessibility(html);
  assert.deepEqual(findings.map(item => item.code), ["unlabeled-controls"]);
  assert.equal(findings[0].count, 2);
});

test("reports unlabeled controls and untitled iframes", () => {
  const findings = auditCustomHtmlAccessibility('<input type="email"><select></select><iframe src="/embed"></iframe>');
  assert.deepEqual(findings.map(item => item.code), ["unlabeled-controls", "untitled-frames"]);
  assert.equal(findings[0].count, 2);
  assert.equal(findings[1].count, 1);
});

test("accepts aria-labelled controls and titled frames", () => {
  assert.deepEqual(
    auditCustomHtmlAccessibility('<textarea aria-label="Message"></textarea><iframe title="Map"></iframe>'),
    []
  );
});

test("does not treat whitespace character references as accessible names", () => {
  const findings = auditCustomHtmlAccessibility('<a href="/a" aria-label="&#32;"></a><button title="&Tab;&NewLine;"></button><input aria-label="&nbsp;">');
  assert.deepEqual(findings.map(item => item.code), ["unnamed-links", "unnamed-buttons", "unlabeled-controls"]);
});

test("treats additional HTML whitespace entities as empty accessible names", () => {
  const findings = auditCustomHtmlAccessibility('<a href="/a" aria-label="&MediumSpace;&VeryThinSpace;"></a><button title="&ThickSpace;&NonBreakingSpace;"></button><input aria-label="&emsp13;&numsp;">');
  assert.deepEqual(findings.map(item => item.code), ["unnamed-links", "unnamed-buttons", "unlabeled-controls"]);
});

test("treats zero-width and directional formatting references as empty names", () => {
  const findings = auditCustomHtmlAccessibility('<a href="/a" aria-label="&ZeroWidthSpace;"></a><button title="&#x200B;"></button><input aria-label="&#8206;"><textarea aria-label="&NoBreak;"></textarea>');
  assert.deepEqual(findings.map(item => item.code), ["unnamed-links", "unnamed-buttons", "unlabeled-controls"]);
  assert.equal(findings[2].count, 2);
});

test("treats legacy semicolon-omitted whitespace references as empty names", () => {
  const findings = auditCustomHtmlAccessibility('<a href="/a" aria-label="&#32"></a><button title="&#x20"></button><input aria-label="&nbsp">');
  assert.deepEqual(findings.map(item => item.code), ["unnamed-links", "unnamed-buttons", "unlabeled-controls"]);
});

test("reports non-empty image alt attributes that decode to whitespace only", () => {
  const findings = auditCustomHtmlAccessibility('<img src="space.png" alt="&#32;"><img src="decorative.svg" alt="">');
  assert.deepEqual(findings.map(item => item.code), ["images-missing-alt"]);
  assert.equal(findings[0].count, 1);
});

test("reports duplicate IDs and skipped heading levels", () => {
  const findings = auditCustomHtmlAccessibility('<div id="intro"></div><a id="intro" href="#intro">Intro</a><h1>Title</h1><h3>Skipped level</h3>');
  assert.deepEqual(findings.map(item => item.code), ["duplicate-ids", "heading-order"]);
  assert.equal(findings[0].count, 1);
});

test("reports multiple custom H1 headings", () => {
  const findings = auditCustomHtmlAccessibility('<h1>First</h1><h2>Details</h2><h1>Second</h1>');
  assert.deepEqual(findings.map(item => item.code), ["multiple-h1"]);
  assert.equal(findings[0].count, 2);
});

test("reports informative images missing alt text but accepts decorative and described images", () => {
  const findings = auditCustomHtmlAccessibility('<img src="hero.jpg"><img src="ornament.svg" alt=""><img src="team.jpg" alt="Our team"><img src="blank.jpg" alt="   ">');
  assert.deepEqual(findings.map(item => item.code), ["images-missing-alt"]);
  assert.equal(findings[0].count, 2);
});

test("does not report images that all provide alt attributes", () => {
  assert.deepEqual(auditCustomHtmlAccessibility('<img src="hero.jpg" alt="Mountain landscape"><img src="divider.svg" alt="">'), []);
});

test("accepts unique IDs and a sequential heading hierarchy", () => {
  assert.deepEqual(
    auditCustomHtmlAccessibility('<h1>Title</h1><h2>Section</h2><h3>Subsection</h3><div id="one"></div><div id="two"></div>'),
    []
  );
});

test("reports custom ARIA interactive roles without accessible names", () => {
  const findings = auditCustomHtmlAccessibility(
    '<div role="button" tabindex="0"></div><span role="tab"></span>'
  );
  const finding = findings.find(item => item.code === "unnamed-custom-role-controls");
  assert.equal(finding?.count, 2);
});

test("accepts custom ARIA interactive roles with aria-label or aria-labelledby", () => {
  const findings = auditCustomHtmlAccessibility(
    '<div role="button" aria-label="Open menu" tabindex="0"></div>' +
    '<div id="tab-name">Pages</div><div role="tab" aria-labelledby="tab-name"></div>'
  );
  assert.equal(findings.some(item => item.code === "unnamed-custom-role-controls"), false);
});

test("does not double-count native controls carrying their native ARIA role", () => {
  const findings = auditCustomHtmlAccessibility(
    '<button role="button">Save</button><a role="link" href="/">Home</a>'
  );
  assert.equal(findings.some(item => item.code === "unnamed-custom-role-controls"), false);
});

test("reports unnamed custom ARIA menu, option, scrollbar and tree item controls", () => {
  const findings = auditCustomHtmlAccessibility(
    '<div role="menuitemcheckbox"></div><div role="menuitemradio"></div>' +
    '<div role="option"></div><div role="scrollbar"></div><div role="treeitem"></div>'
  );
  const finding = findings.find(item => item.code === "unnamed-custom-role-controls");
  assert.equal(finding?.count, 5);
});

test("accepts named custom ARIA menu, option, scrollbar and tree item controls", () => {
  const findings = auditCustomHtmlAccessibility(
    '<div role="menuitemcheckbox" aria-label="Select all"></div>' +
    '<div role="menuitemradio" aria-label="Sort by date"></div>' +
    '<div role="option" aria-label="India"></div>' +
    '<div role="scrollbar" aria-label="Page scroll"></div>' +
    '<div role="treeitem" aria-label="Documents"></div>'
  );
  assert.equal(findings.some(item => item.code === "unnamed-custom-role-controls"), false);
});


test("section image alt audit reports only informative content images without descriptive alt text", () => {
  const findings = findSectionsMissingImageAltText([
    { id: "home", title: "Home", sections: [
      { id: "hero", type: "hero", image: "hero-bg.webp", imageAlt: "" },
      { id: "feature-missing", type: "features", title: "Feature image", image: "feature.webp", imageAlt: "  " },
      { id: "feature-described", type: "features", title: "Described", image: "described.webp", imageAlt: "A product on a wooden table" },
      { id: "icon-only", type: "features", iconImage: "icon.webp", imageAlt: "" }
    ] },
    { id: "about", title: "About", sections: [
      { id: "team", type: "gallery", image: "team.webp" }
    ] }
  ]);
  assert.deepEqual(findings, [
    { pageId: "home", sectionId: "feature-missing", location: "Feature image" },
    { pageId: "about", sectionId: "team", location: "About" }
  ]);
  assert.deepEqual(findSectionsMissingImageAltText(null), []);
});
