/**
 * 共享 Mock Agent —— 浏览器本地降级与 Node BFF / Agent 服务使用同一份生成逻辑。
 * 输出结构与 docs/API.md 中的 AssistResponse 完全一致。
 *
 * 注意：这里的一切内容都是演示数据，不代表真实知乎回答，也不会伪装成真实引用。
 * sources[].url 指向知乎站内搜索结果，可点击验证；sources[].mock 明确为 true。
 */

const SOURCE_LIBRARY = {
  rewrite: [
    {
      title: '知乎讨论：AI 写作工具真正改变的是什么？',
      query: 'AI 写作工具 协同 编辑 效率',
      excerpt: '演示摘要：讨论集中在「生成」与「协同」的区别——前者追求一次产出，后者强调把 AI 放进已有的写作上下文。',
    },
    {
      title: '知乎话题：知识工作者的信息检索成本',
      query: '知识工作者 信息检索 写作 效率',
      excerpt: '演示摘要：从「搜到信息」到「写进文档」之间，仍存在筛选、核验与上下文搬运的隐性成本。',
    },
    {
      title: '知乎搜索：AI 协同办公的产品形态',
      query: 'AI 协同办公 文档 产品',
      excerpt: '演示摘要：越来越多产品尝试把问答、检索和编辑合并到同一工作流，而不是再增加一个独立聊天窗口。',
    },
  ],
  append: [
    {
      title: '知乎讨论：AI 应该替人写完，还是陪人写完？',
      query: 'AI 写作 人机协作 判断力',
      excerpt: '演示摘要：高质量协作的前提是保留人的最终判断权，让 AI 承担检索、整理与初稿，而不是替代署名者。',
    },
    {
      title: '知乎话题：从搜索到写作的上下文断裂',
      query: '搜索 写作 上下文 工作流',
      excerpt: '演示摘要：在多个工具间复制粘贴会丢失来源与语境，写作者不得不重复确认同一件事。',
    },
    {
      title: '知乎搜索：可溯源 AI 问答的信任机制',
      query: 'AI 问答 来源 可信度 溯源',
      excerpt: '演示摘要：可点击、可核对的来源，是 AI 内容进入正式文档前最基本的信任基础设施。',
    },
  ],
  data: [
    {
      title: '知乎话题：知识工作的时间都花在哪里？',
      query: '知识工作者 时间 信息搜索 研究',
      excerpt: '演示摘要：公开研究对具体比例口径不一，但「信息搜寻与核对占据大量工作时间」是反复出现的观察。',
    },
    {
      title: '知乎讨论：企业知识管理的真实痛点',
      query: '企业 知识管理 痛点 文档',
      excerpt: '演示摘要：知识散落在聊天、文档与个人笔记中，查找成本高、复用率低，是团队协作的常见问题。',
    },
    {
      title: '知乎搜索：AI 搜索与内容平台的结合',
      query: 'AI 搜索 内容平台 知乎',
      excerpt: '演示摘要：内容平台的优势不只在语料规模，更在于问题、回答与讨论构成的语义网络。',
    },
  ],
  risk: [
    {
      title: '知乎讨论：AI 写作的幻觉与责任边界',
      query: 'AI 写作 幻觉 责任 边界',
      excerpt: '演示摘要：没有来源约束的生成内容，会把「看起来合理」误当成「事实正确」，正式文档尤其需要人工复核。',
    },
    {
      title: '知乎话题：AI 辅助会让人变懒吗？',
      query: 'AI 辅助 写作 依赖 思考',
      excerpt: '演示摘要：风险不在于使用工具，而在于把判断也外包出去；保留改写与确认环节是必要的摩擦。',
    },
    {
      title: '知乎搜索：生成内容的版权与署名',
      query: 'AI 生成内容 版权 署名',
      excerpt: '演示摘要：AI 参与度越高，来源标注、引用规范与最终署名责任就越需要在产品层面被明确。',
    },
  ],
  concise: [
    {
      title: '知乎讨论：好表达为什么总是更短？',
      query: '写作 精简 表达 信息密度',
      excerpt: '演示摘要：精简不是删字，而是保留判断、删除重复论证，让读者更快抵达结论。',
    },
    {
      title: '知乎话题：AI 改写的边界',
      query: 'AI 改写 精简 保留原意',
      excerpt: '演示摘要：改写的第一原则是保留原意与语气，而不是把每句话都变成营销文案。',
    },
    {
      title: '知乎搜索：信息密度与可读性',
      query: '信息密度 可读性 写作',
      excerpt: '演示摘要：高信息密度来自有效信息，而不是更长的句子或更多的形容词。',
    },
  ],
};

