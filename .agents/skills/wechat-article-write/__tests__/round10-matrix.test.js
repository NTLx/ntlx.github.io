import { test } from "bun:test";
import { validateWechatStructuralParity } from "../scripts/wechat-structure-lib.mjs";

test("表格双向边界、带标签的混合单元格与数字型号", () => {
  const errors = [];
  let count = 0;
  const check = (group, md, html, expected) => {
    const {ok} = validateWechatStructuralParity(md,html);
    count++;
    if (ok !== expected) errors.push([group,expected,html]);
  };
  const card = (...parts) => '<section>'+parts.map(x=>'<p>'+x+'</p>').join('')+'</section>';
  const source = (id, key, val) => '| 产品 | '+key+' |\n| --- | --- |\n| '+id+' | '+val+' |';
  const layouts = [v=>'<p>甲增长率'+v+'</p>',v=>card('甲',v),
    v=>'<table><tr><th>产品</th><th>增长率</th></tr><tr><td>甲</td><td>'+v+'</td></tr></table>'];
  for (const group of ['H3','repeat','GFM']) for (const a of layouts) for (const b of layouts) {
    const second = group==='repeat' ? '上半年' : '下半年';
    const row = v => {
      const raw = source('甲','增长率',v);
      return group==='GFM' ? raw.replace(/^\| | \|$/gm,'') : raw;
    };
    const md = ['## 经营数据','### 上半年',row('29%'),'### '+second,row('15%')].join('\n\n');
    const start = '<h2>经营数据</h2><h3>上半年</h3>', middle = '<h3>'+second+'</h3>';
    check(group,md,start+a('29%')+middle+b('15%'),true);
    if (group==='GFM') check(group,md,start+a('29%')+b('15%')+middle+b('45%'),false);
    else check(group,md,start+middle+a('29%')+b('15%'),false);
  }
  for (const code of ['git status','git log']) for (const prefix of [[],['操作'],'操作：']) {
    const md = source('甲','操作','不要执行`'+code+'`');
    for (const keep of [true,false]) {
      const v = (keep?'不要执行':'')+'<code>'+code+'</code>';
      const h = typeof prefix==='string' ? card('甲',prefix+v) : card('甲',...prefix,v);
      check('code',md,h,keep);
    }
  }
  for (const id of ['小米14','荣耀90','方案2']) for (const label of ['','产品：']) {
    const md = source(id,'增长率','29%');
    check('id',md,card(label+id,'29%'),true);
    check('id',md,card(label+id+'1','29%'),false);
  }
  if (count !== 78 || errors.length) throw Error(JSON.stringify(errors));
});
