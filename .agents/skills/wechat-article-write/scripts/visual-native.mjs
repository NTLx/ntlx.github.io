/** Native files are evidence of the mechanical path only. Main reviews the design itself. */
import { existsSync, readFileSync, writeFileSync, realpathSync } from "node:fs";
import { resolve, relative, sep, dirname, basename } from "node:path";
import { createHash } from "node:crypto";
import { parseFrontmatter } from "./frontmatter-lib.mjs";
import { matchesCoverAspect } from "./image-asset-lib.mjs";
import { PROJECT_ROOT } from "./path-resolver.mjs";

const repoRoot = () => resolve(process.env.PIPELINE_REPO_ROOT ?? PROJECT_ROOT);
const owners = {
  "baoyu-cover-image":"cover",
  "baoyu-infographic":"infographic",
  "baoyu-article-illustrator":"imgs",
};
const backend = "baoyu-image-gen";
const hash = file => createHash("sha256").update(readFileSync(file)).digest("hex");
const cli = () => resolve(repoRoot(),".agents/skills",backend,"scripts/main.ts");
function inputs(skill) {
  return [resolve(repoRoot(),".agents/skills",skill,"SKILL.md"),resolve(repoRoot(),".baoyu-skills",skill,"EXTEND.md")];
}

function coverAspect() {
  const ratio=parseFrontmatter(readFileSync(inputs("baoyu-cover-image")[1],"utf8"))?.default_aspect;
  const parts=/^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/u.exec(ratio);
  if(!parts || !matchesCoverAspect(Number(parts[1])/Number(parts[2])))
    throw Error("Check baoyu-cover-image EXTEND.md default_aspect against the 2.35:1 cover requirement before generation");
  return ratio;
}

export function nativeVisual(base,skill) {
  if (!owners[skill]) return {};
  const files = [...inputs(skill),...inputs(backend)];
  base=realpathSync(base);
  for (const file of [...files,cli()]) if (!existsSync(file)) throw Error("Restore missing native input: "+file);
  return {native_visual:{
    read_first:files,
    work_dir:resolve(base,owners[skill]),
    instruction:"Invoke the installed owner. Load its own preferences and referenced templates before design. Save the full prompt in work_dir/prompts. Invoke the configured backend from project_root with the argv below, substituting absolute paths. Keep required native reference/aspect options. Inspect final bytes. Never fabricate missing artifacts.",
    argv:["bun","run",resolve(import.meta.dir,"native-command.mjs"),relative(resolve(base,".."),base),"--","bun","run",cli(),"--promptfiles","<prompt.md>","--image","<final-raster>",...(skill==="baoyu-cover-image"?["--ar",coverAspect()]:[]),"--json"]
  }};
}

function fingerprint(base,skill,prompt) {
  const root=realpathSync(resolve(base,owners[skill],"prompts"));
  if (!root.startsWith(realpathSync(base)+sep) || !realpathSync(prompt).startsWith(root+sep) ||
      !prompt.endsWith(".md") || !readFileSync(prompt,"utf8").trim()) throw Error("Expected a nonempty native owner prompt in "+root);
  const files=[...inputs(skill),...inputs(backend),prompt];
  if(skill==="baoyu-infographic") {
    for(const name of ["analysis.md","structured-content.md"]) {
      const file=resolve(base,"infographic",name);
      if(!readFileSync(file,"utf8").trim())throw Error("Empty native file: "+file);
      files.push(file);
    }
  }
  return files.map(hash).join(":");
}

