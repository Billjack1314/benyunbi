const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

// 免费额度限制（微信云开发基础版）
const QUOTA = {
  databaseMB: 2048,    // 2GB 数据库存储
  storageMB: 5120,     // 5GB 文件存储
};

exports.main = async (event, context) => {
  try {
    const [notesCount, todosCount] = await Promise.all([
      db.collection('notes').count(),
      db.collection('todos').count(),
    ]);

    // 估算数据库占用（每条记录约 2KB）
    const estimatedDBMB = ((notesCount.total + todosCount.total) * 2) / 1024;

    // 存储容量需通过环境信息 API 获取
    // 此处用估算值 + 提示用户
    return {
      success: true,
      database: {
        usedMB: Math.round(estimatedDBMB * 100) / 100,
        limitMB: QUOTA.databaseMB,
        usedPercent: Math.round((estimatedDBMB / QUOTA.databaseMB) * 10000) / 100,
        notesCount: notesCount.total,
        todosCount: todosCount.total,
      },
      storage: {
        usedMB: 0, // 客户端自行统计本地已知文件大小
        limitMB: QUOTA.storageMB,
        usedPercent: 0,
      },
      isLowDatabase: estimatedDBMB > QUOTA.databaseMB * 0.8,
      isLowStorage: false,
    };
  } catch (err) {
    return { success: false, error: err.message };
  }
};
