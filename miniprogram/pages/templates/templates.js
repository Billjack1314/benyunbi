// 模板库页面 - 横条卡片 + Canvas 预览图片
const app = getApp();

// 模板分类颜色
const CAT_COLORS = {
  work: { bg: '#E8F5E9', color: '#2E7D32' },
  life: { bg: '#FFF3E0', color: '#EF6C00' },
  study: { bg: '#E3F2FD', color: '#1565C0' },
  plan: { bg: '#F3E5F5', color: '#7B1FA2' }
};

const TEMPLATES = [
  {
    id: 'meeting', title: '会议纪要', icon: '📋',
    cat: 'work', catName: '工作', desc: '记录会议内容、决议事项和待办任务',
    fields: ['主题', '日期', '参会人', '决议', '待办'],
    content: `# 会议纪要\n\n**会议主题**：\n**日期**：\n**参会人员**：\n**主持人**：\n\n---\n\n## 会议内容\n1. \n\n## 决议事项\n- \n\n## 待办事项\n- [ ] \n\n## 下次会议\n**时间**：\n**议题**：`
  },
  {
    id: 'weekly', title: '周报模板', icon: '📊',
    cat: 'work', catName: '工作', desc: '每周工作总结与计划汇报',
    fields: ['完成', '问题', '计划', '总结'],
    content: `# 周报\n\n**姓名**：\n**日期**： ~ \n**本周关键词**：\n\n---\n\n## 本周完成\n1. \n\n## 遇到的问题\n- \n\n## 下周计划\n1. \n\n## 思考与总结\n`
  },
  {
    id: 'okr', title: 'OKR目标管理', icon: '🎯',
    cat: 'work', catName: '工作', desc: '目标与关键结果管理，含周进度追踪',
    fields: ['目标', '关键结果', '进度', '复盘'],
    content: `# OKR 目标管理\n\n**周期**：Q\n**制定日期**：\n\n---\n\n## Objective 1：\n**关键结果**\n- [ ] KR1:\n- [ ] KR2:\n\n## Objective 2：\n**关键结果**\n- [ ] KR1:\n\n## 复盘总结\n**做得好的**：\n**需改进的**：`
  },
  {
    id: 'retro', title: '复盘模板', icon: '🔄',
    cat: 'work', catName: '工作', desc: 'KISS模型复盘，Keep/Improve/Stop/Start',
    fields: ['预期', '实际', '差距', 'KISS', '行动'],
    content: `# 复盘记录\n\n**事件/项目**：\n**日期**：\n\n---\n\n## 预期目标 vs 实际结果\n\n## 做得好的 (Keep)\n- \n\n## 需要改进 (Improve)\n- \n\n## 停止做 (Stop)\n- \n\n## 开始做 (Start)\n- `
  },
  {
    id: 'interview', title: '面试准备', icon: '💼',
    cat: 'work', catName: '工作', desc: '面试前全面准备，含公司调研和STAR案例',
    fields: ['调研', '自我介绍', 'STAR案例', 'Q&A'],
    content: `# 面试准备\n\n**公司**：\n**职位**：\n**面试时间**：\n\n---\n\n## 公司调研\n**主营业务**：\n**核心产品**：\n\n## 自我介绍\n> (30秒版本)\n> (2分钟版本)\n\n## STAR案例\n案例1：\n案例2：\n\n## 我要问的问题\n1. \n2. `
  },
  {
    id: 'diary', title: '日记模板', icon: '📔',
    cat: 'life', catName: '生活', desc: '每日心情记录与生活回顾',
    fields: ['天气', '心情', '事项', '收获', '明日'],
    content: `# 日记\n\n**日期**：\n**天气**：\n**心情**：\n\n---\n\n## 今日事项\n1. \n\n## 今日收获\n\n## 明日计划\n- [ ] \n\n## 碎碎念\n`
  },
  {
    id: 'recipe', title: '食谱记录', icon: '🍳',
    cat: 'life', catName: '生活', desc: '记录菜谱、食材步骤和烹饪心得',
    fields: ['食材', '调料', '步骤', '心得'],
    content: `# 食谱\n\n**菜名**：\n**难度**：⭐⭐⭐\n**烹饪时间**： 分钟\n\n---\n\n## 食材清单\n| 食材 | 用量 |\n|------|------|\n|      |      |\n\n## 步骤\n### 准备工作\n1. \n\n### 烹饪过程\n1. \n2. \n3. \n\n## 心得笔记\n**口感评价**：\n**改进建议**：`
  },
  {
    id: 'fitness', title: '健身计划', icon: '💪',
    cat: 'life', catName: '生活', desc: '训练安排+饮食计划+身体数据追踪',
    fields: ['训练', '饮食', '数据', '周记录'],
    content: `# 健身计划\n\n**目标**：\n**周期**： 周\n\n---\n\n## 身体数据\n| 指标 | 初始值 | 目标值 |\n|------|--------|--------|\n| 体重 |        |        |\n\n## 训练安排\n### 周一：胸+三头\n- \n### 周三：背+二头\n- \n### 周五：腿+肩\n- \n\n## 饮食计划\n**早餐**：\n**午餐**：\n**晚餐**：\n\n## 总结\n**本周亮点**：`
  },
  {
    id: 'budget', title: '月度预算', icon: '💰',
    cat: 'life', catName: '生活', desc: '收入支出管理，固定/弹性分类记账',
    fields: ['收入', '固定支出', '弹性支出', '储蓄'],
    content: `# 月度预算\n\n**月份**：\n**预算总额**：\n\n---\n\n## 收入\n| 来源 | 金额 |\n|------|------|\n| 工资 |      |\n\n## 固定支出\n| 项目 | 预算 | 实际 |\n|------|------|------|\n| 房租 |      |      |\n\n## 弹性支出\n| 项目 | 预算 | 实际 |\n|------|------|------|\n| 餐饮 |      |      |\n\n## 月度总结\n**超支项**：\n**节约项**：`
  },
  {
    id: 'reading', title: '读书笔记', icon: '📚',
    cat: 'study', catName: '学习', desc: '书籍阅读记录，摘录感悟与行动清单',
    fields: ['书名', '摘要', '摘录', '感悟', '行动'],
    content: `# 读书笔记\n\n**书名**：\n**作者**：\n**评分**：⭐ × \n\n---\n\n## 摘要\n\n## 精彩摘录\n> \n\n## 个人感悟\n\n## 行动清单\n- [ ] `
  },
  {
    id: 'knowledge', title: '知识卡片', icon: '📝',
    cat: 'study', catName: '学习', desc: '碎片知识整理，核心概念与关联应用',
    fields: ['概念', '要点', '理解', '关联', '场景'],
    content: `# 知识卡片\n\n**主题**：\n**来源**：\n\n---\n\n## 核心概念\n> \n\n## 关键要点\n1. \n2. \n3. \n\n## 个人理解\n\n## 关联知识\n- \n\n## 应用场景\n- \n\n## 待深入研究\n- [ ] `
  },
  {
    id: 'study', title: '学习笔记', icon: '🎓',
    cat: 'study', catName: '学习', desc: '课程学习记录，知识点梳理与课后练习',
    fields: ['目标', '知识点', '概念', '练习', '疑问'],
    content: `# 学习笔记\n\n**课程/主题**：\n**讲师**：\n**学习时长**：\n\n---\n\n## 学习目标\n- \n\n## 核心知识点\n### 1. \n### 2. \n### 3. \n\n## 重要概念\n> \n\n## 课后练习\n1. \n2. \n\n## 疑问与解答\n**Q1**：\n**A1**：\n\n## 下次学习计划\n- [ ] `
  },
  {
    id: 'project', title: '项目计划', icon: '🚀',
    cat: 'plan', catName: '计划', desc: '项目管理，里程碑拆解与风险应对',
    fields: ['目标', '里程碑', '风险', '资源'],
    content: `# 项目计划\n\n**项目名称**：\n**负责人**：\n**截止日期**：\n\n---\n\n## 项目目标\n\n## 里程碑\n| 阶段 | 内容 | 状态 |\n|------|------|------|\n| 1    |      | ⬜   |\n| 2    |      | ⬜   |\n\n## 风险与应对\n- \n\n## 资源需求\n- `
  },
  {
    id: 'habit', title: '习惯追踪', icon: '🎯',
    cat: 'plan', catName: '计划', desc: '每日习惯打卡与周期性总结',
    fields: ['打卡', '坚持天数', '感悟'],
    content: `# 习惯追踪\n\n**周期**：\n\n---\n\n## 每日打卡\n- [ ] 早起 (06:00)\n- [ ] 运动 (30分钟)\n- [ ] 阅读 (30分钟)\n- [ ] 冥想 (10分钟)\n- [ ] 复盘\n\n## 周总结\n**坚持天数**：/7\n**感悟**：`
  },
  {
    id: 'travel', title: '旅行计划', icon: '✈️',
    cat: 'plan', catName: '计划', desc: '旅行行程规划，含预算与打包清单',
    fields: ['行程', '预算', '打包', '注意'],
    content: `# 旅行计划\n\n**目的地**：\n**日期**： ~ \n**同行**：\n\n---\n\n## 行程安排\n### Day 1\n- \n### Day 2\n- \n\n## 预算\n| 项目 | 预算 |\n|------|------|\n| 交通 |      |\n| 住宿 |      |\n\n## 打包清单\n- [ ] 证件\n- [ ] 衣物\n- [ ] 充电器\n\n## 注意事项\n- `
  },
  {
    id: 'goal', title: '年度目标', icon: '🏆',
    cat: 'plan', catName: '计划', desc: '年度四大维度目标设定与季度拆解',
    fields: ['工作', '学习', '生活', '健康', '季度'],
    content: `# 年度目标\n\n**年份**：\n\n---\n\n## 工作目标\n1. \n\n## 学习目标\n1. \n\n## 生活目标\n1. \n\n## 健康目标\n1. \n\n---\n\n## 季度拆解\n### Q1\n- [ ] \n### Q2\n- [ ] \n### Q3\n- [ ] \n### Q4\n- [ ] `
  }
];