// Observe the existing log wrapper; never construct or modify the native prompt.
export function observeGeneration(base,command,args) {
  if(command!=="bun" || args[0]!=="run" || !args[1] || resolve(args[1])!==cli())return null;
  const arg = flag => args.includes(flag) ? args[args.indexOf(flag)+1] : null;
  if(!arg("--promptfiles")||!arg("--image")||!args.includes("--json")||
      args.some(a=>/^--(?:prompt|provider|model|batch)(?:=|$)/u.test(a)))throw Error("Use native_visual.argv with one saved prompt and project defaults");
  const prompt=resolve(arg("--promptfiles")), target=resolve(arg("--image"));
  const after=args[args.indexOf("--promptfiles")+2];
  if(args.filter(a=>a==="--promptfiles").length!==1 || args.filter(a=>a==="--image").length!==1 ||
      (after && !after.startsWith("-")) || args.includes("-m") || args.includes("-p"))
    throw Error("Use exactly one prompt file and one output, without provider or model overrides");
  // Canonicalize parent directories via realpathSync so macOS /var vs /private/var symlinks
  // do not break containment checks on output paths that do not exist yet.
  const canonicalBase=realpathSync(base);
  const canonicalPromptDir=realpathSync(dirname(prompt)), canonicalPrompt=resolve(canonicalPromptDir,basename(prompt));
  const canonicalTargetDir=realpathSync(dirname(target)), canonicalTarget=resolve(canonicalTargetDir,basename(target));
  const skill=Object.keys(owners).find(k=>canonicalPrompt.startsWith(resolve(canonicalBase,owners[k],"prompts")+sep));
  if(!skill || !canonicalTarget.startsWith(canonicalBase+sep))throw Error("Use absolute post-local native prompt and image paths");
  if(skill==="baoyu-cover-image" && (args.filter(a=>/^--ar(?:=|$)/u.test(a)).length!==1 || arg("--ar")!==coverAspect()))
    throw Error("Use the current native_visual.argv with exactly one --ar matching the configured cover aspect");
  if(existsSync(target) && realpathSync(target)!==canonicalTarget)throw Error("Output must not be a symlink");
  const before=fingerprint(canonicalBase,skill,canonicalPrompt);
  if(!/\.(?:png|jpe?g|webp|gif)$/iu.test(target))throw Error("Select a raster output filename");
  const configured=readFileSync(inputs(backend)[1],"utf8").match(/^default_provider:\s*["']?([\w-]+)/mu)?.[1];
  return stdout=>{
    const result=JSON.parse(readFileSync(stdout,"utf8"));
    if(!result.provider || (configured && configured!=="null" && result.provider!==configured) || !result.savedImage || realpathSync(result.savedImage)!==canonicalTarget || realpathSync(target)!==canonicalTarget ||
       result.prompt!==readFileSync(prompt,"utf8").slice(0,200) || before!==fingerprint(canonicalBase,skill,canonicalPrompt))
      throw Error("Native result or inputs changed. Inspect "+stdout+" before retrying.");
    const file=resolve(base,".native-logs",skill+"-"+hash(target)+".image.json");
    writeFileSync(file,JSON.stringify({skill,prompt:relative(canonicalBase,canonicalPrompt),inputs:before,provider:result.provider,model:result.model}),{mode:0o600});
    return {savedImage:canonicalTarget,provider:result.provider,...(Number.isSafeInteger(result.attempts)?{attempts:result.attempts}:{})};
  };
}

export function verifyGeneration(base,skill,image,originals=[]) {
  const actual=realpathSync(resolve(base,image));
  if(!actual.startsWith(realpathSync(base)+sep))throw Error("Raster must be inside the post directory");
  const digest=hash(actual);
  if (skill==="baoyu-article-illustrator" && originals.some(o=>hash(o.absolute_path)===digest))return;
  const file=resolve(base,".native-logs",skill+"-"+digest+".image.json");
  if(!existsSync(file))throw Error("Missing native generation evidence for "+image+". Check native_visual.argv or preserve original evidence under material/. Never synthesize a log.");
  const record=JSON.parse(readFileSync(file,"utf8"));
  if(record.skill!==skill || record.inputs!==fingerprint(base,skill,resolve(base,record.prompt)))
    throw Error("Owner, prompt or configuration mismatch for "+image);
}
