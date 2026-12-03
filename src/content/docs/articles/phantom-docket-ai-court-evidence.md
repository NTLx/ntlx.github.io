---
$schema: starlight
title: 同一批诉状，检出率可以是 10%，也可以是 98%
description: 斯坦福团队用 980 份确证 AI 幻觉的诉状做锚点，把不可靠的检测器分数校准成群体估计：2026 年 Santa Clara 约 38% 的诉状有 AI 迹象，自辩当事人达 72%。单份文件仍判不准，但法院已经够理由要求披露。
date: 2026-12-03
category: ai-industry
tags: ["AI Detection", "Legal Tech", "Calibration", "Measurement"]
primarySourceUrls: ["https://hai.stanford.edu/news/ai-might-be-flooding-state-court-houses-but-proving-it-is-another-matter"]
---

同一个检测器，同一批 2026 年 Santa Clara 县的民事诉状，把判定阈值从 0.10 调到 0.01，被标记为 AI 撰写的比例就从 9.7% 跳到 97.5%。这不是两个检测器在打架，是一台仪器的旋钮没有刻度。

斯坦福 HAI 和 RegLab 的团队在[新闻稿](https://hai.stanford.edu/news/ai-might-be-flooding-state-court-houses-but-proving-it-is-another-matter)里把这个范围通俗化成 10% 到 98%。他们配套的[论文](https://dho.stanford.edu/wp-content/uploads/GenAI_Courts.pdf)给了更完整的版本：216 种 EditLens 设置组合下，四个法院的文件被标记比例从不足 1% 到超过 99%。如果你想知道「AI 到底渗透了多少法庭文件」，第一反应是找个检测器跑一遍。这篇论文值得细读的地方在于，它先证明了这条路为什么走不通，然后给出了一条绕开单份文件判断的路。

我读完后的判断是：这项研究真正的贡献不是「三分之一诉状有 AI 迹象」这个数字，而是它示范了一种测量姿态——当仪器对单个样本不可信时，放弃个体判断，用已知事故做锚点，换取群体层面的可测性。这个交易恰好匹配治理需要的粒度。

![文章核心信息图：检测器没有刻度 → 980 份确证幻觉诉状与 ChatGPT 前本法院文件做双锚 → ScoreMix 校准 → 群体估计可读、个体仍不可定罪](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-phantom-docket-ai-court-evidence-img-00-infographic-core-summary.png)

## 法律文本为什么是检测的最坏情况

AI 检测器找的是人类写作和 AI 写作之间的分布差异。差异越大，越好分。法律文本的问题是这个差异被结构性地压小了。

论文测了一个量：样板文本（boilerplate）占比。他们把出现在至少 1% 人类文档中的 8-token 序列标为样板。法律文本里约 26% 的 token 是样板，另有 9% 是「锚定词」——那些无论人写还是 AI 写都必须出现的术语。加起来 35% 的文本根本没有区分度。作为对照，新闻稿、科学摘要这些一般领域合计至多 6%。

这直接压低了检测的理论天花板。论文给出一个上界公式：AUROC ≤ ½ + TV(P,Q) − TV(P,Q)²/2，其中 TV 是人类分布 P 和 AI 分布 Q 的总变差距离。样板和锚定词让两个分布大面积重叠，TV 变小，上界跟着塌。算下来法律文本的完美可分上界是 0.88，而新闻稿等领域是 0.96–0.98。注意这是「作者化部分完全可分」时的理想值，实际只会更低。

![法律文本 26% 样板加 9% 锚定词压缩区分度，完美可分 AUROC 上界 0.88 低于一般领域 0.96–0.98](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-phantom-docket-ai-court-evidence-img-02-infographic-boilerplate-ceiling.png)

第二层压缩来自词汇窄。法律起草的 next-token 熵是 0.35 nats/token，新闻稿 0.43、联合国稿 0.45、论文摘要 0.53、消费者投诉 0.57。熵低意味着每一步的选择少，模型输出和人类输出的「意外程度」趋同。"plaintiff" 这个词在法律文本每千 token 出现 28 次，一般文本 17 次——高频共用词进一步抹平信号。

这两层都不是调参能解决的。它们是 domain 本身的性质。所以论文的第一个警告不限于法律：任何样板密集、词汇受限的专业领域——医疗记录、财报、工程规格书——现成检测器都不可直接信任。Pangram 官网自称一般领域准确率 99% 以上、假阳性率万分之一；同一家的模型在这篇论文的法律基准上 AUROC 是 0.946。两个数字不矛盾，但把它们混着用就会出事。厂商口径和独立域内基准之间的距离，正是部署前必须自己量的那段。

还有一个更容易被忽略的失效模式：检测器训练时见过的 AI 文本长什么样。论文做了个实验模拟自辩当事人的用法——拿 378 段人类法律 petition，让 agent 生成 1,134 个当事人可能问的问题，再让三个开源模型直接回答。在「改写式」AI 文本上训练的检测器能标出 90% 的 AI 改写，却只标出 16–72% 的 AI 问答。反过来在问答式数据上重训，分离度回到 89–100%。检测器不仅要看懂语言，还得见过目标人群真实的使用方式。法律场景里大量 AI 使用恰恰是问答式的，而多数检测器的训练分布是改写式的。

![HAI 原文头图插画：文书堆沿着法院台阶向上堆叠（GPT 6.2 Sol 生成）](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-phantom-docket-ai-court-evidence-img-01-scene-courthouse-paperwork.png)

## 确凿的事故，是唯一的免费 ground truth

要校准检测器，得有一批「确定用了 AI」和「确定没用 AI」的真实文件。合成数据不行——论文的 Challenge #3 已经说明合成分布和真实使用分布可以差多远。人工标注也不行，没人能凭肉眼确认一份诉状是不是 AI 写的。

研究团队找到的突破口是幻觉事故。一份诉状引用了不存在的判例，而且错得离谱，那它几乎必然经过生成式 AI。这类案件已经有现成的记录：法律研究者 Damien Charlotin 从 2025 年 4 月开始维护 [AI Hallucination Cases Database](https://www.damiencharlotin.com/hallucinations/)，收录法院明确认定或暗示当事人依赖幻觉内容的裁决。我核对时数据库已记录 2334 起全球案例；新闻稿发表时的口径是美国超过 1,500 起。两个数字时点和范围不同，不能合并，但都说明事故样本足够大。

Charlotin 记录的是裁定书，不是出事的诉状本身。团队做了一步苦工：从每份裁定提取案号，到 Lexis CourtLink 或 Bloomberg Law 定位电子案卷，取回原始 filing，再用 CM/ECF 戳、案号、标题验证身份。最终得到 PhantomDocket：980 份确证含幻觉引用的完整诉状（来自 619 个案件），538 份同当事人未确证文件，771 份对照——同案对方当事人 509 份加法官文书 262 份。对照取自同一案卷，保证管辖、案由、法官文风都匹配，分离出来的差异才是文件本身的属性。数据集已[公开在 Hugging Face](https://huggingface.co/datasets/Arifov/PhantomDocket)。

![论文 Fig 1 方法总览（Arifov et al., Detection Objection）：左为语料与 PhantomDocket 构成 980/538/771，中为检测器基准与 ScoreMix 混合式，右为 2026 年各法院估计](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-phantom-docket-ai-court-evidence-img-03-framework-phantomdocket-pipeline.png)

这个构造有一个必须说清的代价：它只看得见出了事故的 AI 使用。小心使用 AI、事后核对了引用的人，不会进 Charlotin 数据库。论文自己承认这可能偏向 careless use，因此校准出的估计是保守下界。α 的含义也被严格限定：它是「分数分布像幻觉文件的诉状占比」，不是「含幻觉的占比」，更不是「全部 AI 使用的占比」。读后面所有百分比时都要带着这三层限定。

但换个角度看，事故驱动 ground truth 恰恰是专业领域唯一可行的起点。你不需要知道所有人怎么用 AI，只需要一批确凿的正例和一批干净的负例。这个范式对任何想在自己领域建检测基准的人都有参考价值：先收集事故，再谈校准。

## 给没有刻度的仪器找两个锚

有了 PhantomDocket，下一步是怎么把不可信的分数变成可读的数字。论文的方法叫 ScoreMix，思路可以用一句话讲完：不去判每一份文件是不是 AI，而是把整批文件的分数分布看成两股已知水流的混合，解出混合比例。

具体地，把每份文件的检测器分数 s 建模为 (1−α)P + αQ。P 是该法院 2020–2022 年（ChatGPT 发布前）自有文件的分数分布，当作纯人类参考；Q 是 PhantomDocket 幻觉文件的分数分布，当作已知 AI 参考。两者都从真实数据估计，不靠合成。α 用 EM 最大似然解出，bootstrap 给置信区间。这在数学上等价于 label-shift 校正里的 probabilistic classify-and-count，但关键不在算法新颖，而在两个锚的选择：本法院自己的历史文件控制了地域和文风，确证事故文件控制了「真实 AI 使用长什么样」。

对比方案是经典的 Rogan–Gladen 估计量，它需要先选一个分类阈值再校正灵敏度特异度。问题又回到阈值：未校准时，光阈值选择就能让 San Francisco 的估计在 3–53% 之间摆、Santa Clara 在 4–49% 之间摆。ScoreMix 用连续分数分布代替硬阈值，校准后跨设置的 2026 年估计差异收窄到 0.6–5.6 个百分点。

![论文 Fig 2（Arifov et al., Detection Objection）：四法院 2020–2026 年 AI 使用率估计，黑线为选定设置的 ScoreMix，窄灰带为 44 种替代设置，发散的橙线为固定阈值 Rogan–Gladen；已排除债务催收类案件](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-phantom-docket-ai-court-evidence-img-04-infographic-prevalence-settings.png)

还有一个让我觉得这套锚确实有效的检查：阴性对照。把 ScoreMix 跑在 2022 年的文件上——那时 ChatGPT 还没发布——每个法院每种设置估出的 AI 率都不超过 0.5%。仪器在已知为零的地方读出了零。这比任何准确率声明都更能说明校准没有凭空制造信号。

成本也是现实考量。Pangram 3.3.2 每千词 0.05 美元，跑 127,518 份诉状的语料不可行。主分析用的是开源 EditLens（Llama-3.2-3B 的 LoRA adapter），经 TPE 超参搜索选出 250-word 窗口、stride 0.60 等设置，在 PhantomDocket 上 AUROC 0.896，低于 Pangram 的 0.946 但便宜到可以全覆盖。论文的选择透露了一个务实排序：群体估计要的是覆盖率和校准，不是单点精度的极致。

## 校准之后的数字，和它们的限定

现在可以读数字了。2026 年，Santa Clara 的 α̂ 是 37.8%（95% CI 34.4–41.2），San Francisco 35.6%（31.5–39.1），Tulsa 16.9%（14.4–19.2），Oklahoma County 16.1%（14.3–18.1）。新闻稿四舍五入成 38%、36%、17%、16%。加州两县约为俄克拉荷马两县的两倍。涨幅最陡的是 2024 到 2025 年，各法院增加 7.87 到 14.24 个百分点——ChatGPT 发布后一年。

加州更高，部分原因是案件构成。债务催收类诉状占 Oklahoma County、Tulsa、San Francisco 语料的 46–48%，在 Santa Clara 却只有 0.0–1.2%（结构性未收集）。这类案件高度模板化，AI 迹象显著更低：California 2026 年 debt collection 的估计是 18.7%，而 business tort 78.2%、wrongful termination 72.3%。新闻稿说债务催收「几乎没有 AI 使用」，论文表格给的 18.7% 更准确——低，但不是零。跨法院比较时 Fig 2 排除了债务催收，正是因为构成不可比。

更刺眼的是自辩当事人（pro se）和律师的分化。Santa Clara 的 pro se 诉状 AI 迹象占比从 2024 年的 18.8% 升到 2026 年的 71.6%；律师提交的从 4.7% 升到 33.5%。新闻稿取整为 19%→72% 和 5%→34%。Santa Clara 是唯一 pro se 样本量满足 ScoreMix 要求（≥100 份）的法院。这条曲线提出的问题是双向的：AI 是在降低请不起律师的人的门槛，还是在用低质量文书淹没法院？论文明确说这是 future study，72% 是 AI 迹象不是幻觉率，不能直接读成危害。

![论文 Fig 3（Arifov et al., Detection Objection）：Santa Clara 自辩当事人（灰虚线）与律师代理（黑实线）诉状的 AI 使用率估计，2026 年分别约 72% 与 34%，阴影为 95% bootstrap 区间](https://cdn.jsdelivr.net/gh/NTLx/Pic@master/wechat-articles/2026-12-03-phantom-docket-ai-court-evidence-img-05-comparison-pro-se-attorney.png)

段落分布也符合直觉：causes of action 的 Pr(higher) 是 68.9%，statement of facts 65.7%，而 attachments & exhibits 只有 30.6%、verification/signature 36.5%。叙事段落浓度高，格式性段落低。AI 介入的是「讲故事」的部分，不是填表的部分。

持续性分析补了一块重要拼图：某律师某年被标记，次年再被标记的概率在 Santa Clara 是 65%、San Francisco 55%，而未标记律师的基线只有 5–8%。这说明信号不只是文风误伤，存在持续使用者。但按体量排名前 10% 的高产律师提交了 42–71% 的诉状，却只占被标记文件的 33–43%——AI 使用并不集中在大所。这两个事实放在一起，画像更接近「广泛分布的个体习惯」而非「少数机构的规模化生产」。

所有数字都要带回那句限定：这是保守的群体估计，不是对任何一份文件的定罪。县级结果也不能外推全美法律界——论文自己说四个县都在全国 AI 使用前列，这类县级测量未必能推广到整个法律行业。

## 能测群体，判不了个体，然后呢

到这里可以把方法论交易兑现成治理含义了。论文最好的检测器 AUROC 0.946，假阳性和假阴性率仍非平凡。拿这个分数去纪律处分某个律师，会冤枉人；拿去支持「某类文件整体上有 AI 迹象」，则站得住。研究者据此主张的不是检测执法，而是统一披露政策：让提交者自己声明是否用了生成式 AI，法院才能在未来可问责、可测量。

这个立场和我在本站写过的两篇文章连续。[《AI 水印命中后，来源判断还要看哪些条件？》](https://ntlx.github.io/articles/vllm-text-watermarking-evidence)讲的是水印 p 值不等于来源归属；[《文字的半衰期》](https://ntlx.github.io/articles/eu-text-provenance-half-life)讲的是 OpenAI 的水印方案本质是可审计的统计证据而非公众真伪裁决。两篇都停在「个体不可判」。PhantomDocket 补上了构造性的后半句：个体不可判之后，群体仍然可测，只要你愿意放弃对单份文件的执念，去找两个真实的锚。[《法律 Agent 的真正瓶颈，是谁来判它有没有错》](https://ntlx.github.io/articles/legal-agent-verifiers)从事前拦截端讲过 false-pass 的代价；这篇从事后测量端给出同一枚硬币的另一面——连最好的检测器也判不准单份文件，所以「谁来判错」的答案短期内只能是披露加抽查，不是自动裁决。

现实事故已经在比民事诉状利害更重的一侧发生。CalMatters 报道过加州 Nevada County 检察官办公室的案件：4 起重罪案的文书含 AI 特征错误，前检察官宣誓说自己不知道 LLM 会编造判例引用，加州上诉法院已指派法官调查是否制裁地区检察官。刑事检方的错误和民事诉状的 AI 迹象不是同一类风险，但它们共享同一个前提：使用者不知道工具会 hallucinate，而系统没有强制披露或核查的环节。

论文还有一个自指细节值得一提：它的 AI Disclosure 声明承认用 AI agents 开发数据收集与分析脚本、用生成式 AI review 和编辑草稿。一篇测量 AI 渗透的论文，自己就是 AI 渗透的样本。HAI 新闻稿的头图插画也标注为 GPT 6.2 Sol 生成。这不削弱研究——方法的有效性靠阴性对照和基准验证，不靠作者纯洁——但它提醒读者，「AI 是否参与」早已不是一个二元问题，而是一个程度和披露问题。

论文结尾那句话我认为是全文最准确的收束：AI in the law is a question of how, not whether. And the first step to managing its risks is to understand its prevalence. 先测清楚，再谈治理。而测清楚的前提，是承认你的仪器对单个样本不可信，然后诚实地设计一个只对群体负责的读数。这套姿态不只适用于法庭。任何想在专业领域部署 AI 检测或内容溯源的人，都该先问自己有没有 PhantomDocket 这样的锚，再问阈值该设多少。

## 参考资料

- [Stanford HAI: AI Might Be Flooding State Court Houses, but Proving It Is Another Matter](https://hai.stanford.edu/news/ai-might-be-flooding-state-court-houses-but-proving-it-is-another-matter)（2026-11-19）
- [Arifov et al., Detection Objection: Documenting, Calibrating, and Detecting the Rise of AI-Assisted Text in U.S. State Courts](https://dho.stanford.edu/wp-content/uploads/GenAI_Courts.pdf)（论文正文 16 页）
- [PhantomDocket 数据集](https://huggingface.co/datasets/Arifov/PhantomDocket)
- [Damien Charlotin, AI Hallucination Cases Database](https://www.damiencharlotin.com/hallucinations/)（2026-12-03 核对：2334 案）
- [CalMatters: AI errors in criminal cases land California prosecutor on hot seat](https://calmatters.org/economy/technology/2026/08/ai-prosecutor-errors/)（2026-08）
- [Pangram 官网](https://www.pangram.com/)（厂商自述口径，2026-12-03 抓取）
- 站内：[AI 水印命中后，来源判断还要看哪些条件？](https://ntlx.github.io/articles/vllm-text-watermarking-evidence)、[文字的半衰期](https://ntlx.github.io/articles/eu-text-provenance-half-life)、[法律 Agent 的真正瓶颈，是谁来判它有没有错](https://ntlx.github.io/articles/legal-agent-verifiers)