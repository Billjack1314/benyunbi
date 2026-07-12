// 快捷短语/文本片段管理工具
const STORAGE_KEY = 'quickSnippets';

// 内置默认片段
const DEFAULT_SNIPPETS = [
  { id: 's1', label: '📋 会议纪要', content: '## 会议主题\n- 参会人员：\n- 时间：\n- 地点：\n\n### 议程\n1. \n2. \n3. \n\n### 结论\n- \n- \n\n### 待办事项\n- [ ] \n- [ ] ' },
  { id: 's2', label: '📚 学习笔记', content: '## 知识点：\n\n### 核心概念\n\n### 关键要点\n1. \n2. \n3. \n\n### 个人理解\n\n### 相关链接\n- ' },
  { id: 's3', label: '💡 每日复盘', content: '## 📅 日期：\n\n### ✅ 今日完成\n- [ ]\n- [ ]\n\n### 💪 明日计划\n- [ ]\n- [ ]\n\n### 💭 今日感悟\n\n### ⏰ 耗时统计' },
  { id: 's4', label: '🎯 OKR 目标', content: '## 🎯 O（目标）：\n\n### KR（关键结果）\n**KR1:**  ___________ 度量标准：___\n**KR2:**  ___________ 度量标准：___\n**KR3:**  ___________ 度量标准：___\n\n### 行动计划\n- [ ] \n- [ ] \n\n### 进度追踪' },
  { id: 's5', label: '📖 读书笔记', content: '## 《》\n\n### 作者：\n\n### 核心观点\n> \n\n### 精彩摘录\n> \n> \n\n### 个人思考\n\n### 实践应用' },
  { id: 's6', label: '💼 工作日报', content: '## 📊 工作日报\n📅 日期：\n\n### ✅ 本日完成\n1. \n2. \n3. \n\n### 🔜 进行中\n- \n\n### ❓ 问题与风险\n- \n\n### 📌 明日计划\n- \n- ' },
  { id: 's7', label: '🛒 购物清单', content: '## 🛒 购物清单\n\n### 食品生鲜\n- [ ] \n- [ ] \n\n### 日用品\n- [ ] \n- [ ] \n\n### 数码/其他\n- [ ] \n- [ ] \n\n---\n**预算：¥______**' },
  { id: 's8', label: '✈️ 旅行计划', content: '## 🧳 旅行计划\n### 目的地：\n\n### 行前准备\n- [ ] 机票/火车票\n- [ ] 酒店/民宿\n- [ ] 行李打包\n- [ ] 必备证件\n\n### 行程安排\n| 日期 | 上午 | 下午 | 晚上 |\n|------|------|------|------|\n| D1 | | | |\n| D2 | | | |\n\n### 备忘\n- ' },
  { id: 's9', label: '🔗 常用格式', content: `**加粗文字**
*斜体文字*
~~删除线~~
[超链接](url)
\`行内代码\`

> 引用内容

- 无序列表项
1. 有序列表项` },
  { id: 's10', label: '⭐ 收藏网址', content: `## 🔗 网页收藏

**标题：**

**URL：**

**标签：** # # 

**摘要：**

---

**备注：**` }
];

function getSnippets() {
  const stored = wx.getStorageSync(STORAGE_KEY);
  if (stored && stored.length > 0) return stored;
  // 首次使用，保存默认片段
  wx.setStorageSync(STORAGE_KEY, DEFAULT_SNIPPETS);
  return DEFAULT_SNIPPETS;
}

function saveSnippets(snippets) {
  wx.setStorageSync(STORAGE_KEY, snippets);
}

function addSnippet(label, content) {
  const snippets = getSnippets();
  snippets.unshift({
    id: 'custom_' + Date.now(),
    label,
    content
  });
  saveSnippets(snippets);
  return snippets;
}

function deleteSnippet(id) {
  let snippets = getSnippets();
  snippets = snippets.filter(s => s.id !== id);
  saveSnippets(snippets);
  return snippets;
}

function updateSnippet(id, label, content) {
  const snippets = getSnippets();
  const idx = snippets.findIndex(s => s.id === id);
  if (idx !== -1) {
    snippets[idx] = { ...snippets[idx], label, content };
    saveSnippets(snippets);
  }
  return snippets;
}

function resetToDefault() {
  wx.removeStorageSync(STORAGE_KEY);
  wx.setStorageSync(STORAGE_KEY, DEFAULT_SNIPPETS);
  return DEFAULT_SNIPPETS;
}

module.exports = {
  getSnippets, addSnippet, deleteSnippet, updateSnippet, resetToDefault, DEFAULT_SNIPPETS
};
