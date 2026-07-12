// 写作灵感提示库
// 分类：日记 / 感恩 / 反思 / 创意 / 计划
const PROMPTS = [
  // 日记类
  { id: 'p1', category: 'diary', text: '今天让你微笑的三件小事是什么？' },
  { id: 'p2', category: 'diary', text: '今天你学到了什么新东西？' },
  { id: 'p3', category: 'diary', text: '回顾今天，你最想记住的一个瞬间。' },
  { id: 'p4', category: 'diary', text: '今天遇到了什么挑战？你是如何应对的？' },
  { id: 'p5', category: 'diary', text: '今天和谁有了一次有意义的对话？' },
  { id: 'p6', category: 'diary', text: '今天让你感到骄傲的一件事。' },
  { id: 'p7', category: 'diary', text: '今天读了什么好书/好文章？' },
  { id: 'p8', category: 'diary', text: '今天的天气如何？它影响了你的心情吗？' },
  { id: 'p9', category: 'diary', text: '今天吃了什么特别的东西？' },
  { id: 'p10', category: 'diary', text: '今天有什么小确幸？写下来吧。' },

  // 感恩类
  { id: 'p11', category: 'gratitude', text: '你最想感谢的三个人和原因。' },
  { id: 'p12', category: 'gratitude', text: '最近有谁帮助过你？你表达感谢了吗？' },
  { id: 'p13', category: 'gratitude', text: '你拥有的但经常被忽略的珍贵事物。' },
  { id: 'p14', category: 'gratitude', text: '你的健康状况如何？感谢你的身体让你能做哪些事？' },
  { id: 'p15', category: 'gratitude', text: '有什么技能让你经常受益？谁教你或你是怎么学会的？' },
  { id: 'p16', category: 'gratitude', text: '今天的工作/学习中有什么值得感谢的？' },
  { id: 'p17', category: 'gratitude', text: '物质生活中有什么让你感到满足的？' },
  { id: 'p18', category: 'gratitude', text: '过去一年中你最感恩的几件事。' },

  // 反思类
  { id: 'p19', category: 'reflect', text: '如果今天可以重来一遍，你会改变什么？' },
  { id: 'p20', category: 'reflect', text: '最近犯了什么错误？从中学到了什么？' },
  { id: 'p21', category: 'reflect', text: '你目前最大的压力和焦虑来自哪里？' },
  { id: 'p22', category: 'reflect', text: '过去一个月中，你有哪些成长和变化？' },
  { id: 'p23', category: 'reflect', text: '有什么习惯你想培养或戒掉的？为什么？' },
  { id: 'p24', category: 'reflect', text: '你最近感到最幸福的一个时刻是什么？为什么会幸福？' },
  { id: 'p25', category: 'reflect', text: '如果没有任何限制，你理想中的一天是什么样？' },
  { id: 'p26', category: 'reflect', text: '你对自己目前的生活满意吗？给满意度打分（1-10）并说明理由。' },
  { id: 'p27', category: 'reflect', text: '有什么话你一直想说但没有说出口的？' },
  { id: 'p28', category: 'reflect', text: '你最近有没有拖延的事情？背后的原因是什么？' },

  // 创意类
  { id: 'p29', category: 'creative', text: '给一个月后的自己写一封信。' },
  { id: 'p30', category: 'creative', text: '如果有一个超能力，你想要什么？你会怎么用？' },
  { id: 'p31', category: 'creative', text: '描述一个你梦想到达但从未去过的地方。' },
  { id: 'p32', category: 'creative', text: '如果可以和任何一位历史人物对话，你会选谁？问什么？' },
  { id: 'p33', category: 'creative', text: '写一个100字的微型小说，主题是"相遇"。' },
  { id: 'p34', category: 'creative', text: '如果你能发明一样东西解决世界上的一个问题，会是什么？' },
  { id: 'p35', category: 'creative', text: '回想你童年时最疯狂的一个想法。' },
  { id: 'p36', category: 'creative', text: '用一句话描述"幸福"的颜色、气味和声音。' },
  { id: 'p37', category: 'creative', text: '如果你是一本书里的角色，这本书叫什么名字？' },
  { id: 'p38', category: 'creative', text: '写下最近出现在你梦中的一个场景。' },

  // 计划类
  { id: 'p39', category: 'plan', text: '列出本周最想完成的三件事。' },
  { id: 'p40', category: 'plan', text: '下个月你有什么目标？具体怎么做？' },
  { id: 'p41', category: 'plan', text: '有什么技能你想在未来半年内学会的？' },
  { id: 'p42', category: 'plan', text: '你的年度目标进展如何？需要调整吗？' },
  { id: 'p43', category: 'plan', text: '列一个你想读的书单。' },
  { id: 'p44', category: 'plan', text: '规划一下你的理想周末。' },
  { id: 'p45', category: 'plan', text: '写下你明年的三个关键词。' },
  { id: 'p46', category: 'plan', text: '你的职业生涯/学业下一步想要达到什么？' },
  { id: 'p47', category: 'plan', text: '列出你健康生活的小目标。' },
  { id: 'p48', category: 'plan', text: '你对未来五年有什么想象？大胆写下来。' },
];

const CATEGORIES = [
  { key: 'all', label: '全部', icon: '✨' },
  { key: 'diary', label: '日记', icon: '📔' },
  { key: 'gratitude', label: '感恩', icon: '🙏' },
  { key: 'reflect', label: '反思', icon: '💭' },
  { key: 'creative', label: '创意', icon: '🎨' },
  { key: 'plan', label: '计划', icon: '🎯' },
];

function getPrompts(category) {
  if (!category || category === 'all') return PROMPTS;
  return PROMPTS.filter(p => p.category === category);
}

function randomPrompt(category) {
  const list = getPrompts(category);
  return list[Math.floor(Math.random() * list.length)];
}

module.exports = { PROMPTS, CATEGORIES, getPrompts, randomPrompt };
