import test from "node:test";
import assert from "node:assert/strict";
import { normalizeReusableComponents } from "../src/studio/website-normalization.js";
import { safeLinkTarget } from "../src/studio/website-links.js";
import { safeImageSource } from "../src/studio/website-images.js";
import { normalizeSectionDesign } from "../src/studio/section-design.js";
import { readFile } from "node:fs/promises";

const editorSource = await readFile(new URL("../src/WebsiteStudio.jsx", import.meta.url), "utf8");

let counter=0;
const options={nextId:()=> "generated-"+(++counter),slugify:value=>String(value||"").toLowerCase().replace(/[^a-z0-9]+/g,"-"),safeLinkTarget,safeImageSource,normalizeSectionDesign};

test("Reusable components preserve supported section design and safe fields",()=>{
 const result=normalizeReusableComponents([{id:"hero-main",name:"Premium Hero",section:{id:"section-original",type:"hero",title:"Welcome",buttonUrl:"javascript:alert(1)",backgroundColor:"#112233",textColor:"#ffffff",paddingY:88,cornerRadius:18,shadow:"lifted",heroOverlayOpacity:40,heroBackgroundPosition:"center top",items:["One","Two"]}}],options);
 assert.equal(result.length,1);assert.equal(result[0].id,"hero-main");assert.equal(result[0].name,"Premium Hero");
 assert.equal(result[0].section.type,"hero");assert.equal(result[0].section.buttonUrl,"");
 assert.equal(result[0].section.paddingY,88);assert.equal(result[0].section.cornerRadius,18);assert.equal(result[0].section.items.length,2);
});
test("Reusable component library drops malformed entries and caps saved components at 30",()=>{
 const malformed=normalizeReusableComponents([null,{id:"bad",name:"Missing section"},...Array.from({length:35},(_,i)=>({id:"component-"+i,name:"Component "+i,section:{type:"about",title:"About "+i}}))],options);
 assert.equal(malformed.length,28);
 const capped=normalizeReusableComponents(Array.from({length:35},(_,i)=>({id:"valid-"+i,name:"Valid "+i,section:{type:"about",title:"About "+i}})),options);
 assert.equal(capped.length,30);
 assert.equal(capped.every(item=>item.id&&item.section),true);
});

test("Website Studio refuses to evict existing reusable components at the 30-item limit",()=>{
 const start=editorSource.indexOf("const saveActiveSectionAsReusable");
 const end=editorSource.indexOf("const insertReusableComponent",start);
 assert.ok(start>=0&&end>start,"reusable save handler must exist");
 const saveHandler=editorSource.slice(start,end);
 assert.match(saveHandler,/reusableComponents\s*\|\|\s*\[\]\)\.length\s*>=\s*30/);
 assert.match(saveHandler,/Delete one before saving another/);
 assert.doesNotMatch(saveHandler,/\.slice\(-30\)/);
});
