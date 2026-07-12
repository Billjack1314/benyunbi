// 笔记编辑页（使用原生 editor 组件）
const app = getApp();
const { getSnippets } = require('../../utils/snippets');
const { generateShareCard, saveToAlbum } = require('../../utils/shareCard');
const dateUtil = require('../../utils/dateUtil');

// 笔记分类配置
const NOTE_CATEGORIES = [
  { key: 'daily', label: '📔 日记', color: '#4A90D9' },
  { key: 'work', label: '💼 工作', color: '#27AE60' },
  { key: 'study', label: '📚 学习', color: '#F39C12' },
  { key: 'idea', label: '💡 灵感', color: '#E74C3C' },
  { key: 'other', label: '🌿 生活', color: '#95A5A6' }
];

// 文字颜色选项
const COLOR_OPTIONS = [
  '#333333', '#E74C3C', '#E67E22', '#F1C40F', '#2ECC71',
  '#1ABC9C', '#3498DB', '#9B59B6', '#34495E', '#7F8C8D'
];

// 常用标签
const COMMON_TAGS = ['重要', '待办', '灵感', '复盘', '学习', '工作', '生活', '会议'];

// 常用表情（微信原生键盘表情的替代方案）
const COMMON_EMOJIS = [
  '😀','😃','😄','😁','😆','😅','🤣','😂','🙂','😊',
  '😇','🥰','😍','🤩','😘','😗','☺','😚','😙','🥲',
  '😋','😛','😜','🤪','😝','🤑','🤗','🤭','🫢','🫣',
  '🤫','🤔','🫡','🤐','🤨','😐','😑','😶','😏','😒',
  '🙄','😬','😮‍💨','🤥','😌','😔','😪','🤤','😴','😷',
  '🤒','🤕','🤢','🤮','🥵','🥶','🥴','😵','🤯','🤠',
  '🥳','🥸','😎','🤓','🧐','😕','🫤','😟','🙁','😮',
  '😯','😲','😳','🥺','🥹','😦','😧','😨','😰','😥',
  '😢','😭','😱','😖','😣','😞','😓','😩','😫','🥱',
  '😤','😡','😠','🤬','😈','👿','💀','💩','🤡','👻',
  '👽','👾','🤖','❤️','🧡','💛','💚','💙','💜','🖤',
  '🤍','🤎','💔','❤️‍🔥','❤️‍🩹','❤️‍🩹','💋','💯','💢','💥',
  '👍','👎','👊','✊','🤛','🤜','👏','🙌','👐','🤲',
  '🤝','✌️','🤞','🤟','🤘','👌','🤏','👈','👉','👆',
  '👇','☝️','🖕','👋','🤚','💅','🖐','✋','🤙','👀',
  '👁️','👅','👄','🗣️','👶','👦','👧','🧒','👱','👨',
  '👩','🧑','👴','👵','👲','👳','🧔','👮','👷','🤴',
  '👸','💂','🕵️','👼','🎅','🤶','🦸','🦹','🧙','🧚',
  '🌞','🌝','🌚','🌈','⭐','🌟','🔥','💧','❄️','🌸',
  '🌺','🌻','🌹','🍀','🌿','🍁','🍂','🌵','🌴','🎉'
];

// 背景色/高亮颜色选项（文字高亮用）
const BG_COLOR_OPTIONS = [
  'transparent', '#FFFF00', '#FFEB3B', '#FFF59D',
  '#A5D6A7', '#81C784', '#90CAF9', '#64B5F6',
  '#CE93D8', '#BA68C8', '#FFAB91', '#BCAAA4'
];

// 字号选项（微信 editor 支持的 px 单位）
const FONT_SIZE_OPTIONS = [12, 14, 16, 18, 20, 22, 24, 28, 32, 36];

// 行高选项（数字值，1.0~3.0）
const LINE_HEIGHT_OPTIONS = ['1.0', '1.2', '1.4', '1.6', '1.8', '2.0', '2.5', '3.0'];

