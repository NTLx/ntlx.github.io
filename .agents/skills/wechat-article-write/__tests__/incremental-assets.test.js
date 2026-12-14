import {expect,test} from "bun:test";
import {withActualCover} from "../scripts/frontmatter-lib.mjs";
import {assertPublishableHtml} from "../scripts/wechat-preflight-lib.mjs";
test("derived cover field is the only changed byte range",()=>{
 const draft="---\r\ntitle: 封面\r\ncoverImage: cover.png\r\nsummary: 原文\r\n---\r\n正文 coverImage: cover.png\r\n";
 expect(withActualCover(draft,"cover.jpg")).toBe(draft.replace("coverImage: cover.png","coverImage: cover.jpg"));
 expect(()=>withActualCover(draft.replace("summary: 原文","coverImage: cover.jpg"),"cover.jpg")).toThrow();
 expect(()=>withActualCover(draft,"../cover.jpg")).toThrow();
});