function pickCategory(instruction) {
  const text = instruction.toLowerCase();
  if (/(精简|缩短|压缩|更短|字以内|一句话|简洁)/.test(text)) return 'concise';
  if (/(风险|反面|反驳|局限|挑战|问题|隐患|批判)/.test(text)) return 'risk';
  if (/(数据|行业|案例|证据|研究|调研|支撑)/.test(text)) return 'data';
  if (/(续写|延续|接着|再写|多写|补写|扩展|展开|补充一段|往下写|追加|继续写)/.test(text)) return 'append';
  return 'rewrite';
}

function buildSources(category) {
  return SOURCE_LIBRARY[category].map((source, index) => ({
    id: `src_${category}_${index + 1}`,
    title: source.title,
    url: `https://www.zhihu.com/search?type=content&q=${encodeURIComponent(source.query)}`,
    site: '知乎',
    author: '知乎站内讨论聚合',
    excerpt: source.excerpt,
    kind: 'zhihu_search',
    mock: true,
  }));
}

function buildContent(category, selectionText) {
  const excerpt = selectionText.replace(/\s+/g, ' ').trim().slice(0, 36);
  const shortExcerpt = excerpt.length > 28 ? `${excerpt.slice(0, 28)}…` : excerpt;

  switch (category) {
    case 'append':
      return [
        '如果把视角再往前推一步，AI 协同编辑的终点并不是「一键生成」，而是让每一次检索、判断和修改都留在原文的上下文里。',
        '用户不需要离开文档去整理另一份回答，也不必在复制粘贴之后重新核对来源。编辑器负责保存事实的出处，写作者负责做最终判断——这才是人与 AI 更合理的分工。',
      ].join('\n\n');

    case 'data':
      return [
        '从行业演进看，写作工具正在经历三次迁移：从「排版工具」到「生成工具」，再到「协同工具」。前两者优化的是产出速度，后者优化的是信息质量。',
        '公开研究对知识工作者时间分配的具体比例口径不一，但「检索成本高、上下文易丢失」是反复出现的共识。把知乎的搜索与问答能力放进编辑器，本质上是把可信内容源前置到写作现场，减少在工具之间搬运上下文的损耗。',
      ].join('\n\n');

    case 'risk':
      return [
        '需要警惕的是，AI 协同写作也可能放大三种风险：一是没有来源约束的「合理幻觉」，二是把判断权一并外包给模型，三是引用与署名边界变得模糊。',
        '因此，产品必须保留三道摩擦：候选内容先预览、来源可点击核对、写入必须由用户确认。AI 可以加速整理，但不能替代署名者对事实的最终责任。',
      ].join('\n\n');

    case 'concise':
      return `AI 协同编辑的价值，不是替人写完，而是把检索、核验与写入压缩进同一条工作流。${shortExcerpt ? `对「${shortExcerpt}」而言，少一次工具切换，就多一分判断的连续性。` : ''}`;

    default:
      return [
        `真正消耗知识工作者的，往往不是敲下文字的速度，而是写作前后的信息搜寻、事实核验与上下文搬运。${shortExcerpt ? `以「${shortExcerpt}」为例，一个看似简单的判断，常常要在多个标签页、聊天记录和旧文档之间来回确认。` : '一个看似简单的判断，常常要在多个标签页、聊天记录和旧文档之间来回确认。'}`,
        'AI 协同编辑要解决的，正是把「找得到、信得过、写得进」压缩进同一条工作流：检索发生在原文旁边，来源跟着候选内容一起出现，修改则落在被选中的那一句上。',
      ].join('\n\n');
  }
}

export function createMockResponse(payload) {
  const instruction = String(payload?.instruction ?? '').trim();
  const selectionText = String(payload?.selection?.text ?? '').trim();
  const category = pickCategory(instruction);
  const writeMode = category === 'append' || category === 'data' ? 'append_to_document' : 'replace_selection';

  const rationaleByCategory = {
    rewrite: '在不改变原意的前提下，重写了选中段落，让论证更紧凑、语气更一致。',
    append: '沿用选中段落的语境，续写为两段可直接接在文末的内容。',
    data: '补充了行业演进的判断与信息来源，并为关键事实保留了核对入口。',
    risk: '补充了风险视角，强调预览、溯源与人工确认三道保护。',
    concise: '压缩了表达，保留核心判断，删除了重复论证。',
  };

  return {
    requestId: payload?.requestId ?? crypto.randomUUID(),
    mock: true,
    provider: 'mock-zhihu',
    model: 'zhihu-mock-v1',
    createdAt: new Date().toISOString(),
    latencyMs: 0,
    candidate: {
      content: buildContent(category, selectionText),
      writeMode,
      rationale: rationaleByCategory[category],
      sources: buildSources(category),
    },
    usage: {
      promptTokens: Math.max(32, Math.round((instruction.length + selectionText.length) / 1.7)),
      completionTokens: 180,
    },
    warnings: ['当前为 Mock 演示结果，未调用真实知乎 Agent；来源为知乎站内搜索入口。'],
  };
}

export function detectMockCategory(instruction) {
  return pickCategory(String(instruction ?? ''));
}
