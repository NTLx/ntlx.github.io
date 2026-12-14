/** Known backup files are private artifacts, never site content. */
import {existsSync,readdirSync} from "node:fs";
import {resolve,relative} from "node:path";
export function listContentBackups(root){
  const dir=resolve(root,"src/content/docs");
  if(!existsSync(dir))return [];
  const result=[];
  function walk(path){
    for(const e of readdirSync(path,{withFileTypes:true})){
      const p=resolve(path,e.name);
      if(e.isDirectory())walk(p);
      else if(/\.backup-.*\.mdx?$|\.bak(?:[.-].*)?$/iu.test(e.name))result.push(relative(root,p));
    }
  }
  walk(dir);
  return result.sort();
}
