// 成就徽章系统
const app = getApp();
const db = wx.cloud.database();

// 成就定义
const ACHIEVEMENTS = [
  // ===== 写作成就 =====
  { id: 'note_10', group: 'writing', icon: '✍️', name: '初露锋芒', desc: '创建 10 篇笔记', target: 10 },
  { id: 'note_50', group: 'writing', icon: '📝', name: '笔耕不辍', desc: '创建 50 篇笔记', target: 50 },
  { id: 'note_100', group: 'writing', icon: '📚', name: '著作等身', desc: '创建 100 篇笔记', target: 100 },
  { id: 'note_500', group: 'writing', icon: '🏛️', name: '文库大师', desc: '创建 500 篇笔记', target: 500 },
  { id: 'words_1000', group: 'writing', icon: '🔤', name: '千字文', desc: '累计写作 1,000 字', target: 1000 },
  { id: 'words_10000', group: 'writing', icon: '📖', name: '万字户', desc: '累计写作 10,000 字', target: 10000 },
  { id: 'words_50000', group: 'writing', icon: '📕', name: '小作家', desc: '累计写作 50,000 字', target: 50000 },
  { id: 'words_100000', group: 'writing', icon: '📗', name: '长篇小说', desc: '累计写作 100,000 字', target: 100000 },
  { id: 'late_writer', group: 'writing', icon: '🌙', name: '夜猫子', desc: '深夜写作 10 次', target: 10 },
  { id: 'early_writer', group: 'writing', icon: '🌅', name: '早起鸟', desc: '清晨写作 10 次', target: 10 },

  // ===== 打卡成就 =====
  { id: 'checkin_7', group: 'checkin', icon: '🔥', name: '连续7天', desc: '连续打卡 7 天', target: 7 },
  { id: 'checkin_21', group: 'checkin', icon: '💪', name: '21天习惯', desc: '连续打卡 21 天', target: 21 },
  { id: 'checkin_100', group: 'checkin', icon: '🏅', name: '百日打卡', desc: '累计打卡 100 天', target: 100 },
  { id: 'checkin_365', group: 'checkin', icon: '👑', name: '全年打卡', desc: '累计打卡 365 天', target: 365 },

  // ===== 番茄钟成就 =====
  { id: 'pomo_10', group: 'pomodoro', icon: '🍅', name: '番茄新手', desc: '完成 10 个番茄钟', target: 10 },
  { id: 'pomo_50', group: 'pomodoro', icon: '🍕', name: '番茄达人', desc: '完成 50 个番茄钟', target: 50 },
  { id: 'pomo_200', group: 'pomodoro', icon: '🏆', name: '专注大师', desc: '完成 200 个番茄钟', target: 200 },
  { id: 'focus_10h', group: 'pomodoro', icon: '⏰', name: '专注10小时', desc: '累计专注 10 小时', target: 600 },
  { id: 'focus_50h', group: 'pomodoro', icon: '🎯', name: '专注50小时', desc: '累计专注 50 小时', target: 3000 },

  // ===== 待办成就 =====
  { id: 'todo_10', group: 'todo', icon: '✅', name: '效率新人', desc: '完成 10 个待办', target: 10 },
  { id: 'todo_50', group: 'todo', icon: '📋', name: '高效执行', desc: '完成 50 个待办', target: 50 },
  { id: 'todo_200', group: 'todo', icon: '🚀', name: '生产力机器', desc: '完成 200 个待办', target: 200 },

  // ===== 目标成就 =====
  { id: 'goal_1', group: 'goal', icon: '🎯', name: '目标起航', desc: '完成第 1 个目标', target: 1 },
  { id: 'goal_5', group: 'goal', icon: '🏁', name: '目标猎人', desc: '完成 5 个目标', target: 5 },
  { id: 'goal_20', group: 'goal', icon: '🌟', name: '目标大师', desc: '完成 20 个目标', target: 20 },
];

