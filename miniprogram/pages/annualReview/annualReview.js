// 年度回顾 - 综合年度数据报告
const app = getApp();
const db = wx.cloud.database();

// 年度语录
const YEAR_QUOTES = [
  '每一篇笔记，都是时间的琥珀。',
  '这一年，你用文字丈量了世界。',
  '记录本身就是一种力量。',
  '回头看，每一步都算数。',
  '你的坚持，时间都记得。',
  '写作是与未来自己的对话。',
  '平凡的日子里，藏着不平凡的坚持。'
];

Page({
  data: {
    theme: 'light',
    year: new Date().getFullYear(),
    loading: true,
    quote: '',
    // 年度概览
    overview: {
      totalNotes: 0,
      totalTodos: 0,
      doneTodos: 0,
      totalWords: 0,
      activeDays: 0,
      longestStreak: 0,
      avgDailyWords: 0,
      starNotes: 0
    },
    // 月度趋势
    monthlyData: [],
    // 分类统计
    categoryStats: [],
    // 年度关键词（高频标签）
    topTags: [],
    // 最勤奋月份
    bestMonth: null,
    // 最长笔记
    longestNote: null,
    // 时间分布（上午/下午/晚上）
    timeDistribution: [],
    // 动画控制
    showContent: false
  },

  onLoad() {
    // Android/鸿蒙兼容性检测
    const sysInfo = wx.getDeviceInfo ? wx.getDeviceInfo() : {};
    this.setData({ 
      theme: app.globalData.theme || 'light',
      isOhos: (sysInfo.platform||'') === 'ohos',
      year: new Date().getFullYear(),
      quote: YEAR_QUOTES[Math.floor(Math.random() * YEAR_QUOTES.length)]
    });
    this.loadAnnualData();
  },

  async loadAnnualData() {
    const openid = wx.getStorageSync('openid');
    if (!openid) { this.setData({ loading: false }); return; }

    const y = this.data.year;
    const yearStart = new Date(y, 0, 1);
    const yearEnd = new Date(y + 1, 0, 1);

    try {
      // 并行加载各类数据
      const [notesRes, todosRes] = await Promise.all([
        db.collection('notes')
          .where({ createdAt: db.command.gte(yearStart).and(db.command.lt(yearEnd)) })
          .orderBy('createdAt', 'asc')
          .limit(1000)
          .get(),
        db.collection('todos')
          .where({ createdAt: db.command.gte(yearStart).and(db.command.lt(yearEnd)) })
          .limit(1000)
          .get()
      ]);

      const notes = notesRes.data || [];
      const todos = todosRes.data || [];

      // 补充分页获取更多笔记
      let allNotes = [...notes];
      if (notes.length >= 1000) {
        try {
          let lastDate = notes[notes.length - 1].createdAt;
          for (let i = 0; i < 5; i++) {
            const more = await db.collection('notes')
              .where(db.command.and([
                { createdAt: db.command.gte(yearStart) },
                { createdAt: db.command.lt(yearEnd) },
                { createdAt: db.command.gt(lastDate) }
              ]))
              .orderBy('createdAt', 'asc')
              .limit(1000)
              .get();
            if (!more.data || more.data.length === 0) break;
            allNotes = allNotes.concat(more.data);
            lastDate = more.data[more.data.length - 1].createdAt;
            if (more.data.length < 1000) break;
          }
        } catch(e) {}
      }

      this.processData(allNotes, todos);

      // 延迟显示动画
      setTimeout(() => this.setData({ showContent: true }), 300);
    } catch(e) {
      console.error('[annualReview] 加载失败:', e);
      this.setData({ loading: false });
    }
  },

  processData(notes, todos) {
    const y = this.data.year;

    // ===== 笔记统计 =====
    let totalWords = 0;
    const monthNoteCount = Array(12).fill(0);
    const monthWordCount = Array(12).fill(0);
    const catCount = {};
    const tagFreq = {};
    const hourDist = Array(24).fill(0);
    const daySet = new Set();  // 活跃天数
    let longestNote = null;
    let maxLen = 0;
    let starCount = 0;

    notes.forEach(n => {
      // 字数统计
      const plainText = (n.content || '').replace(/<[^>]+>/g, '').replace(/\s/g, '');
      const wlen = plainText.length;
      totalWords += wlen;

      // 分类统计
      const cat = n.category || 'other';
      catCount[cat] = (catCount[cat] || 0) + 1;

      // 标签频率
      (n.tags || []).forEach(t => {
        tagFreq[t] = (tagFreq[t] || 0) + 1;
      });

      // 月度统计
      const d = n.createdAt instanceof Date ? n.createdAt : new Date(n.createdAt);
      if (d.getFullYear() === y) {
        const mIdx = d.getMonth();
        monthNoteCount[mIdx]++;
        monthWordCount[mIdx] += wlen;
        daySet.add(this._fmtKey(d));

        // 小时分布
        hourDist[d.getHours()]++;

        // 最长笔记
        if (wlen > maxLen) {
          maxLen = wlen;
          longestNote = { title: n.title || '无标题', words: wlen, date: this._fmtKey(d), _id: n._id };
        }
      }

      // 收藏数
      if (n.starred) starCount++;
    });

    // ===== 待办统计 =====
    let doneCount = 0;
    todos.forEach(t => { if (t.completed) doneCount++; });

    // ===== 连续活跃天数 =====
    const sortedDays = Array.from(daySet).sort();
    let currentStreak = 0, longestStreak = 0, tempStreak = 1;
    for (let i = 1; i < sortedDays.length; i++) {
      const diff = this._dayDiff(sortedDays[i-1], sortedDays[i]);
      if (diff === 1) { tempStreak++; }
      else { longestStreak = Math.max(longestStreak, tempStreak); tempStreak = 1; }
    }
    longestStreak = Math.max(longestStreak, tempStreak);

    // 今日是否连续
    const todayStr = this._fmtKey(new Date());
    const yesterdayStr = this._fmtKey(new Date(Date.now() - 86400000));
    if (sortedDays.includes(todayStr) || sortedDays.includes(yesterdayStr)) {
      currentStreak = 1;
      for (let i = sortedDays.length - 1; i > 0; i--) {
        if (this._dayDiff(sortedDays[i-1], sortedDays[i]) === 1) currentStreak++;
        else break;
      }
    }

    // ===== 最佳月份 =====
    const MONTH_NAMES = ['1月','2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月'];
    let bestMonthIdx = 0;
    for (let i = 1; i < 12; i++) {
      if (monthNoteCount[i] > monthNoteCount[bestMonthIdx]) bestMonthIdx = i;
    }

    // 月度数据
    const monthlyData = monthNoteCount.map((cnt, i) => ({
      month: MONTH_NAMES[i],
      notes: cnt,
      words: monthWordCount[i]
    }));

    // 分类排序 —— 预计算百分比
    const CAT_MAP = { daily:'📔 日记', work:'💼 工作', study:'📚 学习', idea:'💡 灵感', other:'📝 其他' };
    const categoryStatsRaw = Object.entries(catCount)
      .map(([k,v]) => ({ key:k, label: CAT_MAP[k]||k, count:v }))
      .sort((a,b) => b.count - a.count)
      .slice(0, 6);
    const maxCatCount = categoryStatsRaw.length > 0 ? categoryStatsRaw[0].count : 1;
    const categoryStats = categoryStatsRaw.map(item => ({
      ...item,
      percent: Math.round(item.count * 100 / maxCatCount)
    }));

    // TOP 标签
    const topTags = Object.entries(tagFreq)
      .sort((a,b) => b[1]-a[1])
      .slice(0, 8)
      .map(([t,c]) => ({ tag:t, count:c }));

    // 时间段分布（早/中/晚/深夜）—— 预计算百分比
    const timeDistributionRaw = [
      { label:'清晨 5-8点', count: hourDist.slice(5,9).reduce((a,b)=>a+b,0), color:'#F1C40F' },
      { label:'上午 8-12点', count: hourDist.slice(8,12).reduce((a,b)=>a+b,0), color:'#2ECC71' },
      { label:'下午 12-18点', count: hourDist.slice(12,18).reduce((a,b)=>a+b,0), color:'#3498DB' },
      { label:'傍晚 18-21点', count: hourDist.slice(18,21).reduce((a,b)=>a+b,0), color:'#9B59B6' },
      { label:'夜晚 21-24点', count: hourDist.slice(21,24).reduce((a,b)=>a+b,0), color:'#E74C3C' },
      { label:'深夜 0-5点', count: [...hourDist.slice(0,5), ...hourDist.slice(24)].reduce((a,b)=>a+b,0), color:'#34495E' }
    ];
    const maxTimeCount = Math.max(...timeDistributionRaw.map(i => i.count), 1);
    const timeDistribution = timeDistributionRaw.map(item => ({
      ...item,
      percent: Math.round(item.count * 100 / maxTimeCount)
    }));

    this.setData({
      loading: false,
      overview: {
        totalNotes: notes.length,
        totalTodos: todos.length,
        doneTodos: doneCount,
        totalWords,
        activeDays: daySet.size,
        longestStreak,
        avgDailyWords: daySet.size > 0 ? Math.round(totalWords / daySet.size) : 0,
        starNotes: starCount
      },
      monthlyData,
      categoryStats,
      topTags,
      bestMonth: { name: MONTH_NAMES[bestMonthIdx], count: monthNoteCount[bestMonthIdx] },
      longestNote,
      timeDistribution
    });
  },

  switchYear() {
    const cur = this.data.year;
    const nowY = new Date().getFullYear();
    const next = cur === nowY ? cur - 1 : nowY;
    this.setData({ year: next, loading: true, showContent: false });
    this.loadAnnualData();
  },

  openLongestNote() {
    const { longestNote } = this.data;
    if (!longestNote || !longestNote._id) return;
    wx.navigateTo({
      url: `/pages/note/edit?id=${longestNote._id}`
    });
  },

  onShareAppMessage() {
    const { overview, year } = this.data;
    return {
      title: `我的${year}年度报告：写了${overview.totalWords}字，记了${overview.totalNotes}篇`,
      path: '/pages/annualReview/annualReview'
    };
  },

  _fmtKey(d) {
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  },

  _dayDiff(d1, d2) {
    return Math.round((new Date(d2) - new Date(d1)) / 86400000);
  }
});