Page({
  data: {
    theme: 'light',
    templates: [],
    allTemplates: [],
    searchKeyword: '',
    currentCat: 'all',
    showPreview: false,
    previewImage: '',
    canvasHeight: 400,
    currentTpl: null
  },

  // ====== Markdown 转 HTML ======
  // 将模板的 Markdown 内容转为富文本 HTML，适配微信 Editor 组件
  mdToHtml(md) {
    if (!md) return '';
    let html = md;
    // 转义 HTML 实体（先处理，防止 XSS）
    html = html.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    // 标题 ## / #
    html = html.replace(/^### (.+)$/gm, '<h3 style="font-size:16px;font-weight:bold;color:#333;margin:20rpx 0 8rpx;">$1</h3>');
    html = html.replace(/^## (.+)$/gm, '<h2 style="font-size:18px;font-weight:bold;color:#2D8B7A;margin:24rpx 0 10rpx;">$1</h2>');
    html = html.replace(/^# (.+)$/gm, '<h1 style="font-size:22px;font-weight:bold;color:#222;margin:28rpx 0 12rpx;">$1</h1>');
    // 加粗 **text**
    html = html.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
    // 斜体 *text* (非加粗)
    html = html.replace(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/g, '<i>$1</i>');
    // 分割线 ---
    html = html.replace(/^---+$/gm, '<hr style="border:none;border-top:1px solid #eee;margin:16rpx 0;">');
    // 引用 >
    html = html.replace(/^&gt; (.+)$/gm, '<blockquote style="border-left:6rpx solid #2D8B7A;padding-left:20rpx;color:#666;margin:12rpx 0;background:#f9f9f9;border-radius:0 8rpx 8rpx 0;">$1</blockquote>');
    // 无序列表 - [ ] / -
    html = html.replace(/^- \[ \] (.+)$/gm, '<p style="margin:4rpx 0;"><span style="color:#ccc;">☐</span> $1</p>');
    html = html.replace(/^- (.+)$/gm, '<p style="margin:4rpx 0;padding-left:16rpx;">• $1</p>');
    // 有序列表
    html = html.replace(/^\d+\. (.+)$/gm, '<p style="margin:4rpx 0;padding-left:16rpx;">$1</p>');
    // 表格行 | ... |
    const tableRows = [];
    html = html.replace(/^(|.+\|)(.+\|)(|.+)/gm, (match) => {
      const cells = match.split('|').filter(c => c.trim());
      if (cells.every(c => /^[\s\-:]+$/.test(c))) return ''; // skip separator row
      const tds = cells.map(c => `<td style="padding:8rpx 14rpx;border-bottom:1px solid #eee;font-size:26rpx;">${c.trim()}</td>`).join('');
      tableRows.push(`<tr>${tds}</tr>`);
      return '';
    });
    if (tableRows.length > 0) {
      html += `<table style="width:100%;border-collapse:collapse;margin:12rpx 0;">${tableRows.join('')}</table>`;
    }
    // 普通段落（空行分隔）
    html = html.replace(/\n\n/g, '</p><p style="margin:8rpx 0;line-height:1.7;color:#444;">');
    // 单个换行转 <br>
    html = html.replace(/\n/g, '<br/>');
    // 包裹整体
    html = `<section style="padding:10rpx 0;">${html}</section>`;
    return html;
  },

  onLoad() {
    const openid = wx.getStorageSync('openid');
    if (!openid) {
      wx.showToast({ title: '请先登录', icon: 'none' });
      setTimeout(() => wx.switchTab({ url: '/pages/mine/mine' }), 1500);
      return;
    }
    this.setData({ theme: app.globalData.theme || 'light' });
    this.initTemplates();
  },

  initTemplates() {
    const list = TEMPLATES.map(t => ({
      ...t,
      color: (CAT_COLORS[t.cat] && CAT_COLORS[t.cat].bg) || '#F5F5F5'
    }));
    this.setData({ templates: list, allTemplates: list });
  },

  onShow() {
    this.setData({ theme: app.globalData.theme || 'light' });
  },

  // 分类切换
  switchCategory(e) {
    const cat = e.currentTarget.dataset.cat;
    this.setData({ currentCat: cat });
    if (cat === 'all') {
      this.initTemplates();
    } else {
      const filtered = this.data.allTemplates.filter(t => t.cat === cat);
      this.setData({ templates: filtered });
    }
  },

  // 搜索
  onSearchInput(e) {
    const kw = e.detail.value.trim().toLowerCase();
    this.setData({ searchKeyword: kw });
    let base = this.data.currentCat === 'all'
      ? this.data.allTemplates
      : this.data.allTemplates.filter(t => t.cat === this.data.currentCat);
    if (kw) {
      base = base.filter(t =>
        t.title.toLowerCase().includes(kw) || t.desc.toLowerCase().includes(kw)
      );
    }
    this.setData({ templates: base });
  },

  // 使用模板
  useTemplate(e) {
    const { id, title, content } = e.currentTarget.dataset;
    // 将模板 Markdown 转为 HTML 再传入编辑器
    const htmlContent = this.mdToHtml(content);
    wx.navigateTo({
      url: `/pages/note/edit?template=${id}&title=${encodeURIComponent(title)}&content=${encodeURIComponent(htmlContent)}`
    });
  },

  // ====== Canvas 预览图 ======
  previewTemplate(e) {
    const idx = e.currentTarget.dataset.idx;
    const tpl = this.data.templates[idx];
    if (!tpl) return;

    this.setData({
      showPreview: true,
      currentTpl: tpl,
      previewImage: ''
    });

    // 延迟等弹窗显示后再绘制 Canvas
    setTimeout(() => {
      this.drawPreviewCard(tpl);
    }, 300);
  },

  drawPreviewCard(tpl) {
    const query = this.createSelectorQuery();
    query.select('#previewCanvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (!res || !res[0] || !res[0].node) return;

        const canvas = res[0].node;
        const dpr = wx.getWindowInfo().pixelRatio || 2;
        const W = 300; // 绘制宽度
        const H = this.calcHeight(tpl); // 动态高度

        canvas.width = W * dpr;
        canvas.height = H * dpr;
        this.setData({ canvasHeight: H });

        const ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);

        const catInfo = CAT_COLORS[tpl.cat] || CAT_COLORS.plan;

        // 背景
        ctx.fillStyle = '#FFFFFF';
        this.roundRect(ctx, 0, 0, W, H, 16);

        // 顶部彩色条
        ctx.fillStyle = catInfo.color;
        this.roundRect(ctx, 0, 0, W, 56, { tl: 16, tr: 16, bl: 0, br: 0 });

        // 标题行
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 18px sans-serif';
        ctx.textBaseline = 'middle';
        ctx.fillText(tpl.icon + '  ' + tpl.title, 20, 28);

        // 分类标签
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(tpl.catName, W - 20, 28);
        ctx.textAlign = 'left';

        // 描述
        ctx.fillStyle = '#666666';
        ctx.font = '12px sans-serif';
        ctx.fillText(tpl.desc, 20, 76);

        // 分割线
        ctx.strokeStyle = '#EEEEEE';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(20, 94);
        ctx.lineTo(W - 20, 94);
        ctx.stroke();

        // 字段标签
        let yPos = 118;
        ctx.fillStyle = '#999999';
        ctx.font = '11px sans-serif';
        ctx.fillText('包含模块', 20, yPos);

        yPos += 24;
        tpl.fields.forEach((f, i) => {
          // 圆点
          ctx.fillStyle = catInfo.color;
          ctx.globalAlpha = 0.15 + i * 0.08;
          ctx.beginPath();
          ctx.arc(26, yPos - 4, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;

          // 文字
          ctx.fillStyle = '#444444';
          ctx.font = '13px sans-serif';
          ctx.fillText('  ' + f, 18, yPos);
          yPos += 30;
        });

        // 分割线
        ctx.strokeStyle = '#EEEEEE';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(20, yPos + 6);
        ctx.lineTo(W - 20, yPos + 6);
        ctx.stroke();

        // 内容预览区标题
        yPos += 28;
        ctx.fillStyle = '#999999';
        ctx.font = '11px sans-serif';
        ctx.fillText('模板结构预览', 20, yPos);

        yPos += 22;
        const lines = this.getContentLines(tpl.content, 32);
        lines.forEach(line => {
          ctx.fillStyle = line.type === 'heading' ? catInfo.color : '#888888';
          ctx.font = line.type === 'heading' ? 'bold 13px sans-serif' : '11px sans-serif';
          const prefix = line.type === 'heading' ? '■ ' : (line.type === 'field' ? '▸ ' : '  ');
          ctx.fillText(prefix + line.text, line.type === 'heading' ? 18 : (line.type === 'field' ? 24 : 30), yPos);
          yPos += 22;
        });

        // 底部品牌
        ctx.fillStyle = '#CCCCCC';
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('奔云笔 · 模板库', W / 2, H - 14);
        ctx.textAlign = 'left';

        // 导出为临时图片
        setTimeout(() => {
          wx.canvasToTempFilePath({
            canvas: canvas,
            width: W,
            height: H,
            destWidth: W * 2,
            destHeight: H * 2,
            fileType: 'png',
            quality: 1,
            success: (res) => {
              this.setData({ previewImage: res.tempFilePath });
            }
          });
        }, 100);
      });
  },

  // 计算画布高度
  calcHeight(tpl) {
    return Math.max(340, 220 + tpl.fields.length * 30 + 80);
  },

  // 解析内容为预览行
  getContentLines(content, maxLen) {
    const lines = [];
    const parts = content.split('\n');
    for (const p of parts) {
      const trimmed = p.trim();
      if (!trimmed) continue;
      if (/^#{1,3}\s/.test(trimmed)) {
        lines.push({ type: 'heading', text: trimmed.replace(/#{1,3}\s*/, '') });
      } else if (/^\*\*.*\*\*:?\s*$/.test(trimmed)) {
        lines.push({ type: 'field', text: trimmed.replace(/\*\*/g, '').replace(/[:：]\s*$/, '') });
      } else if (/^---+$/.test(trimmed)) {
        continue;
      } else {
        let text = trimmed.replace(/\*\*/g, '');
        if (text.length > maxLen) text = text.slice(0, maxLen) + '...';
        if (text) lines.push({ type: 'text', text: text });
      }
      if (lines.length >= 7) break;
    }
    return lines.slice(0, 7);
  },

  // 圆角矩形
  roundRect(ctx, x, y, w, h, r) {
    if (typeof r === 'number') r = { tl: r, tr: r, br: r, bl: r };
    ctx.beginPath();
    ctx.moveTo(x + r.tl, y);
    ctx.lineTo(x + w - r.tr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r.tr);
    ctx.lineTo(x + w, y + h - r.br);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r.br, y + h);
    ctx.lineTo(x + r.bl, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r.bl);
    ctx.lineTo(x, y + r.tl);
    ctx.quadraticCurveTo(x, y, x + r.tl, y);
    ctx.closePath();
    ctx.fill();
  },

  closePreview() {
    this.setData({ showPreview: false, previewImage: '', currentTpl: null });
  },

  preventClose() {},

  useCurrentTpl() {
    const tpl = this.data.currentTpl;
    if (!tpl) return;
    this.closePreview();
    // 将模板 Markdown 转为 HTML 再传入编辑器
    const htmlContent = this.mdToHtml(tpl.content);
    setTimeout(() => {
      wx.navigateTo({
        url: `/pages/note/edit?template=${tpl.id}&title=${encodeURIComponent(tpl.title)}&content=${encodeURIComponent(htmlContent)}`
      });
    }, 200);
  }
});
