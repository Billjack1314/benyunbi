// app.js
App({
  onLaunch: function (options) {
    // 初始化云开发
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
    } else {
      wx.cloud.init({
        env: 'cloudbase-d6g1fih504c33822f',
        traceUser: false, // 关闭 traceUser 以消除 getSystemInfoSync 弃用警告
      });
    }

    // 处理从其他 App 分享进入的网页链接
    this.handleSharedWebClip(options);

    // 隐私协议处理（基础库 2.32.3+ 支持）
    this.initPrivacy();

    // 读取主题设置（支持跟随系统自动切换）
    this.loadTheme();

    // 检查登录状态
    this.checkLoginStatus();

  },

  globalData: {
    userInfo: null,
    isLogin: false,
    openid: '',
    theme: 'light', // light | dark | auto
    pendingClip: null // 待保存的网页剪藏数据（从分享进入时）
  },

  // 初始化隐私协议
  initPrivacy() {
    // 不再注册 onNeedPrivacyAuthorization 全局回调
    // 隐私授权由各页面自行通过 open-type="agreePrivacyAuthorization" 按钮处理
    // 这样避免与 chooseAvatar 等 API 产生 buttonId 冲突

    // 首次启动，告知用户隐私保护（实际授权由页面的 agreePrivacyAuthorization 按钮触发）
    if (wx.getPrivacySetting) {
      wx.getPrivacySetting({
        success: (res) => {
          if (res.needAuthorization) {
            wx.showModal({
              title: '隐私保护提示',
              content: '欢迎使用奔云笔！\n\n为了给您提供完整的使用体验，我们需要收集以下信息：\n• openid（身份标识）\n• 微信昵称与头像\n• 相机（拍摄照片/视频）\n• 相册读写（选择图片/视频、保存卡片）\n• 剪贴板读写（复制/粘贴笔记）\n\n所有数据仅存储于微信云开发平台，仅供您本人访问。\n\n使用相关功能时会自动弹出授权请求。',
              showCancel: false,
              confirmText: '我知道了'
            });
          }
        },
        fail: () => {}
      });
    }
  },

  // 加载主题设置
  loadTheme() {
    const savedTheme = wx.getStorageSync('theme') || 'auto';
    this.globalData.theme = savedTheme;
    
    if (savedTheme === 'auto') {
      // 跟随系统：根据当前时间判断日间/夜间模式（6:00-18:00 为日间）
      const hour = new Date().getHours();
      const isDaytime = hour >= 6 && hour < 18;
      this.applyTheme(isDaytime ? 'light' : 'dark');
      
      // 同时监听系统主题变化（基础库 2.9.0+）
      if (wx.onThemeChange) {
        wx.onThemeChange((res) => {
          this.applyTheme(res.theme);
        });
      }
    } else {
      this.applyTheme(savedTheme);
    }
  },

  // 切换主题
  switchTheme() {
    const current = this.globalData.theme;
    const newTheme = current === 'light' ? 'dark' : (current === 'dark' ? 'auto' : 'light');
    this.globalData.theme = newTheme;
    wx.setStorageSync('theme', newTheme);
    this.applyTheme(newTheme === 'auto' ? 'light' : newTheme);
    return newTheme;
  },

  // 应用主题
  applyTheme(theme) {
    // 设置页面背景
    const bgColor = theme === 'dark' ? '#1a1a2e' : '#f5f5f5';
    const navColor = theme === 'dark' ? '#16213e' : '#2D8B7A';

    wx.setBackgroundColor({
      backgroundColor: bgColor,
      backgroundColorTop: navColor,
      backgroundColorBottom: bgColor
    });

    wx.setNavigationBarColor({
      frontColor: '#ffffff',
      backgroundColor: navColor
    });
  },

  // 检查登录状态
  checkLoginStatus() {
    const openid = wx.getStorageSync('openid');
    if (openid) {
      this.globalData.openid = openid;
      this.globalData.userInfo = wx.getStorageSync('userInfo') || { nickName: '微信用户', avatarUrl: '' };
      this.globalData.isLogin = true;
    }
  },

  // 微信登录
  wxLogin() {
    // 如果已登录，直接返回现有信息
    const existingOpenid = wx.getStorageSync('openid');
    if (existingOpenid) {
      const existingInfo = wx.getStorageSync('userInfo') || { nickName: '微信用户', avatarUrl: '' };
      this.globalData.openid = existingOpenid;
      this.globalData.userInfo = existingInfo;
      this.globalData.isLogin = true;
      return Promise.resolve(existingInfo);
    }

    return new Promise((resolve, reject) => {
      // 先检查云开发是否初始化
      if (!wx.cloud) {
        reject(new Error('云开发未初始化，请检查基础库版本'));
        return;
      }

      wx.cloud.callFunction({
        name: 'userLogin',
        success: res => {
          console.log('userLogin 返回:', res.result);
          if (!res.result || !res.result.openid) {
            console.error('云函数未返回openid', res.result);
            reject(new Error('云函数返回数据异常'));
            return;
          }
          const { openid } = res.result;
          this.globalData.openid = openid;
          this.globalData.isLogin = true;
          wx.setStorageSync('openid', openid);

          const savedInfo = wx.getStorageSync('userInfo');
          if (savedInfo) {
            this.globalData.userInfo = savedInfo;
            resolve(savedInfo);
            return;
          }

          const userInfo = {
            nickName: '微信用户',
            avatarUrl: ''
          };
          this.globalData.userInfo = userInfo;
          wx.setStorageSync('userInfo', userInfo);
          
          this.saveUserToDB(openid, userInfo);
          resolve(userInfo);
        },
        fail: err => {
          console.error('调用 userLogin 云函数失败:', err);
          let msg = '网络错误';
          if (err.errMsg) {
            if (err.errMsg.indexOf('cloud function') !== -1 || err.errMsg.indexOf('-1') !== -1) {
              msg = '云函数未部署或网络异常';
            } else if (err.errMsg.indexOf('permission') !== -1) {
              msg = '权限不足';
            } else {
              msg = err.errMsg;
            }
          }
          reject(new Error(msg));
        }
      });
    });
  },

  // 保存用户到数据库
  saveUserToDB(openid, userInfo) {
    const db = wx.cloud.database();
    db.collection('users').where({
      _openid: openid
    }).get().then(res => {
      if (res.data.length === 0) {
        db.collection('users').add({
          data: {
            nickName: userInfo.nickName,
            avatarUrl: userInfo.avatarUrl,
            createdAt: db.serverDate(),
            updatedAt: db.serverDate()
          }
        });
      } else {
        db.collection('users').doc(res.data[0]._id).update({
          data: {
            nickName: userInfo.nickName,
            avatarUrl: userInfo.avatarUrl,
            updatedAt: db.serverDate()
          }
        });
      }
    });
  },

  // 处理从其他 App 分享进入的网页链接（网页剪藏）
  handleSharedWebClip(options) {
    if (!options) return;
    
    console.log('[app] handleSharedWebClip options:', JSON.stringify(options));

    let clipData = null;

    // 方式1：通过 referrerInfo.extraData 获取分享数据
    if (options.referrerInfo && options.referrerInfo.extraData) {
      const extra = options.referrerInfo.extraData;
      clipData = {
        url: extra.webUrl || extra.url || extra.link || '',
        title: extra.webTitle || extra.title || '',
        source: 'share'
      };
      console.log('[app] 从 referrerInfo.extraData 获取到:', JSON.stringify(clipData));
    }

    // 方式2：通过 query 参数获取（部分场景下 URL 在 query 中）
    if ((!clipData || !clipData.url) && options.query && options.query.url) {
      clipData = {
        url: decodeURIComponent(options.query.url),
        title: options.query.title ? decodeURIComponent(options.query.title) : '',
        source: 'share'
      };
      console.log('[app] 从 query 参数获取到:', JSON.stringify(clipData));
    }

    // 方式3：通过 path 中的参数
    if ((!clipData || !clipData.url) && options.path) {
      const urlMatch = options.path.match(/[?&]url=([^&]*)/);
      const titleMatch = options.path.match(/[?&]title=([^&]*)/);
      if (urlMatch) {
        clipData = {
          url: decodeURIComponent(urlMatch[1]),
          title: titleMatch ? decodeURIComponent(titleMatch[1]) : '',
          source: 'share'
        };
        console.log('[app] 从 path 获取到:', JSON.stringify(clipData));
      }
    }

    // 如果获取到了有效链接，缓存起来供 receiveShare 页面使用
    if (clipData && clipData.url && this.isValidUrl(clipData.url)) {
      // URL 长度上限防止异常数据
      if (clipData.url.length > 2048) {
        console.warn('[app] URL 过长，已忽略:', clipData.url.length);
        return;
      }
      // 标题长度截断
      if (clipData.title && clipData.title.length > 500) {
        clipData.title = clipData.title.slice(0, 500);
      }
      this.globalData.pendingClip = clipData;
      
      // 延迟跳转到接收分享页面，等初始化完成
      setTimeout(() => {
        wx.showToast({ title: '正在接收分享...', icon: 'loading', duration: 1500 });
      }, 500);
      setTimeout(() => {
        wx.navigateTo({ url: '/pages/receiveShare/receiveShare' });
      }, 1200);
    }
  },

  // 校验是否为有效URL（兼容无协议头）
  isValidUrl(str) {
    if (!str || typeof str !== 'string') return false;
    let s = str.trim();
    if (!/^https?:\/\//i.test(s)) {
      s = 'https://' + s;
    }
    return /^https?:\/\/[^\s/$.?#]+\.[^\s]+$/i.test(s);
  }
});