const GROUP_NAMES = {
  writing: { name: '写作成就', icon: '✍️' },
  checkin: { name: '打卡成就', icon: '🔥' },
  pomodoro: { name: '番茄成就', icon: '🍅' },
  todo: { name: '待办成就', icon: '✅' },
  goal: { name: '目标成就', icon: '🎯' }
};

Page({
  data: {
    theme: 'light',
    achievementGroups: [],
    unlockedCount: 0,
    totalCount: ACHIEVEMENTS.length,
    progressPercent: 0,
    recentlyEarned: []
  },

  onLoad() {
    this.setData({ theme: app.globalData.theme || 'light' });
  },

  onShow() {
    this.loadAchievements();
  },

  // ===== 获取当前统计 =====
  getStats() {
    const now = new Date();
    const hour = now.getHours();
    return {
      noteCount: wx.getStorageSync('total_note_count') || 0,
      totalWords: wx.getStorageSync('total_words') || 0,
      lateCount: wx.getStorageSync('late_write_count') || 0,
      earlyCount: wx.getStorageSync('early_write_count') || 0,
      checkinStreak: wx.getStorageSync('max_checkin_streak') || 0,
      totalCheckins: wx.getStorageSync('total_checkins') || 0,
      pomoCount: wx.getStorageSync('total_pomo_count') || 0,
      totalFocusMin: wx.getStorageSync('total_focus_min') || 0,
      todoCount: wx.getStorageSync('completed_todo_count') || 0,
      goalCount: wx.getStorageSync('completed_goal_count') || 0,
      hour
    };
  },

  /** 从云端获取真实笔记数（本地缓存可能未初始化） */
  async _fetchRealNoteCount() {
    try {
      const openid = wx.getStorageSync('openid');
      if (!openid) return 0;
      const countRes = await db.collection('notes').where({ _openid: openid }).count();
      if (countRes.total > 0) {
        wx.setStorageSync('total_note_count', countRes.total);
      }
      return countRes.total;
    } catch(e) { return 0; }
  },

  /** 从云端获取真实待办完成数 */
  async _fetchRealTodoCount() {
    try {
      const openid = wx.getStorageSync('openid');
      if (!openid) return 0;
      const countRes = await db.collection('todos').where({ _openid: openid, done: true }).count();
      if (countRes.total > 0) {
        wx.setStorageSync('completed_todo_count', countRes.total);
      }
      return countRes.total;
    } catch(e) { return 0; }
  },

  async loadAchievements() {
    let stats = this.getStats();

    // 本地缓存未初始化时从云端拉取真实数据
    if (stats.noteCount === 0) {
      stats.noteCount = await this._fetchRealNoteCount();
    }
    if (stats.todoCount === 0) {
      stats.todoCount = await this._fetchRealTodoCount();
    }

    const earnedData = wx.getStorageSync('achievements') || {};
    const earnedIds = Object.keys(earnedData);

    const groups = {};
    let unlocked = 0;
    const recentlyEarned = [];

    ACHIEVEMENTS.forEach(a => {
      let current = 0;
      switch (a.group) {
        case 'writing':
          if (a.id === 'late_writer') current = stats.lateCount;
          else if (a.id === 'early_writer') current = stats.earlyCount;
          else if (a.id.startsWith('words_')) current = stats.totalWords;
          else current = stats.noteCount;
          break;
        case 'checkin':
          if (a.id.startsWith('checkin_') && a.target <= 21) current = stats.checkinStreak;
          else current = stats.totalCheckins;
          break;
        case 'pomodoro':
          if (a.id.startsWith('focus_')) current = stats.totalFocusMin;
          else current = stats.pomoCount;
          break;
        case 'todo':
          current = stats.todoCount;
          break;
        case 'goal':
          current = stats.goalCount;
          break;
      }

      const earned = earnedIds.includes(a.id) || current >= a.target;
      const progress = Math.min(100, Math.floor((current / a.target) * 100));
      const earnedDate = earnedData[a.id];

      if (!groups[a.group]) {
        groups[a.group] = { ...GROUP_NAMES[a.group], items: [], unlocked: 0, total: 0 };
      }
      groups[a.group].items.push({
        ...a,
        earned: earned || !!earnedDate,
        current: Math.min(current, a.target),
        progress,
        earnedDate: earnedDate || ''
      });
      groups[a.group].total++;
      if (earned || earnedDate) {
        groups[a.group].unlocked++;
        unlocked++;
        if (earnedDate && !earned) {
          // 已记录成就
        }
      }

      // 最新解锁
      if (earnedDate && recentlyEarned.length < 5) {
        recentlyEarned.push({ ...a, earnedDate });
      }
    });

    // 排序最近解锁
    recentlyEarned.sort((a, b) => (earnedData[b.id] || '').localeCompare(earnedData[a.id] || ''));

    this.setData({
      achievementGroups: Object.values(groups),
      unlockedCount: unlocked,
      progressPercent: Math.floor((unlocked / ACHIEVEMENTS.length) * 100),
      recentlyEarned: recentlyEarned.slice(0, 5)
    });
  },

  // ===== 全局成就检查函数（供其他页面调用） =====
  checkAchievements(stats) {
    const earnedData = wx.getStorageSync('achievements') || {};
    let newAchievements = [];

    ACHIEVEMENTS.forEach(a => {
      if (earnedData[a.id]) return;
      let current = 0;
      switch (a.group) {
        case 'writing':
          if (a.id === 'late_writer') current = stats.lateCount;
          else if (a.id === 'early_writer') current = stats.earlyCount;
          else if (a.id.startsWith('words_')) current = stats.totalWords;
          else current = stats.noteCount;
          break;
        case 'checkin':
          if (a.id.startsWith('checkin_') && a.target <= 21) current = stats.checkinStreak;
          else current = stats.totalCheckins;
          break;
        case 'pomodoro':
          if (a.id.startsWith('focus_')) current = stats.totalFocusMin;
          else current = stats.pomoCount;
          break;
        case 'todo':
          current = stats.todoCount;
          break;
        case 'goal':
          current = stats.goalCount;
          break;
      }

      if (current >= a.target) {
        const today = new Date();
        earnedData[a.id] = `${today.getFullYear()}/${(today.getMonth()+1).toString().padStart(2,'0')}/${today.getDate().toString().padStart(2,'0')}`;
        newAchievements.push(a);
      }
    });

    if (newAchievements.length) {
      wx.setStorageSync('achievements', earnedData);
    }
    return newAchievements;
  },

  onShareAppMessage() {
    return {
      title: `我已解锁 ${this.data.unlockedCount} 个成就！- 奔云笔`,
      path: '/pages/achievement/achievement'
    };
  }
});

