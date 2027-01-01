/** Git publishing is serialized per repository; remote races still use non-force Git. */
import {existsSync,openSync,closeSync,readFileSync,readdirSync,mkdirSync,renameSync,lstatSync,realpathSync} from "node:fs";
import {resolve,relative,basename} from "node:path";
import {createHash,randomUUID} from "node:crypto";
import {listContentBackups} from "../../../../scripts/content-hygiene.mjs";
import {parseFrontmatter} from "./frontmatter-lib.mjs";
import {findSameSourceMatches,parsePrimarySourceUrlsFrontmatter} from "./source-provenance-lib.mjs";
import {acquireProcessLock,lockedSpawnSync as spawnSync} from "./process-lock-lib.mjs";

export const digest = value=>createHash("sha256").update(value).digest("hex");
export function git(root,args,{timeout=30000}={}){
  const r=spawnSync("git",args,{cwd:root,encoding:"utf8",timeout,shell:false,maxBuffer:16*1024*1024,env:process.env});
  return {ok:r.status===0,status:r.status,stdout:r.stdout??"",stderr:r.stderr??"",error:r.error?.message};
}
export function gitText(root,args){
  const r=git(root,args);
  if(!r.ok)throw Error("git "+args.join(" ")+": "+(r.error??r.stderr.trim()).slice(-800));
  return r.stdout.trim();
}
export function gitAncestor(root,a,b){
  const r=git(root,["merge-base","--is-ancestor",a,b]);
  if(r.status!==0&&r.status!==1)throw Error("cannot establish Git ancestry");
  return r.status===0;
}
export function resolveCommit(root,sha){
  if(!/^[0-9a-f]{6,40}$/iu.test(sha??""))throw Error("expected a hexadecimal commit SHA");
  const full=gitText(root,["rev-parse","--verify",sha+"^{commit}"]);
  if(!/^[0-9a-f]{40}$/iu.test(full))throw Error("cannot resolve unique full commit SHA");
  return full;
}
export function classifyGitFailure(message){
  const m=String(message??"");
  if (/unrelated worktree\/index changes|worktree|uncommitted|divergent commits|local HEAD has unpublished/i.test(m)) return "worktree_conflict";
  if (/authentication failed|permission denied|could not read\s*(?:Username|Password)|401|403|invalid username|terminal prompts disabled|access denied/i.test(m)) return "auth_failure";
  if (/existing publication checkpoint|commit not confirmed|already committed|existing commit/i.test(m)) return "existing_commit";
  if (/timed out|timeout|connection reset|connection refused|connection closed by|kex_exchange_identification|network is unreachable|could not resolve|temporarily unavailable|early eof|unexpected disconnect|gnutls|ssl/i.test(m)) return "remote_read_transient";
  if (/pipeline changed upstream|target article changed upstream|target appeared upstream|target already exists|target article was deleted upstream/i.test(m)) return "upstream_changed";
  return "unknown";
}
export function fetchMain(root){
  // Explicit non-force refspec; a rewritten remote is a blocker, not automatic repair.
  // A confirmed-safe remote read may retry at most once on a transient network failure.
  const attempt=()=>git(root,["fetch","--no-tags","origin","refs/heads/main:refs/remotes/origin/main"],{timeout:60000});
  let r=attempt();
  if(!r.ok&&classifyGitFailure(r.error??r.stderr??"")==="remote_read_transient"){
    r=attempt();
  }
  if(!r.ok)throw Error("cannot verify origin/main: "+(r.error??r.stderr.trim()).slice(-900));
  return gitText(root,["rev-parse","refs/remotes/origin/main"]);
}
export function requireClean(root,allowedTarget=null){
  const r=git(root,["status","--porcelain=v1","-z","--untracked-files=all"]);
  if(!r.ok)throw Error("cannot inspect worktree/index");
  const other=r.stdout.split("\0").filter(Boolean).filter(row=>!allowedTarget||!["?? "+allowedTarget," M "+allowedTarget].includes(row));
  if(other.length)throw Error("unrelated worktree/index changes: "+other.slice(0,6).join("; "));
}
// Advisory only. Publication still checks under the repository lock.
export function blogPreflight(root,channels){
  if(!channels?.includes("blog"))return {};
  try { requireClean(root); return {}; }
  catch(error){
    return {blog_worktree_warning:error.message.slice(0,480)+" — inspect before publication. Leave unrelated files untouched."};
  }
}
export function lockRepo(root){
  const common=resolve(root,gitText(root,["rev-parse","--git-common-dir"]));
  const path=resolve(common,"ntlx-article-publish.lock");
  return acquireProcessLock(path).path;
}
export function migrateBackups(root){
  const backups=listContentBackups(root), moved=[];
  for(const rel of backups){
    const p=resolve(root,rel);
    if(!lstatSync(p).isFile()||lstatSync(p).isSymbolicLink()||
       git(root,["ls-files","--error-unmatch","--",rel]).ok||
       !git(root,["check-ignore","-q","--",rel]).ok)throw Error("public content contains backup requiring explicit review: "+rel);
  }
  const destRoot=resolve(root,"posts/.backups");
  if(backups.length){
    mkdirSync(destRoot,{recursive:true});
    if(realpathSync(destRoot)!==resolve(realpathSync(root),"posts/.backups"))throw Error("unsafe backup directory");
    if(!git(root,["check-ignore","-q","--","posts/.backups/probe.md"]).ok)throw Error("private backup directory is not ignored");
  }
  for(const rel of backups){
    const to=resolve(destRoot,digest(rel).slice(0,12)+"-"+randomUUID()+"-"+basename(rel));
    renameSync(resolve(root,rel),to);moved.push(to);
  }
  return moved;
}
export function assertNoDuplicateSource(root,target,sourceUrls){
  if(!sourceUrls.length)return;
  const dir=resolve(root,"src/content/docs/articles");
  const articles=[];
  for(const e of (existsSync(dir)?readdirSync(dir):[])){
    const path=resolve(dir,e);
    if(path===target||!/\.mdx?$/u.test(e)||!lstatSync(path).isFile())continue;
    const raw=readFileSync(path,"utf8"), fm=parseFrontmatter(raw)??{};
    const item={slug:e.replace(/\.mdx?$/u,""),title:fm.title,raw};
    if(fm.primarySourceUrls!==undefined)item.primarySourceUrls=parsePrimarySourceUrlsFrontmatter(fm.primarySourceUrls);
    articles.push(item);
  }
  const matches=findSameSourceMatches(sourceUrls,articles);
  if(matches.length)throw Error("primary source already published: "+matches.slice(0,5).map(x=>x.slug+" "+x.source).join("; "));
}
export function verifyRepo(root,postDir){
  const log=resolve(postDir,"blog-verify.log");
  const fd=openSync(log,"w",0o600);
  let r;
  try{r=spawnSync("npm",["run","verify"],{cwd:root,stdio:["ignore",fd,fd],shell:false});}finally{closeSync(fd);}
  const lines=readFileSync(log,"utf8").split(/\r?\n/u);
  const failed=lines.filter(l=>/\(fail\)|\b(?:Error|ERROR|FAIL|error):|^[^ ]+ .*missing|[1-9]\d* fail\b/u.test(l)).slice(-12).map(l=>l.slice(0,260));
  const summary=failed.length?failed:lines.slice(-12).map(l=>l.slice(0,260));
  if(r.status!==0){
    const stage=lines.filter(l=>/^> \S+@\S+ \S+/u.test(l)).at(-1);
    if(stage)summary.unshift(stage.slice(0,160));
    if(lines.some(l=>/CONFIRM_REQUIRED|EPERM|EACCES|permission denied/iu.test(l)))
      summary.unshift("Check filesystem permissions and required approvals before rerunning verify. Keep host protections enabled.");
    else if(lines.some(l=>/timed out|timeout exceeded/iu.test(l)))
      summary.unshift("Isolate the timed-out check before rerunning full verification.");
  }
  return {ok:r.status===0,log,error:r.error?.message,summary};
}
