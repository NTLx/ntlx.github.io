import { test } from "bun:test";
import { validateWechatStructuralParity } from "../scripts/wechat-structure-lib.mjs";

test("独立标签、代码范围、实体偏移与带格式的时段标题", () => {
  const errors = [];
  let count = 0;
  const check = (group,md,html,want) => {
    count++;
    let ok;
    try { ok=validateWechatStructuralParity(md,html).ok; }
    catch (e) { errors.push([group,'exception',String(e)]); return; }
    if (ok!==want) errors.push([group,want,html]);
  };
  const p = v => '<p>'+v+'</p>';
  const card = (...a) => '<section>'+a.map(p).join('')+'</section>';
  const table = v => '<table><tr><th>产品</th><th>命令</th></tr><tr><td>甲</td><td>'+v+'</td></tr></table>';
  const md = '| 产品 | 增长率 | 利润率 |\n| --- | --- | --- |\n| 甲 | 29% | 15% |';
  for (const sep of ['inline','split','colon']) for(const rev of [false,true]) for(const swap of [false,true]){
    const cols = rev ? ['利润率','增长率'] : ['增长率','利润率'];
    const vals = rev!==swap ? ['15%','29%'] : ['29%','15%'];
    const parts = cols.flatMap((c,i)=>sep==='inline'?[c+'：'+vals[i]]:[c+(sep==='colon'?'：':''),vals[i]]);
    check(sep,md,card('甲',...parts),!swap);
  }
  for (const tag of ['p','section','div','blockquote']) for(const prefix of ['','运行 ']) for(const wrong of [false,true]) {
    const h='<'+tag+'>'+prefix+'<code>'+(wrong?'gitstatus':'git status')+'</code>。</'+tag+'>';
    check('start',prefix+'`git status`。',h,!wrong);
  }
  for(const cmd of ['git --version','git −−version','git －－version','git ——version']){
    const c='<code>'+cmd+'</code>', ok=cmd==='git --version';
    const s='| 产品 | 命令 |\n| --- | --- |\n| 甲 | `git --version` |';
    check('prose','运行 `git --version`。',p('运行 '+c+'。'),ok);
    check('native',s,table(c),ok);
    check('card',s,card('甲',c),ok);
    check('label',s,card('甲','命令：'+c),ok);
  }
  for(const v of ['git status','gitstatus']) {
    check('two','`git status`，然后执行 `git diff`。',p('<code>'+v+'</code>，然后执行 <code>git diff</code>。'),v==='git status');
    for(const emoji of ['&#128512;','&#x1F600;']) {
      check('entity','😀运行 `git status`。',p(emoji+'运行 <code>'+v+'</code>。'),v==='git status');
    }
  }
  const row = v => '| 产品 | 增长率 |\n| --- | --- |\n| 甲 | '+v+' |';
  const layouts = [v=>p('甲增长率'+v),v=>card('甲',v),
    v=>'<table><tr><th>产品</th><th>增长率</th></tr><tr><td>甲</td><td>'+v+'</td></tr></table>'];
  const periods = ['## 经营数据','### 上半年',row('29%'),'### **下半年**',row('15%')].join('\n\n');
  for (const a of layouts) for (const b of layouts) {
    const start = '<h2>经营数据</h2><h3>上半年</h3>', mid = '<h3><strong>下半年</strong></h3>';
    check('H3',periods,start+a('29%')+mid+b('15%'),true);
    check('H3',periods,start+mid+a('29%')+b('15%'),false);
  }
  if(count!==68||errors.length) throw Error(JSON.stringify(errors));
});