// 导出检查函数
module.exports = { ACHIEVEMENTS, checkAchievements: function(stats) {
  const earnedData = wx.getStorageSync('achievements') || {};
  const newAchievements = [];
  ACHIEVEMENTS.forEach(a => {
    if (earnedData[a.id]) return;
    let current = 0;
    switch (a.group) {
      case 'writing':
        if (a.id === 'late_writer') current = stats.lateCount || 0;
        else if (a.id === 'early_writer') current = stats.earlyCount || 0;
        else if (a.id.startsWith('words_')) current = stats.totalWords || 0;
        else current = stats.noteCount || 0;
        break;
      case 'checkin':
        if (a.id.startsWith('checkin_') && a.target <= 21) current = stats.checkinStreak || 0;
        else current = stats.totalCheckins || 0;
        break;
      case 'pomodoro':
        if (a.id.startsWith('focus_')) current = stats.totalFocusMin || 0;
        else current = stats.pomoCount || 0;
        break;
      case 'todo':
        current = stats.todoCount || 0;
        break;
      case 'goal':
        current = stats.goalCount || 0;
        break;
    }
    if (current >= a.target) {
      const today = new Date();
      earnedData[a.id] = `${today.getFullYear()}/${(today.getMonth()+1).toString().padStart(2,'0')}/${today.getDate().toString().padStart(2,'0')}`;
      newAchievements.push(a);
    }
  });
  if (newAchievements.length) {
    wx.setStorageSync('achievements', earnedData);
  }
  return newAchievements;
}};