Page({
  _privacyOk: false,            // 隐私授权缓存（保存图片）
  _privacyOkClipboard: false,   // 隐私授权缓存（剪贴板）
  data: {
    screenHeight: 0,  // 固定屏幕高度（px），键盘弹起时不变
    noteId: '',
    title: '',
    content: '',       // editor 的 HTML 内容
    category: 'study',
    starred: false,
    isPinned: false,
    categories: NOTE_CATEGORIES,
    // Editor 状态
    formats: {},
    editorCtx: null,
    charCount: 0,
    keyboardHeight: 0,       // 键盘高度（px），用于调整底部工具栏位置
    currentColor: '#333333',
    showColorPicker: false,
    editorPlaceholder: '开始记录...点击上方工具栏设置格式',
    // 背景色/高亮（文字高亮功能）
    currentBgColor: '',
    showBgColorPicker: false,
    bgColorOptions: BG_COLOR_OPTIONS,
    // 表情选择面板
    showEmojiPicker: false,
    commonEmojis: COMMON_EMOJIS,
    // 字号选择
    showFontSizePicker: false,
    fontSizeOptions: FONT_SIZE_OPTIONS,
    // 行高调整
    showLineHeightPicker: false,
    lineHeightOptions: LINE_HEIGHT_OPTIONS,
    // 分类管理
    customCategories: [],
    showCustomCat: false,
    newCatName: '',
    // 标签系统
    tags: [],
    tagInput: '',
    showTagInput: false,
    // 批注
    annotations: [],
    showAnnotations: false,
    // 公开分享
    shareUrl: '',
    commonTags: COMMON_TAGS,
    // 文件附件
    attachments: [],
    uploading: false,
    // 笔记关联（增强版）
    linkedNoteId: '',
    linkedNoteTitle: '',
    showLinkPicker: false,
    linkSearchKeyword: '',
    linkCandidates: [],
    backlinks: [],  // 反向链接：哪些笔记关联了当前笔记
    isEdit: false,
    createdAtText: '',
    updatedAtText: '',
    theme: 'light',
    // 快捷短语
    showSnippetPanel: false,
    snippets: [],
    // 写作灵感
    showPromptPanel: false,
    promptCategories: [],
    promptCat: 'all',
    currentPrompt: {},
    filteredPrompts: [],
    _allPrompts: [],
    // ===== 手写笔记 =====
    showHandwriting: false,
    hwMode: 'pen',          // pen | eraser
    hwPenType: 'normal',    // normal | fountain(钢笔) | highlighter(荧光笔)
    hwColor: '#333333',
    hwSize: 4,
    hwEraserSize: 24,       // 橡皮独立大小（默认大一点）
    hwColors: ['#333333', '#E74C3C', '#E67E22', '#F39C12', '#27AE60', '#3498DB', '#9B59B6', '#1ABC9C'],
    hwSizes: [2, 4, 6, 10, 16],
    hwEraserSizes: [12, 24, 36, 56, 80],   // 橡皮专用大小选项（加大）
    hwPenTypes: [
      { id: 'normal', name: '普通' },
      { id: 'fountain', name: '钢笔' },
      { id: 'highlighter', name: '荧光笔' }
    ],
    hwThumbHeight: 30,
    hwThumbTop: 0,
  _hwSaveTimer: null,     // 节流定时器
  _hwClosing: false,      // 手写面板关闭中——拒绝 touch 事件
  // === 分层 Canvas 架构 ===
  _hwOffCanvas: null,     // 离屏 Canvas（数据层，wx.createOffscreenCanvas）
  _hwOffCtx: null,        // 离屏 Canvas 2D 上下文
  _hwCanUseDestOut: true, // destination-out 是否可用（自动检测，不行则降级白色填充）
  _hwLastFrameTs: 0,      // 上次 touchMove 帧时间戳（节流用）
  _hwActivePts: null,     // 当前笔迹/擦除路径点数组 [{x,y},...]
  _hwCanvasRect: null,    // Canvas 的 boundingClientRect（用于坐标换算）
  _videoSrc: '',          // 视频临时路径（用于全屏预览）
  _showVideoPlayer: false, // 是否显示视频播放器
    // ===== 更多面板 =====
    showMorePanel: false,
    // ===== 笔记模板 =====
    noteTemplates: [
      { name: '日记', content: '<p><b>📅 日期：</b>__DATE__</p><p><b>☀️ 天气：</b></p><p><b>💭 今日心情：</b></p><p><b>📝 今日记录：</b></p><p><br></p><p><b>🎯 明日计划：</b></p><p><br></p><p><b>✨ 今日感恩：</b></p>' },
      { name: '会议记录', content: '<p><b>📋 会议主题：</b></p><p><b>🕐 时间：</b>__DATETIME__</p><p><b>👥 参会人员：</b></p><p><br></p><p><b>📌 议题一：</b></p><p><b>讨论内容：</b></p><p><b>结论/行动项：</b></p><p><br></p><p><b>📌 议题二：</b></p><p><br></p><p><b>📝 总结：</b></p>' },
      { name: '学习笔记', content: '<p><b>📚 学习主题：</b></p><p><b>📖 来源：</b></p><p><br></p><p><b>🔑 核心要点：</b></p><p>1. </p><p>2. </p><p>3. </p><p><br></p><p><b>💡 个人理解：</b></p><p><br></p><p><b>❓ 疑问与待查：</b></p>' },
      { name: '工作周报', content: '<p><b>📊 本周工作总结</b></p><p><b>周期：</b>__WEEK_RANGE__</p><p><br></p><p><b>✅ 已完成：</b></p><p>1. </p><p>2. </p><p>3. </p><p><br></p><p><b>🔄 进行中：</b></p><p>- </p><p><br></p><p><b>⏳ 下周计划：</b></p><p>1. </p><p>2. </p><p><br></p><p><b>🚧 问题与风险：</b></p>' },
      { name: '每日复盘', content: '<p><b>📆 复盘日期：</b>__DATE__</p><p><br></p><p><b>✅ 今日完成</b></p><p>1. </p><p>2. </p><p>3. </p><p><br></p><p><b>❌ 未完成 / 遗憾</b></p><p>- </p><p><br></p><p><b>🎯 改进措施</b></p><p>- </p><p><br></p><p><b>💡 收获与反思</b></p>' },
      { name: '读书笔记', content: '<p><b>📕 书名：</b></p><p><b>✍ 作者：</b></p><p><b>⭐ 评分：</b>/5</p><p><br></p><p><b>📌 核心观点</b></p><p>1. </p><p>2. </p><p><br></p><p><b>💬 精彩摘录</b></p><p>&quot; &quot;</p><p><br></p><p><b>💡 我的思考</b></p><p><br></p><p><b>📝 行动计划</b></p>' },
      { name: '旅行记录', content: '<p><b>🗺 目的地：</b></p><p><b>🗓 出行日期：</b></p><p><b>🧳 同行者：</b></p><p><br></p><p><b>📍 Day 1</b></p><p>· </p><p><br></p><p><b>🍜 美食推荐</b></p><p>· </p><p><br></p><p><b>💰 花费明细</b></p><p>交通： | 住宿： | 餐饮： | 其他：</p><p><br></p><p><b>📸 亮点瞬间</b></p>' },
      { name: '项目计划', content: '<p><b>📋 项目名称：</b></p><p><b>🎯 目标：</b></p><p><b>📅 截止日期：</b></p><p><br></p><p><b>📌 任务拆解</b></p><p>[ ] 第一阶段 - </p><p>[ ] 第二阶段 - </p><p>[ ] 第三阶段 - </p><p><br></p><p><b>👥 团队分工</b></p><p>· </p><p><br></p><p><b>⚠️ 风险预案</b></p><p>- </p><p><br></p><p><b>📊 进度追踪</b></p>' },
      { name: '健身计划', content: '<p><b>🏋️‍♂️ 训练日期：</b>__DATE__</p><p><b>🎯 今日目标：</b></p><p><br></p><p><b>🔥 热身（10min）</b></p><p>· </p><p><br></p><p><b>💪 正式训练</b></p><p>动作1 × __ 组 × __ 次</p><p>动作2 × __ 组 × __ 次</p><p>动作3 × __ 组 × __ 次</p><p><br></p><p><b>🧘 拉伸放松</b></p><p>· </p><p><br></p><p><b>📊 自我感受（1-10）：</b></p>' },
      { name: '购物清单', content: '<p><b>🛒 购物清单</b></p><p><b>📅 日期：</b>__DATE__</p><p><br></p><p><b>🥬 生鲜果蔬</b></p><p>[ ] </p><p>[ ] </p><p><br></p><p><b>🍞 日用食品</b></p><p>[ ] </p><p>[ ] </p><p><br></p><p><b>🧴 日用品</b></p><p>[ ] </p><p>[ ] </p><p><br></p><p><b>💡 其他需要</b></p><p>[ ] </p><p><br></p><p><b>💰 预算估算：￥</b></p>' },
      { name: '健康日记', content: '<p><b>❤️ 健康日记 · __DATE__</b></p><p><br></p><p><b>😴 昨晚睡眠</b></p><p>时长： | 质量（1-5）：</p><p><br></p><p><b>💧 饮水</b></p><p>已喝：杯 / 目标：8 杯</p><p><br></p><p><b>🍽 饮食记录</b></p><p>早餐： | 午餐： | 晚餐：</p><p><br></p><p><b>🏃 运动情况</b></p><p>类型： | 时长： | 消耗：</p><p><br></p><p><b>😊 身体感受</b></p><p>精力：/10 | 心情： </p><p><br></p><p><b>💊 备注</b></p>' },
      { name: '年度目标', content: '<p><b>🎯 ____ 年度目标</b></p><p><br></p><p><b>🏆 核心目标 TOP 3</b></p><p>1. </p><p>2. </p><p>3. </p><p><br></p><p><b>📚 学习成长</b></p><p>[ ] 读 __ 本书</p><p>[ ] 学会 </p><p><br></p><p><b>💰 财务规划</b></p><p>[ ] 存款目标：￥</p><p>[ ] </p><p><br></p><p><b>❤️ 生活健康</b></p><p>[ ] </p><p>[ ] </p><p><br></p><p><b>📝 季度回顾</b></p><p>Q1: | Q2: | Q3: | Q4: </p>' },
    ],
    // 阅读时长（根据字数估算）
    readTime: 0,
    // ===== 查找替换 =====
    showSearchPanel: false,
    searchKeyword: '',
    replaceKeyword: '',
    searchMatchCount: 0,
    // ===== 写作计时器 =====
    showTimerPanel: false,
    timerRunning: false,
    timerTotal: 25 * 60,       // 总秒数（默认25分钟）
    timerRemaining: 25 * 60,   // 剩余秒数
    timerDisplay: '25:00',
    timerPresets: [15, 25, 30, 45, 60],
    timerPresetIdx: 1,         // 默认选25分钟
    _timerInterval: null,
    // ===== 字数目标 =====
    showWordGoalPanel: false,
    wordGoal: 500,
    // ===== 专注模式 =====
    focusMode: false,
    // ===== 导出 =====
    exportingImage: false,
    // ===== 护眼模式 =====
    eyeCareMode: false,
    // ===== 平台兼容（Android/鸿蒙） =====
    isAndroid: false,
    isOhos: false,
    scrollEnhanced: true,
    // ===== 写作统计 =====
    todayWordCount: 0,
    writingStreak: 0,
    // ===== 字数统计增强 =====
    paragraphCount: 0,
    lineCount: 0,
    noSpaceCharCount: 0,
    // ===== 剪贴板监听 =====
    clipboardHinted: false,
    // ===== Markdown 预览 =====
    showMdPreview: false,
    mdPreviewHtml: '',
    // ===== 保存状态指示 =====
    saveStatus: '',     // '' | 'saved'
    _saveStatusTimer: null,
    // ===== 写作灵感 =====
    showPromptPanel: false,
    currentPrompt: '',
    writingPrompts: [
      '🌅 今天最让你开心的三件小事是什么？',
      '💼 描述你理想中的一天，从早到晚是什么样子？',
      '📝 如果你能回到过去，最想对十年前的自己说什么？',
      '🔮 想象五年后的自己，ta会对现在的你说些什么？',
      '✈️ 如果明天你可以去世界上任何地方，你会去哪里？为什么？',
      '📚 推荐一本改变你思维方式的书，它改变了你什么？',
      '🎯 你最近学到了哪个最有用的新技能或新知识？',
      '🌿 给自己写一封信，不谈工作，只谈生活与内心。',
      '💡 如果时间可以暂停一小时，你会用来做什么？',
      '🎨 用三个词形容你现在的心情，然后展开写写为什么。',
      '👋 给未来的自己设定三个挑战，并写下行动计划。',
      '🧘 描述一个让你感到平静和放松的地方或时刻。',
      '🍳 如果你只能吃一样食物度过一生，会是什么？为什么？',
      '🧩 你最近遇到的一个难题是什么？试着写下解决思路。',
      '🌟 生活中最让你感恩的人是谁？写一写你们的故事。'
    ],
    // ===== 导出纯文本 =====
    exportingText: false,
    // ===== 语音记录 =====
    voiceFileID: '',  // 关联的语音文件 cloud:// ID
  },

  onLoad(options) {
    if (!wx.getStorageSync('openid')) {
      wx.showToast({ title: '请先在「我的」页面登录', icon: 'none' });
      setTimeout(() => wx.switchTab({ url: '/pages/mine/mine' }), 1500);
      return;
    }
    // 获取固定屏幕高度（不随键盘变化），解决键盘弹起时页面跳动问题
    const winInfo = wx.getWindowInfo();
    this.setData({ screenHeight: winInfo.windowHeight });
    // 平台检测（Android/鸿蒙兼容处理）
    const sysInfo = wx.getDeviceInfo ? wx.getDeviceInfo() : {};
    const platform = sysInfo.platform || 'unknown';
    const isAndroid = platform === 'android';
    const isOhos = platform === 'ohos';
    // 恢复用户偏好设置
    const eyeCareMode = wx.getStorageSync('eyeCareMode') || false;
    this.setData({
      theme: app.globalData.theme || 'light',
      colorOptions: COLOR_OPTIONS,
      eyeCareMode,
      isAndroid,
      isOhos,
      scrollEnhanced: !isOhos // 鸿蒙不支持 enhanced scroll-view
    });
    this.loadCustomCategories();
    this.loadWritingStats();
    this.initPage(options);
    // 剪贴板检测已关闭（不再自动提示读取剪贴板内容）
    // setTimeout(() => this.checkClipboard(), 3000);
  },

  initPage(options) {
    if (options.id) {
      const title = decodeURIComponent(options.title || '');
      const content = decodeURIComponent(options.content || '');
      this.setData({
        noteId: options.id,
        title: title,
        isEdit: true
      });
      this.loadNoteDetail(options.id);
      // 编辑模式：等 editor ready 后再设置内容
      this._pendingContent = content || '';
    }
    if (options.template) {
      const templateContent = decodeURIComponent(options.content || '');
      this._pendingContent = templateContent;
    }
  },

  // ===== Editor 生命周期 =====
  onEditorReady() {
    const that = this;
    this.createSelectorQuery()
      .select('#noteEditor')
      .context(function (res) {
        that.editorCtx = res.context;
        that.setData({ editorCtx: res.context });
        // 恢复内容
        if (that._pendingContent !== undefined && that._pendingContent !== '') {
          res.context.setContents({ html: that._pendingContent });
          that.setData({ content: that._pendingContent });
          that.updateCharCount(that._pendingContent);
          that._pendingContent = undefined;
        }
      })
      .exec();
  },

  onEditorStatusChange(e) {
    this.setData({ formats: e.detail });
  },

  onEditorFocus(e) {
    // 隐藏所有弹出的选择面板
    this.setData({
      showColorPicker: false,
      showBgColorPicker: false,
      showEmojiPicker: false,
      showFontSizePicker: false,
      showLineHeightPicker: false,
      showMorePanel: false,
      showSnippetPanel: false,
      showPromptPanel: false,
      showSearchPanel: false,
      showTimerPanel: false,
      showWordGoalPanel: false,
      showWritingStats: false,
      showMdPreview: false
    });
  },

  onEditorBlur(e) {},

  // 键盘高度变化：动态调整底部工具栏位置
  // Android/鸿蒙兼容：键盘高度回调可能不准确，做防抖和下限保护
  onKeyboardHeightChange(e) {
    const height = e.detail.height || 0;
    // Android 键盘收起时可能有负值或极小值，用 0 截断
    const safeHeight = height < 20 ? 0 : height;
    this.setData({ keyboardHeight: safeHeight });
  },

  onEditorInput(e) {
    const html = e.detail.html;
    const text = e.detail.text || '';
    const charCount = text.length;
    // 按中文阅读速度约 400 字/分钟估算
    const readTime = Math.max(1, Math.ceil(charCount / 400));
    // 增强统计：段落数、行数、不含空格字数
    const noSpaceCharCount = text.replace(/\s/g, '').length;
    const lines = text.split('\n').filter(l => l.trim().length > 0);
    const lineCount = lines.length;
    const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim().length > 0);
    const paragraphCount = Math.max(paragraphs.length, lineCount > 0 ? 1 : 0);
    this.setData({
      content: html,
      charCount,
      readTime,
      paragraphCount,
      lineCount,
      noSpaceCharCount
    });
  },

  updateCharCount(html) {
    let text = html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    const charCount = text.length;
    const noSpaceCharCount = text.replace(/\s/g, '').length;
    const lines = text.split('\n').filter(l => l.trim().length > 0);
    const lineCount = lines.length;
    const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim().length > 0);
    const paragraphCount = Math.max(paragraphs.length, lineCount > 0 ? 1 : 0);
    const readTime = Math.max(1, Math.ceil(charCount / 400));
    this.setData({ charCount, readTime, paragraphCount, lineCount, noSpaceCharCount });
  },

  // ===== 工具栏操作 =====
  onEditorAction(e) {
    const { action, value } = e.currentTarget.dataset;
    if (!this.editorCtx) return;

    switch (action) {
      case 'undo':
        this.editorCtx.undo();
        break;
      case 'redo':
        this.editorCtx.redo();
        break;
      case 'divider': {
        // 插入分割线（微信原生 insertDivider API）
        this.editorCtx.insertDivider();
        break;
      }
      case 'clear': {
        // 清除格式：微信 removeFormat 仅选区有效且部分版本不稳定
        // 改用 format 逐项重置为默认值，确保有/无选区均生效
        const ctx = this.editorCtx;
        ctx.format('bold', false);
        ctx.format('italic', false);
        ctx.format('underline', false);
        ctx.format('strike', false);
        ctx.format('color', '#333333');
        ctx.format('backgroundColor', '');
        ctx.format('fontSize', '16px');
        ctx.format('lineHeight', 1.6);
        ctx.format('header', false);
        wx.showToast({ title: '格式已清除', icon: 'none', duration: 800 });
        break;
      }
      default: {
        // format 方法：bold, italic, underline, strike, header, align, list, indent, direction
        this.editorCtx.format(action, value);
        // 对无选区场景，插入带格式的零宽空格锚点，确保后续打字继承格式
        // format() 设置后，后续输入自动继承格式，无需额外锚点
        // header/align/list/indent/direction 是段落级格式
        break;
      }
    }
  },

  // ===== 颜色选择器（点击切换面板显示/隐藏） =====
  toggleColorPanel() {
    this.setData({ showColorPicker: !this.data.showColorPicker });
  },

  pickColor(e) {
    const color = e.currentTarget.dataset.color;
    if (!this.editorCtx) return;
    // format() 设置颜色后，后续输入自动继承颜色
    this.editorCtx.format('color', color);
    this.setData({ currentColor: color, showColorPicker: false });
  },

  // ===== 背景色/文字高亮（点击切换面板） =====
  toggleBgColorPanel() {
    this.setData({ showBgColorPicker: !this.data.showBgColorPicker });
  },
  pickBgColor(e) {
    const color = e.currentTarget.dataset.color;
    if (!this.editorCtx) return;
    // transparent 表示清除背景色
    const val = color === 'transparent' ? '' : color;
    // format() 设置背景色后，后续输入自动继承
    this.editorCtx.format('backgroundColor', val);
    this.setData({ currentBgColor: val, showBgColorPicker: false });
  },

  // ===== 表情插入（点击切换面板） =====
  toggleEmojiPanel() {
    this.setData({ showEmojiPicker: !this.data.showEmojiPicker });
  },
  insertEmoji(e) {
    const emoji = e.currentTarget.dataset.emoji;
    if (!this.editorCtx || !emoji) return;
    // 使用 insertText 将表情插入到光标位置（微信原生 API，需传对象格式）
    this.editorCtx.insertText({ text: emoji });
    this.setData({ showEmojiPicker: false });
  },

  // ===== 字号选择（点击切换面板） =====
  toggleFontSizePanel() {
    this.setData({ showFontSizePicker: !this.data.showFontSizePicker });
  },
  pickFontSize(e) {
    const size = parseInt(e.currentTarget.dataset.size);
    if (!this.editorCtx) return;
    // format() 设置字号后，后续输入自动继承
    this.editorCtx.format('fontSize', size + 'px');
    this.setData({ showFontSizePicker: false });
  },

  // ===== 行高调整（段落级格式，无需插入锚点） =====
  toggleLineHeightPanel() {
    this.setData({ showLineHeightPicker: !this.data.showLineHeightPicker });
  },
  pickLineHeight(e) {
    const lh = e.currentTarget.dataset.lh;
    if (!this.editorCtx) return;
    this.editorCtx.format('lineHeight', parseFloat(lh));
    this.setData({ showLineHeightPicker: false });
  },

  // ===== 更多面板 =====
  toggleMorePanel() {
    this.setData({ showMorePanel: !this.data.showMorePanel });
  },

  // ===== 笔记模板插入 =====
  insertTemplate(e) {
    const tpl = e.currentTarget.dataset.tpl;
    if (!tpl || !this.editorCtx) return;
    // 替换时间占位符
    let content = tpl.content;
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
    const datetimeStr = dateStr + ' ' + String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0');
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay() + 1);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    content = content.replace(/__DATE__/g, dateStr)
                     .replace(/__DATETIME__/g, datetimeStr)
                     .replace(/__WEEK_RANGE__/g, 
                       `${weekStart.getMonth()+1}.${weekStart.getDate()}~${weekEnd.getMonth()+1}.${weekEnd.getDate()}`);
    
    // 小程序 EditorContext 无 insertContents，用 getContents+setContents 追加
    var that = this;
    this.editorCtx.getContents({
      success: function(res) {
        var oldHtml = res.html || '';
        that.editorCtx.setContents({ html: oldHtml + content });
      }
    });
    this.setData({ showMorePanel: false });
    wx.showToast({ title: '已插入「' + tpl.name + '」模板', icon: 'success' });
  },

  // ===== 插入当前时间 =====
  insertCurrentTime() {
    if (!this.editorCtx) return;
    const now = new Date();
    const timeStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
    this.editorCtx.insertText({ text: `\n🕐 ${timeStr}\n` });
    wx.showToast({ title: '已插入时间', icon: 'none', duration: 1000 });
  },

  // ===== 面板内切换（不关闭更多面板） =====
  toggleColorPanelInMore() { this.setData({ showColorPicker: !this.data.showColorPicker, showBgColorPicker: false, showFontSizePicker: false, showLineHeightPicker: false }); },
  toggleBgColorPanelInMore() { this.setData({ showBgColorPicker: !this.data.showBgColorPicker, showColorPicker: false, showFontSizePicker: false, showLineHeightPicker: false }); },
  toggleFontSizePanelInMore() { this.setData({ showFontSizePicker: !this.data.showFontSizePicker, showColorPicker: false, showBgColorPicker: false, showLineHeightPicker: false }); },
  toggleLineHeightPanelInMore() { this.setData({ showLineHeightPicker: !this.data.showLineHeightPicker, showColorPicker: false, showBgColorPicker: false, showFontSizePicker: false }); },
  toggleEmojiPanelInMore() { this.setData({ showEmojiPicker: !this.data.showEmojiPicker }); },

  // Editor 内插入图片（先用 showActionSheet 让用户选来源，避免系统双层弹窗）
  insertEditorImage() {
    const maxCount = 9;
    wx.showActionSheet({
      itemList: ['📷 拍照', '🖼️ 从相册选择', '🎬 选择视频'],
      success: (res) => {
        if (res.tapIndex === 0 || res.tapIndex === 1) {
          // ===== 图片模式 =====
          const source = res.tapIndex === 0 ? 'camera' : 'album';
          const doPick = wx.chooseMedia ? () => {
            wx.chooseMedia({
              count: maxCount,
              mediaType: ['image'],
              sourceType: [source],
              success: (r) => this.uploadEditorImages(r.tempFiles),
              fail: (err) => this._handleMediaFail(err, '相册')
            });
          } : null;

          if (doPick) { doPick(); } else {
            wx.chooseImage({
              count: maxCount,
              sizeType: ['compressed'],
              sourceType: [source],
              success: (imgRes) => {
                const tempFiles = imgRes.tempFilePaths.map(p => ({ tempFilePath: p, size: 0 }));
                this.uploadEditorImages(tempFiles);
              },
              fail: (err) => this._handleMediaFail(err, '相册')
            });
          }
        } else if (res.tapIndex === 2) {
          // ===== 视频模式：50MB / 60秒 限制 =====
          wx.chooseMedia({
            count: 1,
            mediaType: ['video'],
            maxDuration: 60,
            sourceType: ['album', 'camera'],
            sizeType: ['compressed'],
            camera: 'back',
            compressed: true,
            success: async (r) => {
              const file = r.tempFiles[0];
              // 容量限制 50MB
              const MAX_SIZE = 50 * 1024 * 1024;
              if (file.size > MAX_SIZE) {
                return wx.showModal({
                  title: '视频过大',
                  content: '当前视频 ' + (file.size / 1024 / 1024).toFixed(1) + 'MB，超过 50MB 限制，请压缩后重试',
                  showCancel: false
                });
              }
              await this._uploadAndInsertVideo(file);
            },
            fail: (err) => this._handleMediaFail(err, '相册')
          });
        }
      }
    });
  },

  // 上传视频并插入到笔记中（以附件+预览方式）
  async _uploadAndInsertVideo(file) {
    wx.showLoading({ title: '上传视频中...' + Math.round(file.size / 1024 / 1024) + 'MB' });
    try {
      const cloudPath = 'videos/' + Date.now() + '_' + Math.random().toString(36).slice(2) + '.mp4';
      const uploadRes = await new Promise((resolve, reject) => {
        wx.cloud.uploadFile({
          cloudPath,
          filePath: file.tempFilePath,
          success: resolve,
          fail: reject
        });
      });

      // 获取视频缩略图
      let thumbPath = '';
      try {
        const thumbRes = await new Promise((resolve, reject) => {
          wx.createVideoContext && resolve(null); // 占位，后续可扩展
          // 用临时文件路径作为 fallback
          resolve({ tempThumbPath: '' });
        });
      } catch(e) { /* 无缩略图也继续 */ }

      wx.hideLoading();

      // 插入到编辑器：用带 data 属性的占位图片标记视频位置
      // 预览时识别 video 类型后渲染为 <video> 组件
      if (this.editorCtx) {
        this.editorCtx.insertImage({
          src: uploadRes.fileID,
          width: '100%',
          height: '',
          data: { type: 'video', fileID: uploadRes.fileID, duration: file.duration || 0, size: file.size }
        });
      }

      // 同时添加到附件列表方便管理
      const attachments = [...this.data.attachments];
      const sizeMB = (file.size / 1024 / 1024).toFixed(1);
      attachments.push({
        name: '视频_' + Date.now() + '.mp4',
        path: uploadRes.fileID,
        size: file.size,
        sizeStr: sizeMB + 'MB',
        type: 'video',
        duration: file.duration || 0
      });
      this.setData({ attachments });

      wx.showToast({ title: '视频已插入', icon: 'success', duration: 1500 });
    } catch(err) {
      wx.hideLoading();
      console.error('视频上传失败:', err);
      wx.showToast({ title: '上传失败: ' + (err.errMsg || '未知错误'), icon: 'none', duration: 2000 });
    }
  },

  // 统一处理选择媒体失败（权限拒绝 / 取消 / 其他错误）
  _handleMediaFail(err, type) {
    const msg = (err && err.errMsg) || '';
    // 用户主动取消 → 静默
    if (/cancel|用户取消/i.test(msg)) return;
    // 权限被拒 → 引导
    if (/deny|reject|auth|permission|权限|allow/i.test(msg)) {
      wx.showModal({
        title: '需要' + (type === 'camera' ? '相机' : '相册') + '权限',
        content: '请在设置中允许访问您的' + (type === 'camera' ? '相机' : '相册'),
        confirmText: '去设置',
        success: (m) => { if (m.confirm) wx.openSetting(); }
      });
      return;
    }
    // 其他未知错误
    console.warn('[edit] 选择媒体失败:', msg);
    wx.showToast({ title: '操作失败，请重试', icon: 'none' });
  },

  uploadEditorImages(files) {
    this.setData({ uploading: true });
    files.forEach(file => {
      const cloudPath = 'notes/' + Date.now() + '_' + Math.random().toString(36).slice(2) + '.jpg';
      wx.cloud.uploadFile({
        cloudPath: cloudPath,
        filePath: file.tempFilePath,
        success: res => {
          if (this.editorCtx) {
            this.editorCtx.insertImage({
              src: res.fileID,
              width: '100%',
              data: { fileID: res.fileID }
            });
          }
        },
        fail: err => console.error('上传图片失败', err),
        complete: () => {
          this.setData({ uploading: false });
        }
      });
    });
  },

  // ===== 分类 =====
  selectCategory(e) {
    this.setData({ category: e.currentTarget.dataset.category });
  },

  loadCustomCategories() {
    const custom = wx.getStorageSync('customNoteCategories') || [];
    this.setData({ customCategories: custom });
  },

  toggleCustomCat() {
    this.setData({ showCustomCat: !this.data.showCustomCat, newCatName: '' });
  },

  onNewCatInput(e) { this.setData({ newCatName: e.detail.value }); },

  addCustomCategory() {
    const name = this.data.newCatName.trim();
    if (!name) return wx.showToast({ title: '请输入分类名', icon: 'none' });
    const custom = this.data.customCategories;
    const key = 'custom_' + Date.now();
    custom.push({ key, label: name, color: '#8E44AD' });
    wx.setStorageSync('customNoteCategories', custom);
    this.setData({ customCategories: custom, newCatName: '', showCustomCat: false });
    wx.showToast({ title: '已添加', icon: 'success' });
  },

  removeCustomCategory(e) {
    const key = e.currentTarget.dataset.key;
    const custom = this.data.customCategories.filter(c => c.key !== key);
    wx.setStorageSync('customNoteCategories', custom);
    this.setData({ customCategories: custom });
  },

  selectCustomCategory(e) {
    this.setData({ category: e.currentTarget.dataset.category });
  },

  // ===== 标题/内容 =====
  onTitleInput(e) { this.setData({ title: e.detail.value }); },

  // 加载笔记详情
  loadNoteDetail(id) {
    const db = wx.cloud.database();
    db.collection('notes').doc(id).get()
      .then(res => {
        const note = res.data;
        this.setData({
          category: note.category || 'study',
          starred: note.starred || false,
          isPinned: note.isPinned || false,
          tags: note.tags || [],
          attachments: note.attachments || [],
          linkedNoteId: note.linkedNoteId || '',
          linkedNoteTitle: note.linkedNoteTitle || '',
          annotations: note.annotations || [],
          createdAtText: this.formatTime(note.createdAt),
          updatedAtText: note.updatedAt ? this.formatTime(note.updatedAt) : ''
        });
        // 加载反向链接（哪些笔记关联了当前笔记）
        this.loadBacklinks();
        // 设置 editor 内容（如果已 ready）
        if (note.content && this.editorCtx) {
          this.editorCtx.setContents({ html: note.content });
          this.setData({ content: note.content });
          this.updateCharCount(note.content);
        } else if (note.content) {
          this._pendingContent = note.content;
        }
      })
      .catch(err => console.error('加载详情失败', err));
  },

  // ===== 标签系统 =====
  toggleTagInput() { this.setData({ showTagInput: !this.data.showTagInput, tagInput: '' }); },
  onTagInput(e) { this.setData({ tagInput: e.detail.value }); },

  addTag(e) {
    const tag = (e.currentTarget.dataset.tag || this.data.tagInput.trim());
    if (!tag) return;
    const tags = this.data.tags;
    if (tags.includes(tag)) return wx.showToast({ title: '标签已存在', icon: 'none' });
    if (tags.length >= 10) return wx.showToast({ title: '最多10个标签', icon: 'none' });
    tags.push(tag);
    this.setData({ tags, tagInput: '', showTagInput: false });
  },

  removeTag(e) {
    this.setData({ tags: this.data.tags.filter(t => t !== e.currentTarget.dataset.tag) });
  },

  // ===== 文件附件（仅支持图片） =====
  chooseFile() {
    const remain = 9 - this.data.attachments.length;
    if (remain <= 0) return wx.showToast({ title: '最多9个附件', icon: 'none' });

    wx.showActionSheet({
      itemList: ['📷 从相册选择', '📸 拍照'],
      success: (res) => {
        const source = res.tapIndex === 0 ? 'album' : 'camera';
        wx.chooseMedia({
          count: remain,
          mediaType: ['image'],
          sourceType: [source],
          success: (r) => {
            const files = r.tempFiles.map(f => ({
              name: f.tempFilePath.split('/').pop() || ('图片_' + Date.now() + '.jpg'),
              path: f.tempFilePath,
              size: f.size
            }));
            this.uploadFiles(files);
          },
          fail: (err) => this._handleMediaFail(err, source === 'camera' ? '相机' : '相册')
        });
      }
    });
  },

  uploadFiles(files) {
    this.setData({ uploading: true });
    Promise.all(files.map(file => new Promise((resolve, reject) => {
      const ext = file.name.split('.').pop() || 'file';
      const cloudPath = 'attachments/' + Date.now() + '_' + Math.random().toString(36).slice(2) + '.' + ext;
      wx.cloud.uploadFile({
        cloudPath, filePath: file.path,
        success: res => resolve({ fileID: res.fileID, name: file.name, size: file.size }),
        fail: reject
      });
    })))
      .then(fileInfos => {
        this.setData({ attachments: this.data.attachments.concat(fileInfos), uploading: false });
        wx.showToast({ title: '文件已上传', icon: 'success' });
      })
      .catch(err => {
        this.setData({ uploading: false });
        wx.showToast({ title: '上传失败', icon: 'none' });
      });
  },

  deleteAttachment(e) {
    const index = e.currentTarget.dataset.index;
    const attachments = this.data.attachments;
    const file = attachments[index];
    wx.showModal({
      title: '删除附件',
      content: `确定删除「${file.name}」吗？`,
      confirmColor: '#E74C3C',
      success: (res) => {
        if (res.confirm) {
          wx.cloud.deleteFile({ fileList: [file.fileID] }).catch(() => {});
          attachments.splice(index, 1);
          this.setData({ attachments });
        }
      }
    });
  },

  openAttachment(e) {
    const file = e.currentTarget.dataset.file;
    wx.cloud.downloadFile({
      fileID: file.fileID,
      success: res => wx.openDocument({
        filePath: res.tempFilePath, showMenu: true,
        fail: () => wx.showToast({ title: '无法打开此文件', icon: 'none' })
      }),
      fail: () => wx.showToast({ title: '下载失败', icon: 'none' })
    });
  },

  // 视频附件预览（下载到本地后用原生播放器打开）
  previewVideoAttachment(e) {
    const file = e.currentTarget.dataset.file;
    wx.showLoading({ title: '加载视频...' });
    wx.cloud.downloadFile({
      fileID: file.fileID || file.path,
      success: (res) => {
        wx.hideLoading();
        // 用视频组件全屏播放
        this.setData({ _videoSrc: res.tempFilePath, _showVideoPlayer: true });
      },
      fail: () => {
        wx.hideLoading();
        wx.showToast({ title: '加载失败', icon: 'none' });
      }
    });
  },

  closeVideoPlayer() {
    this.setData({ _showVideoPlayer: false, _videoSrc: '' });
  },

  // ===== 笔记关联（增强版：搜索面板 + 反向链接） =====
  linkNote() {
    this.setData({ showLinkPicker: true, linkSearchKeyword: '', linkCandidates: [] });
    this.searchLinkNotes('');
  },

  closeLinkPicker() {
    this.setData({ showLinkPicker: false, linkSearchKeyword: '', linkCandidates: [] });
  },

  async searchLinkNotes(keyword) {
    const db = wx.cloud.database();
    const currentId = this.data.noteId;
    try {
      let query = db.collection('notes');
      if (keyword.trim()) {
        query = query.where(db.command.or([
          { title: db.RegExp({ regexp: keyword.trim(), options: 'i' }) }
        ]));
      }
      const res = await query.orderBy('updatedAt', 'desc').limit(20).get();
      let notes = (res.data || []).filter(n => n._id !== currentId);
      this.setData({ linkCandidates: notes, linkSearchKeyword: keyword || '' });
    } catch(e) { console.error('[link] 搜索失败:', e); }
  },

  onLinkSearchInput(e) {
    clearTimeout(this._linkTimer);
    this._linkTimer = setTimeout(() => { this.searchLinkNotes(e.detail.value); }, 300);
  },

  selectLinkedNote(e) {
    const note = e.currentTarget.dataset.note;
    this.setData({
      linkedNoteId: note._id, linkedNoteTitle: note.title || '无标题',
      showLinkPicker: false, linkCandidates: []
    });
    wx.showToast({ title: '已关联 ✨', icon: 'none' });
  },

  unlinkNote() {
    this.setData({ linkedNoteId: '', linkedNoteTitle: '' });
    wx.showToast({ title: '已取消关联', icon: 'success' });
  },

  goToLinkedNote() {
    const { linkedNoteId, linkedNoteTitle } = this.data;
    if (!linkedNoteId) return;
    wx.navigateTo({
      url: `/pages/note/edit?id=${linkedNoteId}&title=${encodeURIComponent(linkedNoteTitle)}`
    });
  },

  async loadBacklinks() {
    const currentId = this.data.noteId;
    if (!currentId) return;
    try {
      const res = await db.collection('notes').where({ linkedNoteId: currentId }).limit(10).get();
      this.setData({ backlinks: (res.data||[]).map(n => ({ _id: n._id, title: n.title||'无标题' })) });
    } catch(e) {}
  },

  openBacklink(e) {
    const { id, title } = e.currentTarget.dataset;
    wx.navigateTo({ url: `/pages/note/edit?id=${id}&title=${encodeURIComponent(title)}` });
  },

  toggleEditStar() {
    const newVal = !this.data.starred;
    this.setData({ starred: newVal });
    wx.showToast({ title: newVal ? '已收藏 ⭐' : '已取消收藏', icon: 'none', duration: 800 });
  },

  togglePinned() {
    const newVal = !this.data.isPinned;
    this.setData({ isPinned: newVal });
    wx.showToast({ title: newVal ? '已置顶 📌' : '已取消置顶', icon: 'none', duration: 800 });
  },

  // ===== 保存 =====
  saveNote() {
    const { title, category, starred, tags, attachments, linkedNoteId, linkedNoteTitle, isEdit, noteId, voiceFileID, isPinned } = this.data;

    // 获取 editor 当前内容
    const getContent = () => new Promise(resolve => {
      if (this.editorCtx) {
        this.editorCtx.getContents({
          success(res) { resolve(res.html || ''); },
          fail() { resolve(''); }
        });
      } else {
        resolve(this.data.content || '');
      }
    });

    getContent().then(content => {
      // 去除 HTML 标签后判断是否真的为空（editor 空内容常返回 <br> / <p><br></p>）
      const plainText = (content || '').replace(/<[^>]+>/g, '').trim();
      if (!title.trim() && !plainText && !attachments.length) {
        return wx.showToast({ title: '笔记不能为空，请输入标题或内容', icon: 'none', duration: 1500 });
      }

      wx.showLoading({ title: '保存中...' });
      const db = wx.cloud.database();

      const saveData = {
        title: title.trim(),
        content: content,
        category,
        starred,
        isPinned,
        tags,
        attachments,
        linkedNoteId,
        linkedNoteTitle,
        voiceFileID
      };

      if (isEdit) {
        db.collection('notes').doc(noteId).update({
          data: { ...saveData, updatedAt: db.serverDate() }
        }).then(() => {
          wx.hideLoading();
          wx.showToast({ title: '已保存', icon: 'success' });
          this._setSaveStatus('saved');
          this.updateTodayWordCount(this.data.charCount);
          setTimeout(() => wx.navigateBack(), 1000);
        }).catch(err => {
          wx.hideLoading();
          wx.showToast({ title: '保存失败', icon: 'none' });
        });
      } else {
        db.collection('notes').add({
          data: { ...saveData, createdAt: db.serverDate(), updatedAt: db.serverDate() }
        }).then(() => {
          wx.hideLoading();
          wx.showToast({ title: '已创建', icon: 'success' });
          this._setSaveStatus('saved');
          this.updateTodayWordCount(this.data.charCount);
          // 更新成就统计计数器
          const cnt = (wx.getStorageSync('total_note_count') || 0) + 1;
          wx.setStorageSync('total_note_count', cnt);
          setTimeout(() => wx.navigateBack(), 1000);
        }).catch(err => {
          wx.hideLoading();
          wx.showToast({ title: '创建失败', icon: 'none' });
        });
      }
    });
  },

  // 删除笔记
  deleteNote() {
    const { noteId, title } = this.data;
    wx.showModal({
      title: '删除笔记',
      content: `确定要删除「${title || '无标题'}」吗？`,
      confirmColor: '#E74C3C',
      success: (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '删除中...' });
          const db = wx.cloud.database();
          db.collection('notes').doc(noteId).get()
            .then(res => db.collection('trash').add({
              data: { originalId: noteId, originalCollection: 'notes', data: res.data, deletedAt: db.serverDate(), expireAt: new Date(Date.now() + 30 * 24 * 3600 * 1000) }
            }))
            .then(() => db.collection('notes').doc(noteId).remove())
            .then(() => { wx.hideLoading(); wx.showToast({ title: '已移入回收站', icon: 'success' }); setTimeout(() => wx.navigateBack(), 1000); })
            .catch(err => {
              if (err && err.errCode === -502005) {
                db.collection('notes').doc(noteId).remove()
                  .then(() => { wx.hideLoading(); wx.showToast({ title: '已删除', icon: 'success' }); setTimeout(() => wx.navigateBack(), 1000); })
                  .catch(err2 => { wx.hideLoading(); wx.showToast({ title: '删除失败', icon: 'none' }); });
                return;
              }
              wx.hideLoading();
              wx.showToast({ title: '删除失败', icon: 'none' });
            });
        }
      }
    });
  },

  goBack() {
    const { title, content } = this.data;
    if (title.trim() || content.trim()) {
      wx.showModal({
        title: '提示',
        content: '内容尚未保存，确定要返回吗？',
        success: (res) => { if (res.confirm) wx.navigateBack(); }
      });
    } else {
      wx.navigateBack();
    }
  },

  formatTime(date) {
    if (!date) return '';
    const d = new Date(date);
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  },

  // ===== 快捷短语 =====
  toggleSnippetPanel() {
    if (!this.data.showSnippetPanel) {
      const snippets = getSnippets();
      this.setData({ showSnippetPanel: true, showPromptPanel: false, snippets: snippets.slice(0, 10) });
    } else {
      this.setData({ showSnippetPanel: false });
    }
  },

  insertSnippet(e) {
    const snippet = e.currentTarget.dataset.snippet;
    if (this.editorCtx) {
      this.editorCtx.insertText({ text: snippet.content + '\n' });
    }
    this.setData({ showSnippetPanel: false });
    wx.showToast({ title: '已插入', icon: 'success' });
  },

  // ===== 写作灵感 =====
  togglePromptPanel() {
    if (!this.data.showPromptPanel) {
      const { PROMPTS, CATEGORIES, randomPrompt } = require('../../utils/prompts.js');
      const prom = randomPrompt('all');
      const catMap = { diary: '日记', gratitude: '感恩', reflect: '反思', creative: '创意', plan: '计划' };
      const promWithCats = PROMPTS.map(p => ({ ...p, categoryText: catMap[p.category] || p.category }));
      this.setData({
        showPromptPanel: true,
        showMorePanel: false,
        promptCategories: CATEGORIES,
        promptCat: 'all',
        currentPrompt: prom,
        filteredPrompts: promWithCats,
        _allPrompts: promWithCats
      });
    } else {
      this.setData({ showPromptPanel: false });
    }
  },

  filterPrompts(e) {
    const cat = e.currentTarget.dataset.cat;
    const all = this.data._allPrompts;
    const filtered = cat === 'all' ? all : all.filter(p => p.category === cat);
    const current = filtered.length > 0 ? filtered[Math.floor(Math.random() * filtered.length)] : this.data.currentPrompt;
    this.setData({ promptCat: cat, filteredPrompts: filtered, currentPrompt: current });
  },

  nextPrompt() {
    const list = this.data.filteredPrompts;
    if (!list.length) return;
    const idx = Math.floor(Math.random() * list.length);
    this.setData({ currentPrompt: list[idx] });
    wx.vibrateShort({ type: 'light' });
  },

  selectPrompt(e) {
    const prompt = e.currentTarget.dataset.prompt;
    this.setData({ currentPrompt: prompt });
  },

  insertPrompt() {
    const text = this.data.currentPrompt.text;
    if (this.editorCtx && text) {
      this.editorCtx.insertText({ text: text + '\n' });
      wx.showToast({ title: '已插入灵感提示', icon: 'success' });
    }
    this.setData({ showPromptPanel: false });
  },

  // ===== 思维导图 =====
  openMindmap() {
    const { title } = this.data;
    const getText = () => new Promise(resolve => {
      if (this.editorCtx) {
        this.editorCtx.getContents({ success(r) { resolve(r.text || ''); }, fail() { resolve(''); } });
      } else { resolve(''); }
    });

    getText().then(text => {
      const lines = (title + '\n' + text).split('\n');
      const mindmapLines = lines.filter(l => /^#{1,6}\s/.test(l.trim()) || /^[-*]\s/.test(l.trim()) || l.trim().length > 0).slice(0, 200);
      const encodedTitle = encodeURIComponent(title || '思维导图');
      const encodedContent = encodeURIComponent(mindmapLines.join('\n'));
      wx.navigateTo({ url: `/pages/note/mindmap?title=${encodedTitle}&content=${encodedContent}&noteId=${this.data.noteId || ''}` });
    });
  },

  // ================================================================
  //  ===== 手写笔记（分层 Canvas 架构）=====
  //  离屏Canvas (_hwOffCanvas) : 数据层 — 笔迹累积 + destination-out 真正擦除
  //  可见Canvas (#handwriteCanvas): 渲染层 — touchMove 实时绘制反馈
  //  touchEnd时 → 提交到离屏 → 离屏同步回可见 → 两图层一致
  // ================================================================
  toggleHandwriting() {
    const show = !this.data.showHandwriting;
    if (!show) {
      this._hwClosing = true;
      // 关闭前保存快照供下次恢复
      if (!this._drawing && this._hwOffCanvas) {
        try { this._hwSavedSnapshot = this._hwOffCanvas.toDataURL('image/png'); } catch(e) {}
      }
    }
    this.setData({ showHandwriting: show });
    if (show) {
      this._hwClosing = false;
      setTimeout(() => this.initHwCanvas(), 200);
    } else {
      this._drawing = false;
    }
  },

  initHwCanvas() {
    const that = this;
    this.createSelectorQuery()
      .select('#handwriteCanvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (!res || !res[0]) return;
        const canvas = res[0].node;
        const dpr = wx.getWindowInfo().pixelRatio;
        const displayHeight = res[0].height;
        const canvasHeight = Math.max(displayHeight * 1.6, 1200);
        const displayWidth = res[0].width;
        const isFirst = !that._hwOffCanvas;

        // ★ 初始化离屏 Canvas（数据层）—— 只创建一次
        if (isFirst) {
          try {
            const offCvs = wx.createOffscreenCanvas({ type: '2d', width: displayWidth * dpr, height: canvasHeight * dpr });
            const offCtx = offCvs.getContext('2d');
            offCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
            // 检测 destination-out 是否可用
            that._hwCanUseDestOut = that._hwTestDestOut();
            that._hwOffCanvas = offCvs;
            that._hwOffCtx = offCtx;
          } catch(e) {
            // 降级：无离屏Canvas时直接用可见Canvas做单层
            that._hwOffCanvas = null;
            that._hwOffCtx = null;
            that._hwCanUseDestOut = false;
          }
        }

        // ★ 每次打开都重置可见 Canvas（渲染层）
        canvas.width = displayWidth * dpr;
        canvas.height = canvasHeight * dpr;
        const ctx = canvas.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        that._hwCanvas = canvas;
        that._hwCtx = ctx;
        that._hwDisplayHeight = displayHeight;
        that._hwCanvasTotalHeight = canvasHeight;

        // 填充白色背景到两个图层
        if (that._hwOffCtx) {
          that._hwOffCtx.fillStyle = '#fffef8';
          that._hwOffCtx.fillRect(0, 0, displayWidth, canvasHeight);
        }
        ctx.fillStyle = '#fffef8';
        ctx.fillRect(0, 0, displayWidth, canvasHeight);

        // 恢复上次快照到两个图层
        if (that._hwSavedSnapshot) {
          that._restoreToBothLayers(that._hwSavedSnapshot, displayWidth, canvasHeight);
        }

        // 首次：绑定滚动、记录尺寸、初始化历史
        if (isFirst) {
          that._hwHistory = [];
          that._saveHwState();
          that._bindHwScroll();
        }

        // 记录 Canvas 边界（用于坐标换算兜底）
        that._measureHwCanvasRect();
      });
  },

  // 检测 destination-out 是否可用
  _hwTestDestOut() {
    try {
      const t = wx.createOffscreenCanvas({ type: '2d', width: 10, height: 10 });
      const c = t.getContext('2d');
      c.fillStyle = '#000';
      c.fillRect(0, 0, 10, 10);             // 铺满黑色
      c.globalCompositeOperation = 'destination-out';
      c.beginPath(); c.arc(5, 5, 3, 0, Math.PI * 2); c.fill();
      // 尝试导出验证——iOS/新版Android上透明区域会体现在PNG中
      const uri = t.toDataURL('image/png');
      // 如果导出成功且不为空，认为 destination-out 生效
      return !!uri && uri.length > 100;
    } catch(e) { return false; }
  },

  // 测量 Canvas 在页面中的位置（用于触摸坐标偏移换算）
  _measureHwCanvasRect() {
    setTimeout(() => {
      this.createSelectorQuery()
        .select('#handwriteCanvas')
        .boundingClientRect()
        .exec((res) => {
          if (res && res[0]) this._hwCanvasRect = res[0];
        });
    }, 300);
  },

  // 将 dataURL 恢复到离屏层和可见层
  _restoreToBothLayers(dataUrl, dw, dh) {
    const that = this;
    const img = this._hwCanvas.createImage();
    img.onload = () => {
      try {
        if (that._hwOffCtx) {
          that._hwOffCtx.clearRect(0, 0, dw, dh);
          that._hwOffCtx.drawImage(img, 0, 0, dw, dh);
        }
        if (that._hwCtx) {
          that._hwCtx.clearRect(0, 0, dw, dh);
          that._hwCtx.drawImage(img, 0, 0, dw, dh);
        }
      } catch(e) {}
    };
    img.onerror = () => {};
    img.src = dataUrl;
  },

  // 触摸坐标换算：处理滚动/缩放偏移
  _hwTouchToCanvas(touch) {
    // 微信Canvas type="2d" 的 touch 坐标已经相对于 Canvas 元素
    // 但可能受 scroll-view 滚动、padding 等影响，用 boundingRect 做兜底
    if (!this._hwCanvasRect) return { x: touch.x, y: touch.y };
    // 如果 boundingRect 与默认坐标差异过大，应用偏移
    const offsetX = touch.x - (this._hwCanvasRect.left || 0);
    const offsetY = touch.y - (this._hwCanvasRect.top || 0);
    // 异或：有异常时用 boundingRect 修正
    if (Math.abs(touch.x - offsetX) > 20 || Math.abs(touch.y - offsetY) > 20) {
      return { x: offsetX, y: offsetY };
    }
    return { x: touch.x, y: touch.y };
  },

  // 笔迹点距离过滤：跳过太近的点，精简坐标数组
  _hwDistPass(x1, y1, x2, y2, minDist) {
    const dx = x2 - x1, dy = y2 - y1;
    return dx * dx + dy * dy >= minDist * minDist;
  },

  // 同步：离屏层 → 可见层（完全替换）
  _hwSyncOffToVisible() {
    if (!this._hwCtx || !this._hwOffCanvas) return;
    const dpr = wx.getWindowInfo().pixelRatio;
    this._hwCtx.clearRect(0, 0, this._hwCanvas.width / dpr, this._hwCanvasTotalHeight);
    this._hwCtx.drawImage(this._hwOffCanvas, 0, 0,
      this._hwCanvas.width / dpr, this._hwCanvasTotalHeight);
  },

  // 同步：可见层当前内容 → 离屏层
  _hwFlushToOff() {
    if (!this._hwOffCtx || !this._hwCanvas) return;
    const dpr = wx.getWindowInfo().pixelRatio;
    this._hwOffCtx.clearRect(0, 0, this._hwCanvas.width / dpr, this._hwCanvasTotalHeight);
    this._hwOffCtx.drawImage(this._hwCanvas, 0, 0,
      this._hwCanvas.width / dpr, this._hwCanvasTotalHeight);
  },

  // === 橡皮擦核心：clearRect + 背景填充（100% 兼容，不依赖 destination-out） ===
  _hwEraseDot(x, y, r) {
    const ctx = this._hwCtx;
    if (!ctx) return;
    ctx.save();
    // 用 clearRect 清除像素（通用 API），再填回背景色
    ctx.clearRect(x - r, y - r, r * 2, r * 2);
    ctx.fillStyle = '#fffef8';
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
  },

  // 在离屏层上擦除（同样用 clearRect）
  _hwOffEraseDot(x, y, r) {
    const ctx = this._hwOffCtx;
    if (!ctx) return;
    ctx.save();
    ctx.clearRect(x - r, y - r, r * 2, r * 2);
    ctx.fillStyle = '#fffef8';
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();
  },

  // === 触摸事件（含节流 + 距离过滤） ===
  hwTouchStart(e) {
    if (this._hwClosing || !this._hwCtx) return;
    const raw = e.touches[0];
    const t = this._hwTouchToCanvas(raw);
    this._drawing = true;
    this._hwLastFrameTs = Date.now();
    this._lastX = t.x;
    this._lastY = t.y;
    this._hwActivePts = [{ x: t.x, y: t.y }];

    if (this.data.hwMode === 'eraser') {
      // 擦除开始：将当前可见层内容提交到离屏（后续擦除操作基于离屏）
      this._hwFlushToOff();
      // 落笔点第一帧擦除反馈
      this._hwEraseDot(t.x, t.y, this.data.hwEraserSize / 2);
    }
  },

  hwTouchMove(e) {
    if (this._hwClosing || !this._drawing || !this._hwCtx) return;

    // ★ 节流 ~60fps：锁定渲染帧率
    const now = Date.now();
    if (now - this._hwLastFrameTs < 16) return;
    this._hwLastFrameTs = now;

    const raw = e.touches[0];
    const t = this._hwTouchToCanvas(raw);
    const ctx = this._hwCtx;
    const { hwMode, hwColor, hwSize, hwEraserSize, hwPenType } = this.data;

    // ★ 距离过滤：跳过微小移动
    const minDist = hwMode === 'eraser' ? Math.max(1, hwEraserSize / 8) : 1.5;
    if (!this._hwDistPass(this._lastX, this._lastY, t.x, t.y, minDist)) return;

    if (hwMode === 'eraser') {
      // ===== 橡皮擦路径渲染 =====
      const r = hwEraserSize / 2;
      // 两点间插值：填充采样间隙，保证连续擦除
      const dx = t.x - this._lastX, dy = t.y - this._lastY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const steps = Math.max(1, Math.ceil(dist / (r * 0.35)));
      for (let i = 1; i <= steps; i++) {
        this._hwEraseDot(
          this._lastX + dx * i / steps,
          this._lastY + dy * i / steps,
          r
        );
      }
    } else {
      // ===== 画笔路径渲染 =====
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.setLineDash([]);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(this._lastX, this._lastY);
      ctx.lineTo(t.x, t.y);
      ctx.strokeStyle = hwColor;
      switch (hwPenType) {
        case 'fountain':
          ctx.lineWidth = Math.max(1, hwSize * 0.7);
          ctx.globalAlpha = 0.9;
          break;
        case 'highlighter':
          ctx.lineWidth = hwSize * 2.5;
          ctx.globalAlpha = 0.35;
          break;
        default:
          ctx.lineWidth = hwSize;
          ctx.globalAlpha = 1;
          break;
      }
      ctx.stroke();
      ctx.restore();
    }

    this._lastX = t.x;
    this._lastY = t.y;
    // ★ 笔迹点精简：只存有效采样点
    this._hwActivePts.push({ x: t.x, y: t.y });
  },

  hwTouchEnd() {
    if (this._hwClosing || !this._drawing) return;
    this._drawing = false;

    // ★ 提交到离屏层（数据层）
    if (this.data.hwMode === 'eraser') {
      // 橡皮擦：将可见层的擦除结果反射到离屏层
      this._hwFlushToOff();
    } else {
      // 画笔：将本次笔迹回放写入离屏层
      this._hwReplayToOff();
    }

    this._hwActivePts = null;
    this._saveHwState();
  },

  // 将当前笔迹路径回放到离屏层（保持两图层一致）
  _hwReplayToOff() {
    const pts = this._hwActivePts;
    const ctx = this._hwOffCtx;
    if (!ctx || !pts || pts.length < 2) return;
    const { hwColor, hwSize, hwPenType } = this.data;
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.setLineDash([]);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.strokeStyle = hwColor;
    switch (hwPenType) {
      case 'fountain':
        ctx.lineWidth = Math.max(1, hwSize * 0.7);
        ctx.globalAlpha = 0.9;
        break;
      case 'highlighter':
        ctx.lineWidth = hwSize * 2.5;
        ctx.globalAlpha = 0.35;
        break;
      default:
        ctx.lineWidth = hwSize;
        ctx.globalAlpha = 1;
        break;
    }
    ctx.stroke();
    ctx.restore();
  },

  preventMove() { /* 防止面板滚动 */ },

  setHwMode(e) {
    const mode = e.currentTarget.dataset.mode;
    this.setData({ hwMode: mode });
    // 切换到橡皮时，将当前可见内容先同步到离屏
    if (mode === 'eraser' && !this._drawing) {
      this._hwFlushToOff();
    }
  },

  setHwPenType(e) {
    const type = e.currentTarget.dataset.type;
    this.setData({ hwPenType: type, hwMode: 'pen' });
  },

  setHwColor(e) {
    this.setData({ hwColor: e.currentTarget.dataset.color, hwMode: 'pen' });
  },

  setHwSize(e) {
    this.setData({ hwSize: parseInt(e.currentTarget.dataset.size) });
  },

  setHwEraserSize(e) {
    this.setData({ hwEraserSize: parseInt(e.currentTarget.dataset.size) });
  },

  // ===== 撤销 / 清空 =====
  hwUndo() {
    if (!this._hwHistory || this._hwHistory.length <= 1) {
      wx.showToast({ title: '没有可撤销的', icon: 'none' });
      return;
    }
    this._hwHistory.pop();
    const prevImg = this._hwHistory[this._hwHistory.length - 1];
    if (!prevImg || !this._hwCtx || !this._hwCanvas) return;
    // 恢复到两个图层
    const dpr = wx.getWindowInfo().pixelRatio;
    const dw = this._hwCanvas.width / dpr;
    const dh = this._hwCanvasTotalHeight;
    this._restoreToBothLayers(prevImg, dw, dh);
  },

  hwClear() {
    wx.showModal({
      title: '清空画布',
      content: '确定清空所有手写内容吗？',
      confirmColor: '#E74C3C',
      success: (res) => {
        if (!res.confirm) return;
        const dpr = wx.getWindowInfo().pixelRatio;
        const dw = (this._hwCanvas && this._hwCanvas.width) ? this._hwCanvas.width / dpr : 0;
        const dh = this._hwCanvasTotalHeight || 1200;
        // 清空离屏层
        if (this._hwOffCtx) {
          this._hwOffCtx.clearRect(0, 0, dw, dh);
          this._hwOffCtx.fillStyle = '#fffef8';
          this._hwOffCtx.fillRect(0, 0, dw, dh);
        }
        // 清空可见层
        if (this._hwCtx) {
          this._hwCtx.clearRect(0, 0, dw, dh);
          this._hwCtx.fillStyle = '#fffef8';
          this._hwCtx.fillRect(0, 0, dw, dh);
        }
        this._hwHistory = [];
        this._saveHwState();
        wx.showToast({ title: '已清空', icon: 'success' });
      }
    });
  },

  // 从离屏层保存检查点到撤销历史
  _saveHwState() {
    const canvas = this._hwOffCanvas || this._hwCanvas;
    if (!canvas) return;
    if (this._hwSaveTimer) clearTimeout(this._hwSaveTimer);
    if (this._drawing || this._hwClosing) return;
    this._hwSaveTimer = setTimeout(() => {
      if (this._drawing || this._hwClosing) return;
      try {
        const imgData = canvas.toDataURL('image/png');
        this._hwHistory.push(imgData);
        if (this._hwHistory.length > 30) this._hwHistory.shift();
      } catch(e) {}
    }, 800);
  },

  // 绑定滚动条位置（延迟获取尺寸）
  _bindHwScroll() {
    setTimeout(() => {
      const query = this.createSelectorQuery();
      query.select('.hw-canvas-wrap').boundingClientRect();
      query.select('.hw-canvas').boundingClientRect();
      query.exec((res) => {
        if (!res || !res[0] || !res[1]) return;
        const wrapH = res[0].height;
        const canvasH = res[1].height;
        if (canvasH <= wrapH) return;
        this._hwWrapH = wrapH;
        this._hwCanvasH = canvasH;
        const thumbPct = Math.max(10, Math.min(80, (wrapH / canvasH) * 100));
        this.setData({ hwThumbHeight: thumbPct });
      });
    }, 500);
  },

  onHwScroll(e) {
    if (!this._hwWrapH) return;
    const scrollTop = e.detail.scrollTop;
    const maxTop = this._hwCanvasH - this._hwWrapH;
    if (maxTop <= 0) return;
    const topPct = Math.min(90, (scrollTop / maxTop) * 90);
    this.setData({ hwThumbTop: topPct });
  },

  hwSaveToNote() {
    if (!this._hwCanvas) return wx.showToast({ title: '画布未就绪', icon: 'none' });
    this._hwClosing = true;
    // 导出前将离屏层同步到可见层（canvasToTempFilePath 从可见层导出）
    this._hwSyncOffToVisible();
    wx.showLoading({ title: '生成图片...' });
    setTimeout(() => {
      try {
        wx.canvasToTempFilePath({
          canvas: this._hwCanvas,
          fileType: 'png',
          quality: 1,
          success: (res) => {
            // 上传到云存储
            const cloudPath = 'handwriting/' + Date.now() + '_' + Math.random().toString(36).slice(2) + '.png';
            wx.cloud.uploadFile({
              cloudPath,
              filePath: res.tempFilePath,
              success: (uploadRes) => {
                const fileID = uploadRes.fileID;
                // 先用 downloadFile 获取本地路径，再转 base64 插入 editor
                // 直接传 cloud:// 给 editor.insertImage 会导致签名 URL 中 & 被编码为 &amp; → 403
                wx.cloud.downloadFile({
                  fileID: fileID,
                  success: (dlRes) => {
                    wx.hideLoading();
                    const fs = wx.getFileSystemManager();
                    try {
                      const b64 = fs.readFileSync(dlRes.tempFilePath, 'base64');
                      if (this.editorCtx) {
                        this.editorCtx.insertImage({
                          src: 'data:image/png;base64,' + b64,
                          width: '100%',
                          data: { type: 'handwriting' }
                        });
                      }
                    } catch (e) {
                      // base64 转换失败，降级用 cloud:// 插入
                      if (this.editorCtx) {
                        this.editorCtx.insertImage({
                          src: fileID,
                          width: '100%',
                          data: { type: 'handwriting' }
                        });
                      }
                    }
                    this.setData({ showHandwriting: false });
                    this._drawing = false;
                    wx.showToast({ title: '已存入笔记', icon: 'success' });
                  },
                  fail: () => {
                    wx.hideLoading();
                    // 下载失败，降级使用 cloud:// 路径
                    if (this.editorCtx) {
                      this.editorCtx.insertImage({
                        src: fileID,
                        width: '100%',
                        data: { type: 'handwriting' }
                      });
                    }
                    this.setData({ showHandwriting: false });
                    this._drawing = false;
                    wx.showToast({ title: '已存入笔记', icon: 'success' });
                  }
                });
              },
              fail: () => {
                wx.hideLoading();
                wx.showToast({ title: '上传失败', icon: 'none' });
              }
            });
          },
          fail: () => {
            wx.hideLoading();
            wx.showToast({ title: '导出失败', icon: 'none' });
          }
        });
      } catch(err) {
        wx.hideLoading();
        wx.showToast({ title: '保存失败', icon: 'none' });
        console.error('手写保存错误:', err);
      }
    }, 100);
  },

  // ===== 查找替换 =====
  toggleSearchPanel() {
    const show = !this.data.showSearchPanel;
    this.setData({ showSearchPanel: show, showMorePanel: false, searchKeyword: '', replaceKeyword: '', searchMatchCount: 0 });
  },

  onSearchInput(e) { this.setData({ searchKeyword: e.detail.value }); },
  onReplaceInput(e) { this.setData({ replaceKeyword: e.detail.value }); },

  doSearch() {
    const kw = this.data.searchKeyword;
    if (!kw) return wx.showToast({ title: '请输入搜索关键词', icon: 'none' });
    if (!this.editorCtx) return;
    const that = this;
    this.editorCtx.getContents({
      success(res) {
        const text = (res.text || '').replace(/\n/g, ' ');
        const count = text.split(kw).length - 1;
        that.setData({ searchMatchCount: count });
        if (count === 0) {
          wx.showToast({ title: '未找到匹配内容', icon: 'none' });
        } else {
          wx.showToast({ title: '找到 ' + count + ' 处匹配，请手动定位', icon: 'none', duration: 2000 });
        }
      }
    });
  },

  replaceOne() {
    const { searchKeyword, replaceKeyword } = this.data;
    if (!searchKeyword) return;
    wx.showToast({ title: '请选中文字后手动替换，或使用「全部替换」', icon: 'none', duration: 2500 });
  },

  replaceAll() {
    const { searchKeyword, replaceKeyword } = this.data;
    if (!searchKeyword) return wx.showToast({ title: '请先输入查找内容', icon: 'none' });
    if (!this.editorCtx) return;
    const that = this;
    this.editorCtx.getContents({
      success(res) {
        const html = res.html || '';
        const count = (html.match(new RegExp(searchKeyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
        if (count === 0) return wx.showToast({ title: '未找到匹配内容', icon: 'none' });
        wx.showModal({
          title: '全部替换',
          content: '找到 ' + count + ' 处，确定全部替换为「' + replaceKeyword + '」吗？此操作不可撤销。',
          confirmColor: '#E74C3C',
          success(modalRes) {
            if (!modalRes.confirm) return;
            const newHtml = html.replace(new RegExp(searchKeyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), replaceKeyword);
            that.editorCtx.setContents({ html: newHtml });
            that.setData({ content: newHtml, searchMatchCount: 0 });
            that.updateCharCount(newHtml);
            wx.showToast({ title: '已替换 ' + count + ' 处', icon: 'success' });
          }
        });
      }
    });
  },

  // ===== 一键复制全文 =====
  copyAllContent() {
    if (!this.editorCtx) {
      const text = this.data.content || '';
      const cleanText = text.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
      if (!cleanText) return wx.showToast({ title: '没有内容可复制', icon: 'none' });
      this._copyToClipboard(cleanText, '已复制全文');
      return;
    }
    const that = this;
    this.editorCtx.getContents({
      success(res) {
        const text = (res.text || '').trim();
        if (!text) return wx.showToast({ title: '没有内容可复制', icon: 'none' });
        that._copyToClipboard(text, '已复制全文');
      },
      fail() {
        // editorCtx 获取失败时降级为 content 字段复制
        const fallbackText = (that.data.content || '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
        if (fallbackText) that._copyToClipboard(fallbackText, '已复制全文');
        else wx.showToast({ title: '无法获取内容', icon: 'none' });
      }
    });
  },

  // ===== 写作计时器 =====
  toggleTimerPanel() {
    const show = !this.data.showTimerPanel;
    if (show) {
      const total = this.data.timerTotal;
      this.setData({ showTimerPanel: true, showMorePanel: false, timerRunning: false, timerRemaining: total, timerDisplay: this._fmtTime(total) });
    } else {
      this.stopTimer();
      this.setData({ showTimerPanel: false });
    }
  },

  _fmtTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  },

  selectTimerPreset(e) {
    const idx = parseInt(e.currentTarget.dataset.idx);
    const mins = this.data.timerPresets[idx];
    const secs = mins * 60;
    this.setData({ timerPresetIdx: idx, timerTotal: secs, timerRemaining: secs, timerDisplay: this._fmtTime(secs), timerRunning: false });
    this.stopTimer();
  },

  startTimer() {
    if (this.data.timerRunning) return;
    if (this.data.timerRemaining <= 0) return wx.showToast({ title: '时间已用完，请重新设置', icon: 'none' });
    this.setData({ timerRunning: true });
    const that = this;
    this.data._timerInterval = setInterval(function () {
      let remaining = that.data.timerRemaining - 1;
      if (remaining <= 0) {
        that.stopTimer();
        that.setData({ timerRemaining: 0, timerDisplay: '00:00' });
        wx.showModal({
          title: '⏰ 时间到！',
          content: '写作计时结束，辛苦了！',
          showCancel: false,
          confirmText: '好的'
        });
        return;
      }
      that.setData({ timerRemaining: remaining, timerDisplay: that._fmtTime(remaining) });
    }, 1000);
  },

  stopTimer() {
    if (this.data._timerInterval) {
      clearInterval(this.data._timerInterval);
      this.data._timerInterval = null;
    }
    this.setData({ timerRunning: false });
  },

  resetTimer() {
    this.stopTimer();
    const total = this.data.timerTotal;
    this.setData({ timerRemaining: total, timerDisplay: this._fmtTime(total) });
  },

  // ===== 字数目标 =====
  toggleWordGoalPanel() {
    this.setData({ showWordGoalPanel: !this.data.showWordGoalPanel, showMorePanel: false });
  },

  onGoalInput(e) { this.setData({ wordGoal: parseInt(e.detail.value) || 0 }); },

  setWordGoal100() { this.setData({ wordGoal: 100, showWordGoalPanel: false }); wx.showToast({ title: '目标已设：100字', icon: 'success' }); },
  setWordGoal500() { this.setData({ wordGoal: 500, showWordGoalPanel: false }); wx.showToast({ title: '目标已设：500字', icon: 'success' }); },
  setWordGoal1000() { this.setData({ wordGoal: 1000, showWordGoalPanel: false }); wx.showToast({ title: '目标已设：1000字', icon: 'success' }); },
  setWordGoal2000() { this.setData({ wordGoal: 2000, showWordGoalPanel: false }); wx.showToast({ title: '目标已设：2000字', icon: 'success' }); },

  setCustomGoal() {
    const goal = this.data.wordGoal;
    if (!goal || goal < 10) return wx.showToast({ title: '请输入至少10字', icon: 'none' });
    this.setData({ showWordGoalPanel: false });
    wx.showToast({ title: '目标已设：' + goal + '字', icon: 'success' });
  },

  // ===== 专注模式（增强版） =====
  toggleFocusMode() {
    const mode = !this.data.focusMode;
    this.setData({ focusMode: mode });
    if (mode) {
      // 进入专注模式时自动聚焦编辑器
      if (this.editorCtx) {
        this.editorCtx.focus();
      }
      wx.showToast({ title: '已开启专注模式 ✨', icon: 'none', duration: 1500 });
      // 隐藏状态栏（沉浸式）
      try {
        wx.setNavigationBarColor({ frontColor: '#ffffff', backgroundColor: '#1a1a1e' });
      } catch(e) {}
    } else {
      // 恢复导航栏颜色
      try {
        wx.setNavigationBarColor({ frontColor: '#ffffff', backgroundColor: '#2D8B7A' });
      } catch(e) {}
    }
  },

  // ===== 导出为长图 =====
  exportAsImage() {
    const { title, charCount } = this.data;
    if (!this.editorCtx) return;
    if (charCount === 0) return wx.showToast({ title: '没有内容可导出', icon: 'none' });

    this.setData({ exportingImage: true });
    wx.showLoading({ title: '生成图片中...' });

    const that = this;
    this.editorCtx.getContents({
      success(res) {
        const text = (res.text || '').replace(/\n{3,}/g, '\n\n');
        const lines = (title ? title + '\n\n' : '') + text;

        // 使用离屏 canvas 绘制长图
        const query = that.createSelectorQuery();
        query.select('#exportCanvas')
          .fields({ node: true, size: true })
          .exec((canvasRes) => {
            wx.hideLoading();
            if (!canvasRes || !canvasRes[0]) {
              that.setData({ exportingImage: false });
              return wx.showToast({ title: '导出失败，请重试', icon: 'none' });
            }
            const canvas = canvasRes[0].node;
            const dpr = wx.getWindowInfo().pixelRatio || 2;
            const maxWidth = 620; // 逻辑像素宽
            const lineHeight = 36;
            const fontSize = 28;
            const paddingH = 40;
            const paddingV = 50;
            const contentWidth = maxWidth - paddingH * 2;

            // 预估总行数
            const wrappedLines = [];
            const rawLines = lines.split('\n');
            rawLines.forEach(function (line) {
              if (line.length === 0) { wrappedLines.push(''); return; }
              let remain = line;
              while (remain.length > 0) {
                let charCount = Math.floor(contentWidth / (fontSize * 0.5));
                if (charCount <= 0) charCount = 20;
                wrappedLines.push(remain.slice(0, charCount));
                remain = remain.slice(charCount);
              }
            });

            const totalHeight = paddingV * 2 + wrappedLines.length * lineHeight + 80;
            canvas.width = maxWidth * dpr;
            canvas.height = totalHeight * dpr;

            const ctx = canvas.getContext('2d');
            ctx.scale(dpr, dpr);

            // 白色背景
            ctx.fillStyle = '#fffef8';
            ctx.fillRect(0, 0, maxWidth, totalHeight);

            // 顶部装饰线
            ctx.fillStyle = '#2D8B7A';
            ctx.fillRect(paddingH, paddingV - 10, 50, 4);

            // 绘制文字
            ctx.fillStyle = '#333';
            ctx.font = fontSize + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
            ctx.textBaseline = 'middle';

            wrappedLines.forEach(function (line, i) {
              const y = paddingV + i * lineHeight;
              if (line.length === 0) return; // 空行跳过
              if (i === 0 && title) {
                // 第一行是标题，加粗加大
                ctx.font = 'bold 32px "PingFang SC", "Microsoft YaHei", sans-serif';
                ctx.fillStyle = '#222';
              } else {
                ctx.font = fontSize + 'px "PingFang SC", "Microsoft YaHei", sans-serif';
                ctx.fillStyle = '#444';
              }
              ctx.fillText(line, paddingH, y);
            });

            // 底部信息
            const now = new Date();
            const dateStr = now.getFullYear() + '.' + (now.getMonth() + 1) + '.' + now.getDate();
            ctx.font = '22px "PingFang SC", sans-serif';
            ctx.fillStyle = '#bbb';
            ctx.fillText('导出于 ' + dateStr + '  ·  共 ' + charCount + ' 字', paddingH, totalHeight - 30);

            // 导出图片
            wx.canvasToTempFilePath({
              canvas: canvas,
              fileType: 'png',
              quality: 1,
              success(tmpRes) {
                that.setData({ exportingImage: false });
                const doSave = () => {
                  wx.saveImageToPhotosAlbum({
                    filePath: tmpRes.tempFilePath,
                    success() {
                      wx.showToast({ title: '已保存到相册', icon: 'success' });
                    },
                    fail(err) {
                      const msg = (err && err.errMsg) || '';
                      if (/deny|reject|auth|permission|allow|authorize/i.test(msg)) {
                        wx.showModal({
                          title: '需要相册权限',
                          content: '请在设置中允许后重试',
                          confirmText: '去设置',
                          success(m) { if (m.confirm) wx.openSetting(); }
                        });
                      } else {
                        wx.previewImage({ urls: [tmpRes.tempFilePath] });
                        wx.showToast({ title: '长按图片即可保存', icon: 'none', duration: 2000 });
                      }
                    }
                  });
                };
                // 隐私已同意过 → 直接保存，不再弹窗
                if (that._privacyOk) { return doSave(); }
                // 先用 getPrivacySetting 判断是否已授权，避免重复弹窗
                if (wx.getPrivacySetting) {
                  wx.getPrivacySetting({
                    success: (privacyRes) => {
                      if (!privacyRes.needAuthorization) {
                        that._privacyOk = true;
                        doSave();
                      } else if (wx.requirePrivacyAuthorize) {
                        wx.requirePrivacyAuthorize({
                          success() { that._privacyOk = true; doSave(); },
                          fail() { wx.previewImage({ urls: [tmpRes.tempFilePath] }); wx.showToast({ title: '长按图片可保存', icon: 'none', duration: 2500 }); }
                        });
                      } else {
                        doSave();
                      }
                    },
                    fail: () => {
                      if (wx.requirePrivacyAuthorize) {
                        wx.requirePrivacyAuthorize({
                          success() { that._privacyOk = true; doSave(); },
                          fail() { wx.previewImage({ urls: [tmpRes.tempFilePath] }); wx.showToast({ title: '长按图片可保存', icon: 'none', duration: 2500 }); }
                        });
                      } else {
                        doSave();
                      }
                    }
                  });
                } else if (wx.requirePrivacyAuthorize) {
                  wx.requirePrivacyAuthorize({
                    success() { that._privacyOk = true; doSave(); },
                    fail() { wx.previewImage({ urls: [tmpRes.tempFilePath] }); wx.showToast({ title: '长按图片可保存', icon: 'none', duration: 2500 }); }
                  });
                } else {
                  doSave();
                }
              },
              fail() {
                that.setData({ exportingImage: false });
                wx.showToast({ title: '导出失败', icon: 'none' });
              }
            });
          });
      },
      fail() {
        that.setData({ exportingImage: false });
        wx.hideLoading();
        wx.showToast({ title: '获取内容失败', icon: 'none' });
      }
    });
  },

  // ===== 上标/下标 =====
  insertSuperscript() {
    if (!this.editorCtx) return;
    this.editorCtx.format('script', 'super');
    wx.showToast({ title: '已开启上标模式，输入试试', icon: 'none', duration: 1500 });
  },

  insertSubscript() {
    if (!this.editorCtx) return;
    this.editorCtx.format('script', 'sub');
    wx.showToast({ title: '已开启下标模式，输入试试', icon: 'none', duration: 1500 });
  },

  // ===== 撤销 / 重做（快捷按钮） =====
  undoAction() {
    if (this.editorCtx) this.editorCtx.undo();
  },
  redoAction() {
    if (this.editorCtx) this.editorCtx.redo();
  },



  // ===== 护眼模式 =====
  toggleEyeCareMode() {
    const mode = !this.data.eyeCareMode;
    this.setData({ eyeCareMode: mode });
    wx.showToast({ title: mode ? '已开启护眼模式' : '已关闭护眼模式', icon: 'none', duration: 1200 });
    wx.setStorageSync('eyeCareMode', mode);
  },

  // ===== 写作统计 =====
  loadWritingStats() {
    const today = new Date();
    const todayKey = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
    const stats = wx.getStorageSync('writing_stats') || {};
    // 初始化今日统计
    if (!stats[todayKey]) stats[todayKey] = 0;
    // 计算连续天数
    let streak = 0;
    const d = new Date(today);
    while (true) {
      const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      if (stats[key] !== undefined && stats[key] > 0) { streak++; }
      else if (d.getFullYear() !== today.getFullYear() || d.getMonth() !== today.getMonth() || d.getDate() !== today.getDate()) break;
      else { /* 今天还没有数据，继续往前 */ streak = 0; break; }
      d.setDate(d.getDate() - 1);
    }
    this.setData({
      todayWordCount: stats[todayKey] || 0,
      writingStreak: streak
    });
  },

  updateTodayWordCount(count) {
    if (!count) return;
    const today = new Date();
    const todayKey = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
    const stats = wx.getStorageSync('writing_stats') || {};
    if (!stats[todayKey]) stats[todayKey] = 0;
    stats[todayKey] += count;
    wx.setStorageSync('writing_stats', stats);
    this.setData({ todayWordCount: stats[todayKey] });
    // 累计总字数（成就系统用）
    const tw = (wx.getStorageSync('total_words') || 0) + count;
    wx.setStorageSync('total_words', tw);
  },

  // ===== 图片压缩上传（选择图片时自动压缩）=====
  uploadEditorImages(files) {
    this.setData({ uploading: true });
    files.forEach(file => {
      const compressAndUpload = (filePath) => {
        wx.compressImage({
          src: filePath,
          quality: 80,
          success: (compressRes) => {
            this._doUploadImage(compressRes.tempFilePath);
          },
          fail: () => {
            // 压缩失败则用原图
            this._doUploadImage(filePath);
          }
        });
      };
      compressAndUpload(file.tempFilePath);
    });
  },

  _doUploadImage(tempFilePath) {
    const cloudPath = 'notes/' + Date.now() + '_' + Math.random().toString(36).slice(2) + '.jpg';
    wx.cloud.uploadFile({
      cloudPath: cloudPath,
      filePath: tempFilePath,
      success: res => {
        if (this.editorCtx) {
          this.editorCtx.insertImage({
            src: res.fileID,
            width: '100%',
            data: { fileID: res.fileID }
          });
        }
      },
      fail: err => console.error('上传图片失败', err),
      complete: () => {
        this.setData({ uploading: false });
      }
    });
  },

  // ===== 剪贴板智能提示 =====
  checkClipboard() {
    try {
      wx.getClipboardData({
        success: (res) => {
          const text = (res.data || '').trim();
          if (text.length > 10 && !this.data.clipboardHinted) {
            this.setData({ clipboardHinted: true });
            wx.showToast({ title: '📋 检测到剪贴板内容可粘贴', icon: 'none', duration: 2000 });
          }
        },
        fail: () => {}
      });
    } catch(e) { /* 部分环境不支持 */ }
  },

  pasteFromClipboard() {
    if (!this.editorCtx) {
      wx.showToast({ title: '编辑器未就绪', icon: 'none' });
      return;
    }
    const doPaste = () => {
      wx.getClipboardData({
        success: (res) => {
          const text = res.data || '';
          if (!text.trim()) {
            wx.showToast({ title: '剪贴板为空', icon: 'none' });
            return;
          }
          // 先关闭更多工具面板，再粘贴
          this.setData({ showMoreTools: false }, () => {
            this.editorCtx.insertText({ text: text });
            wx.showToast({ title: '已粘贴', icon: 'success' });
          });
        },
        fail: (err) => {
          console.error('[edit] 读取剪贴板失败:', err);
          this._privacyOkClipboard = false;
          wx.showModal({
            title: '无法读取剪贴板',
            content: '请在设置中允许访问剪贴板权限后重试，或手动长按编辑器选择"粘贴"',
            showCancel: false,
            confirmText: '我知道了'
          });
        }
      });
    };

    // 剪贴板已授权 → 直接粘贴
    if (this._privacyOkClipboard) { return doPaste(); }

    if (wx.getPrivacySetting) {
      wx.getPrivacySetting({
        success: (privacyRes) => {
          if (!privacyRes.needAuthorization) {
            this._privacyOkClipboard = true;
            doPaste();
          } else if (wx.requirePrivacyAuthorize) {
            wx.requirePrivacyAuthorize({
              success: function() { this._privacyOkClipboard = true; doPaste(); }.bind(this),
              fail: function() {
                wx.showModal({
                  title: '权限受限',
                  content: '剪贴板功能需要您同意隐私协议后才能使用。请在设置-关于小程序-隐私保护指引中同意相关授权。',
                  showCancel: false,
                  confirmText: '我知道了'
                });
              }
            });
          } else {
            doPaste();
          }
        },
        fail: () => { doPaste(); }
      });
    } else if (wx.requirePrivacyAuthorize) {
      wx.requirePrivacyAuthorize({
        success: function() { this._privacyOkClipboard = true; doPaste(); }.bind(this),
        fail: function() {
          wx.showModal({
            title: '权限受限',
            content: '剪贴板功能需要您同意隐私协议后才能使用。请在设置-关于小程序-隐私保护指引中同意相关授权。',
            showCancel: false,
            confirmText: '我知道了'
          });
        }
      });
    } else {
      doPaste();
    }
  },

  // ===== Markdown 一键预览 =====
  previewMarkdown() {
    if (!this.editorCtx) return;
    const that = this;
    wx.showLoading({ title: '加载预览...' });
    this.editorCtx.getContents({
      success(res) {
        const html = res.html || '';
        const text = res.text || '';
        if (!text.trim()) { wx.hideLoading(); return wx.showToast({ title: '没有内容可预览', icon: 'none' }); }
        that._resolveCloudImages(html).then(rendered => {
          // 简单的 markdown 转 富文本渲染
          rendered = that._simpleMdRender(rendered);
          wx.hideLoading();
          that.setData({ mdPreviewHtml: rendered, showMdPreview: true });
        }).catch(() => {
          wx.hideLoading();
          wx.showToast({ title: '加载图片失败', icon: 'none' });
        });
      },
      fail() { wx.hideLoading(); wx.showToast({ title: '获取内容失败', icon: 'none' }); }
    });
  },

  // 将 HTML 中的 cloud:// 图片下载到本地临时路径，避免 getTempFileURL 签名 403
  _resolveCloudImages(html) {
    const imgRegex = /<img\s([^>]*)src=["']((?:cloud:\/\/)[^"']+)["']([^>]*)\/?>/gi;
    const fileIds = [];
    const matches = [];
    let m;
    while ((m = imgRegex.exec(html)) !== null) {
      matches.push({ full: m[0], attrsBefore: m[1] || '', fid: m[2], attrsAfter: m[3] || '' });
      if (!fileIds.includes(m[2])) fileIds.push(m[2]);
    }

    if (fileIds.length === 0) return Promise.resolve(html);

    // 逐个下载云文件到本地临时目录（downloadFile 返回本地路径更可靠）
    const downloads = fileIds.map(fid => {
      return new Promise(resolve => {
        wx.cloud.downloadFile({
          fileID: fid,
          success: res => resolve({ fid, localPath: res.tempFilePath }),
          fail: () => resolve({ fid, localPath: null })
        });
      });
    });

    return Promise.all(downloads).then(results => {
      const pathMap = {};
      results.forEach(r => { if (r.localPath) pathMap[r.fid] = r.localPath; });

      let result = html;
      matches.forEach(match => {
        const local = pathMap[match.fid];
        if (local) {
          // 用正则替换第一个匹配，避免重复替换
          result = result.replace(match.full,
            '<img ' + match.attrsBefore + ' src="' + local + '" style="max-width:100%;display:block;margin:8px 0;"' + match.attrsAfter + ' />');
        }
      });
      return result;
    });
  },

  _simpleMdRender(html) {
    let r = html;
    // 独立段落的粗体 → h1 大标题
    r = r.replace(/<p><strong>([^<]+)<\/strong><\/p>/g, '<div style="font-size:22px;font-weight:bold;color:#222;margin:16px 0 10px;">$1</div>');
    // 粗体
    r = r.replace(/<strong>([^<]+)<\/strong>/g, '<strong style="color:#333;">$1</strong>');
    // 斜体
    r = r.replace(/<em>([^<]+)<\/em>/g, '<em style="color:#666;font-style:italic;">$1</em>');
    // 分割线
    r = r.replace(/<hr\/?>/g, '<hr style="border:none;border-top:1px solid #e5e5e5;margin:16px 0;" />');
    // 列表项
    r = r.replace(/<li[^>]*>([\s\S]*?)<\/li>/g, '<div style="font-size:15px;color:#555;line-height:1.8;padding:4px 0 4px 12px;">• $1</div>');
    // 段落
    r = r.replace(/<p>([\s\S]*?)<\/p>/g, '<div style="font-size:15px;color:#444;line-height:1.9;margin:8px 0;">$1</div>');
    return r;
  },

  closeMdPreview() {
    this.setData({ showMdPreview: false });
  },

  // ===== 🌙 深色模式切换 =====
  toggleDarkMode() {
    const newTheme = this.data.theme === 'dark' ? 'light' : 'dark';
    this.setData({ theme: newTheme });
    app.globalData.theme = newTheme;
    wx.setStorageSync('theme', newTheme);
    wx.showToast({ title: newTheme === 'dark' ? '🌙 已切换暗色模式' : '☀️ 已切换亮色模式', icon: 'none', duration: 1200 });
  },

  // ===== 📋 导出纯文本 =====
  exportAsText() {
    if (!this.editorCtx) return;
    this.setData({ exportingText: true });
    this.editorCtx.getContents({
      success: (res) => {
        const text = (res.text || '').trim();
        this.setData({ exportingText: false });
        if (!text) return wx.showToast({ title: '没有可导出的内容', icon: 'none' });

        const title = (this.data.title || '未命名笔记').trim();
        const fullText = title + '\n\n' + text;

        wx.showActionSheet({
          itemList: ['复制到剪贴板', '分享给好友'],
          success: (actRes) => {
            if (actRes.tapIndex === 0) {
              this._copyToClipboard(fullText);
            } else {
              // 分享文本
              this._copyToClipboard(fullText, '已复制，可粘贴到聊天');
            }
          },
          fail: () => this.setData({ exportingText: false })
        });
      },
      fail: () => {
        this.setData({ exportingText: false });
        wx.showToast({ title: '获取内容失败', icon: 'none' });
      }
    });
  },

  // 复制到剪贴板（带大小检查和降级处理）
  _copyToClipboard(text, successMsg) {
    const msg = successMsg || '已复制到剪贴板';
    // 微信剪贴板限制约 200KB，超过则截取前 150KB
    const MAX_SIZE = 150 * 1024;
    let data = text;
    if (text.length > MAX_SIZE) {
      data = text.slice(0, MAX_SIZE) + '\n\n--- 内容过长，仅复制了部分 ---';
    }
    const doCopy = () => {
      wx.setClipboardData({
        data: data,
        success: () => wx.showToast({ title: msg, icon: 'success' }),
        fail: (err) => {
          console.error('[edit] 剪贴板失败:', err);
          wx.showModal({
            title: '复制失败',
            content: '内容较大，是否保存为文件后分享？',
            confirmText: '保存文件',
            success: (m) => {
              if (m.confirm) this._saveTextFile(text);
            }
          });
        }
      });
    };

    // 剪贴板已授权 → 直接复制
    if (this._privacyOkClipboard) { return doCopy(); }

    // 检查隐私授权状态
    if (wx.getPrivacySetting) {
      wx.getPrivacySetting({
        success: (privacyRes) => {
          if (!privacyRes.needAuthorization) {
            this._privacyOkClipboard = true;
            doCopy();
          } else if (wx.requirePrivacyAuthorize) {
            wx.requirePrivacyAuthorize({
              success: function() { this._privacyOkClipboard = true; doCopy(); }.bind(this),
              fail: function() {
                wx.showModal({
                  title: '权限受限',
                  content: '复制功能需要您同意隐私协议后才能使用。请在设置-关于小程序-隐私保护指引中同意相关授权。',
                  showCancel: false,
                  confirmText: '我知道了'
                });
              }
            });
          } else {
            doCopy();
          }
        },
        fail: () => { doCopy(); }
      });
    } else if (wx.requirePrivacyAuthorize) {
      wx.requirePrivacyAuthorize({
        success: function() { this._privacyOkClipboard = true; doCopy(); }.bind(this),
        fail: function() {
          wx.showModal({
            title: '权限受限',
            content: '复制功能需要您同意隐私协议后才能使用。请在设置-关于小程序-隐私保护指引中同意相关授权。',
            showCancel: false,
            confirmText: '我知道了'
          });
        }
      });
    } else {
      doCopy();
    }
  },

  // 将文本保存为 .txt 文件（剪贴板降级方案）
  _saveTextFile(text) {
    const fs = wx.getFileSystemManager();
    const filePath = `${wx.env.USER_DATA_PATH}/note_export_${Date.now()}.txt`;
    try {
      fs.writeFileSync(filePath, text, 'utf8');
      wx.shareFileMessage({
        filePath: filePath,
        fileName: '笔记导出.txt',
        success: () => wx.showToast({ title: '分享成功', icon: 'success' }),
        fail: () => {
          // shareFileMessage 也失败 → 用 openDocument
          wx.openDocument({
            filePath: filePath,
            fileType: 'txt',
            success: () => wx.showToast({ title: '可从右上角菜单转发', icon: 'none', duration: 2500 }),
            fail: () => wx.showToast({ title: '导出失败', icon: 'none' })
          });
        }
      });
    } catch (e) {
      wx.showToast({ title: '保存文件失败', icon: 'none' });
    }
  },

  // ===== ✍️ 写作灵感 =====
  togglePromptPanel() {
    const show = !this.data.showPromptPanel;
    if (show) {
      // 随机选一个灵感
      const prompts = this.data.writingPrompts;
      const random = prompts[Math.floor(Math.random() * prompts.length)];
      this.setData({ showPromptPanel: true, currentPrompt: random });
    } else {
      this.setData({ showPromptPanel: false });
    }
  },

  showRandomPrompt() {
    const prompts = this.data.writingPrompts;
    let current = this.data.currentPrompt;
    let next;
    do {
      next = prompts[Math.floor(Math.random() * prompts.length)];
    } while (next === current && prompts.length > 1);
    this.setData({ currentPrompt: next });
  },

  insertPrompt() {
    const prompt = this.data.currentPrompt;
    if (!prompt) return;
    if (this.editorCtx) {
      this.editorCtx.insertText({ text: prompt + '\n\n' });
    }
    this.setData({ showPromptPanel: false });
    wx.showToast({ title: '灵感已插入，开始写作吧 ✨', icon: 'none' });
  },

  // ===== 💾 保存状态指示 =====
  _setSaveStatus(status) {
    this.setData({ saveStatus: status });
    if (this.data._saveStatusTimer) clearTimeout(this.data._saveStatusTimer);
    if (status === 'saved') {
      this.data._saveStatusTimer = setTimeout(() => {
        this.setData({ saveStatus: '' });
      }, 3000);
    }
  },










  // ===== 📤 分享 & 保存为图片 =====
  async shareNoteCard() {
    wx.showLoading({ title: '生成分享卡片...' });
    try {
      const { title, content, category, tags, createdAtText } = this.data;
      const plainText = content ? content.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim() : '';
      const note = { title, content: plainText, category, tags, createdAt: createdAtText };
      this.data._shareTempPath = await generateShareCard(note, 'note');
      wx.hideLoading();
      wx.showToast({ title: '✓ 点击右上角 ... 分享', icon: 'none', duration: 2500 });
    } catch (e) {
      wx.hideLoading();
      wx.showToast({ title: '生成卡片失败', icon: 'none' });
    }
  },

  async saveShareCard() {
    if (this.data._shareTempPath) {
      saveToAlbum(this.data._shareTempPath).catch(() => {});
      this.data._shareTempPath = null;
    } else {
      wx.showLoading({ title: '生成图片中...' });
      try {
        const { title, content, category, tags, createdAtText } = this.data;
        const plainText = content ? content.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim() : '';
        const note = { title, content: plainText, category, tags, createdAt: createdAtText };
        const tempPath = await generateShareCard(note, 'note');
        wx.hideLoading();
        if (tempPath) saveToAlbum(tempPath).catch(() => {});
      } catch (e) {
        wx.hideLoading();
        wx.showToast({ title: '生成图片失败', icon: 'none' });
      }
    }
  },

  onShareAppMessage() {
    // 如果有待发送的公开分享，生成公开分享卡片
    const pendingShareId = this.data._pendingPublicShareId;
    if (pendingShareId) {
      this.setData({ _pendingPublicShareId: '' });
      return {
        title: (this.data.title || '分享笔记') + ' - 奔云笔',
        path: `/pages/publicNote/publicNote?shareId=${pendingShareId}`
      };
    }

    // 如果有已生成的卡片，直接使用
    if (this.data._shareTempPath) {
      const tempPath = this.data._shareTempPath;
      this.data._shareTempPath = null;
      return {
        title: (this.data.title || '我的笔记') + ' - 奔云笔',
        path: `/pages/note/edit?id=${this.data.noteId || ''}&title=${encodeURIComponent(this.data.title || '')}`,
        imageUrl: tempPath
      };
    }
    // 否则实时生成
    const { title, content, category, tags, createdAtText } = this.data;
    const plainText = content ? content.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim() : '';
    const note = { title, content: plainText, category, tags, createdAt: createdAtText };
    return generateShareCard(note, 'note').then(tempPath => ({
      title: (title || '我的笔记') + ' - 奔云笔',
      path: `/pages/note/edit?id=${this.data.noteId || ''}&title=${encodeURIComponent(title || '')}`,
      imageUrl: tempPath
    })).catch(() => ({
      title: (title || '我的笔记') + ' - 奔云笔',
      path: '/pages/note/list'
    }));
  },

  onUnload() {
    this.stopTimer();
    if (this.data._saveStatusTimer) clearTimeout(this.data._saveStatusTimer);
    if (this._hwSaveTimer) clearTimeout(this._hwSaveTimer);
    if (this._linkTimer) clearTimeout(this._linkTimer);
    // ★ 清理 Canvas 内存：防止持续内存泄漏
    this._hwCtx = null;
    this._hwCanvas = null;
    this._hwOffCtx = null;
    this._hwOffCanvas = null;
    this._hwHistory = null;
    this._hwActivePts = null;
    this._hwSavedSnapshot = null;
    this._hwCanvasRect = null;
    this.editorCtx = null;
    this._drawing = false;
    this._hwClosing = true;
  },

  // ===== 笔记批注 =====
  // 批注数据结构: annotations: [{ id, text, range/position, createdAt }]
  async addAnnotation() {
    const noteId = this.data.noteId;
    if (!noteId) {
      wx.showToast({ title: '请先保存笔记再添加批注', icon: 'none' });
      return;
    }
    
    wx.showModal({
      title: '添加批注',
      editable: true,
      placeholderText: '输入批注内容...',
      success: async (res) => {
        if (!res.confirm || !res.content || !res.content.trim()) return;
        
        const annotation = {
          id: 'ann_' + Date.now(),
          text: res.content.trim(),
          createdAt: dateUtil.localDateTimeStr(new Date())
        };
        
        try {
          const db = wx.cloud.database();
          const current = await db.collection('notes').doc(noteId).get();
          const annotations = current.data.annotations || [];
          annotations.push(annotation);
          
          await db.collection('notes').doc(noteId).update({ data: { annotations, updatedAt: db.serverDate() } });
          
          // 更新本地
          this.setData({ annotations });
          wx.showToast({ title: '批注已添加', icon: 'success' });
        } catch (e) {
          console.error('添加批注失败:', e);
          wx.showToast({ title: '添加失败', icon: 'none' });
        }
      }
    });
  },

  // 删除批注
  async deleteAnnotation(e) {
    const annId = e.currentTarget.dataset.annid;
    const noteId = this.data.noteId;
    if (!noteId) return;
    
    wx.showModal({
      title: '删除批注',
      content: '确定删除这条批注吗？',
      confirmColor: '#E74C3C',
      success: async (res) => {
        if (!res.confirm) return;
        try {
          const db = wx.cloud.database();
          const current = await db.collection('notes').doc(noteId).get();
          const annotations = (current.data.annotations || []).filter(a => a.id !== annId);
          await db.collection('notes').doc(noteId).update({ data: { annotations, updatedAt: db.serverDate() } });
          this.setData({ annotations });
          wx.showToast({ title: '已删除', icon: 'success' });
        } catch (e) {
          wx.showToast({ title: '操作失败', icon: 'none' });
        }
      }
    });
  },

  // 加载批注（onLoad时调用）
  async loadAnnotations() {
    const noteId = this.data.noteId;
    if (!noteId) return;
    try {
      const db = wx.cloud.database();
      const res = await db.collection('notes').doc(noteId).field({ annotations: true }).get();
      this.setData({ annotations: res.data.annotations || [] });
    } catch (e) { /* 忽略 */ }
  },

  // ===== 公开分享 =====
  async createPublicShare() {
    const noteId = this.data.noteId;
    if (!noteId) {
      wx.showToast({ title: '请先保存笔记', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '创建分享...' });
    try {
      const res = await wx.cloud.callFunction({
        name: 'publicShare',
        data: { action: 'create', noteId }
      });
      
      wx.hideLoading();
      
      if (res.result && res.result.success) {
        // 存储分享ID，用于 onShareAppMessage 生成公开分享卡片
        this.setData({ _pendingPublicShareId: res.result.shareId });
        wx.showModal({
          title: '✓ 分享链接已创建',
          content: '请点击右上角「...」→「转发」，将笔记以小程序卡片形式发给好友，任何人打开卡片即可查看。',
          showCancel: false,
          confirmText: '去转发'
        });
      } else {
        wx.showToast({ title: res.result.error || '创建失败', icon: 'none' });
      }
    } catch (e) {
      wx.hideLoading();
      wx.showToast({ title: '操作失败', icon: 'none' });
    }
  },


});
