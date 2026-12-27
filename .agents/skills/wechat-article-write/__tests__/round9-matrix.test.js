// Reviewer-supplied 102-case regression matrix (PR #15 round 9).
import { test } from "bun:test";
import { validateWechatStructuralParity } from "../scripts/wechat-structure-lib.mjs";


test("行键与数值分离、表格前后边界、可见代码字面量", () => {
  const bad = [];
  let total = 0;
  function check(group, md, html, expected) {
    const {ok} = validateWechatStructuralParity(md, html);
    total++;
    if (ok !== expected) bad.push([group, expected, html]);
  }
  const card = (...xs) => '<section>' + xs.map(x => '<p>'+x+'</p>').join('') + '</section>';
  const tab = (k, id, name, x) => '| '+k+' | '+name+' |\n| --- | --- |\n| '+id+' | '+x+' |';
  const table = (name, x) => '<table><tr><th>产品</th><th>'+name+'</th></tr><tr><td>甲</td><td>'+x+'</td></tr></table>';
  for (const id of ['1','2','10','12']) for (const v of ['29%', id+'29%']) {
    const md = tab('组号', id, '增长率', '29%');
    for (const h of [card(id,v),card('组号：'+id,v),card('组号：'+id,'增长率：'+v)])
      check('id',md,h,v==='29%');
  }
  const layouts = [v=>'<p>甲增长率'+v+'</p>', v=>card('甲',v), v=>table('增长率',v)];
  for (const h3 of [false,true]) for (const a of layouts) for (const b of layouts) {
    const title = t => h3 ? '### '+t : t+'情况如下。';
    const out = t => h3 ? '<h3>'+t+'</h3>' : '<p>'+t+'情况如下。</p>';
    const row = v => tab('产品','甲','增长率',v);
    const md = ['## 经营数据', title('上半年'),row('29%'),title('下半年'),row('15%')].join('\n\n');
    const prefix = '<h2>经营数据</h2>'+out('上半年')+a('29%');
    check(h3?'H3':'P',md,prefix+out('下半年')+b('15%'),true);
    check(h3?'H3':'P',md,prefix+b('15%')+out('下半年')+b('45%'),false);
  }
  for (const src of ['<br>','<br/>','<b>OK</b>','<span>git</span> status','<em>提示</em>','<span>test</span>','<button>登录</button>']) {
    const md = tab('产品','甲','语法','`'+src+'`');
    for (const escaped of [true,false]) {
      const inner = escaped ? src.replaceAll('<','&lt;').replaceAll('>','&gt;') : src;
      const c = '<code>'+inner+'</code>';
      check('card',md,card('甲',c),escaped);
      check('table',md,table('语法',c),escaped);
      check('prose','显示 `'+src+'`。','<p>显示 '+c+'。</p>',escaped);
    }
  }
  if (total !== 102) throw Error(String(total));
  if (bad.length) throw Error(JSON.stringify(bad));
});

