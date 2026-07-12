const cloud = require('wx-server-sdk');
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();

/**
 * 创建数据库索引，解决控制台中的索引优化建议
 * 在微信开发者工具中右键此云函数 → 上传并部署 → 云端测试运行
 */
exports.main = async (event, context) => {
  const results = [];
  const collectionsCreated = [];

  // ===== 1. 确保集合存在 =====
  const requiredCollections = ['goals', 'moods', 'webclips'];
  for (const colName of requiredCollections) {
    try {
      await db.createCollection(colName);
      collectionsCreated.push(colName);
      console.log(`[集合创建] ${colName}`);
    } catch (e) {
      // 集合已存在时会报错，忽略
      if (!String(e.errMsg || '').includes('already exist')) {
        console.log(`[集合] ${colName} 已存在或创建失败:`, e.errMsg || e.message);
      }
    }
  }

  // ===== 2. 创建索引 =====
  const indexes = [
    {
      collection: 'todos',
      keys: { _openid: 1, createdAt: -1 },
      name: 'idx_openid_createdAt_desc',
      desc: '待办列表查询（按创建时间倒序）'
    },
    {
      collection: 'todos',
      keys: { _openid: 1, createdAt: 1 },
      name: 'idx_openid_createdAt_asc',
      desc: '按创建时间范围统计（本周/本月计数）'
    },
    {
      collection: 'todos',
      keys: { completed: 1, _openid: 1, updatedAt: 1 },
      name: 'idx_completed_openid_updatedAt',
      desc: '已完成待办统计 + 按完成时间范围计数'
    },
    {
      collection: 'todos',
      keys: { _openid: 1, deadline: 1 },
      name: 'idx_openid_deadline',
      desc: '日历视图按截止日期查询'
    },
    {
      collection: 'goals',
      keys: { openid: 1, isPinned: -1, createdAt: -1 },
      name: 'idx_goals_openid_pinned_createdAt',
      desc: '目标列表查询（按置顶+创建时间）'
    },
    {
      collection: 'goals',
      keys: { openid: 1, status: 1 },
      name: 'idx_goals_openid_status',
      desc: '目标按状态查询'
    },
    {
      collection: 'moods',
      keys: { _openid: 1, date: 1 },
      name: 'idx_moods_openid_date',
      desc: '心情记录：按用户+日期查询'
    },
    {
      collection: 'moods',
      keys: { _openid: 1, date: -1 },
      name: 'idx_moods_openid_date_desc',
      desc: '心情记录：按日期倒序查询'
    },
    {
      collection: 'webclips',
      keys: { _openid: 1, createdAt: -1 },
      name: 'idx_webclips_openid_createdAt_desc',
      desc: '网页剪藏：按用户+创建时间倒序查询'
    },
    {
      collection: 'webclips',
      keys: { _openid: 1, read: 1, createdAt: -1 },
      name: 'idx_webclips_openid_read_createdAt',
      desc: '网页剪藏：按已读状态筛选'
    }
  ];

  for (const idx of indexes) {
    try {
      // 先删除同名旧索引（如果存在）
      try {
        await db.collection(idx.collection).collection.dropIndex(idx.name);
        console.log(`[删除旧索引] ${idx.name}`);
      } catch (e) {
        // 索引不存在，忽略
      }

      await db.collection(idx.collection).createIndex({
        keys: idx.keys,
        name: idx.name
      });
      results.push({ name: idx.name, desc: idx.desc, status: 'success' });
      console.log(`[创建成功] ${idx.name}: ${idx.desc}`);
    } catch (err) {
      // 索引已存在也会报错，视为成功
      if (err.errCode === -1 && err.errMsg.includes('already exists')) {
        results.push({ name: idx.name, desc: idx.desc, status: 'already_exists' });
        console.log(`[已存在] ${idx.name}`);
      } else {
        results.push({ name: idx.name, desc: idx.desc, status: 'failed', error: err.errMsg || err.message });
        console.error(`[失败] ${idx.name}:`, err);
      }
    }
  }

  // 列出原有索引（可选清理）
  try {
    const existingIndexes = await db.collection('todos').collection.getIndexes();
    const existingNew = existingIndexes.indexes.filter(i => i.key && i.key._openid !== undefined);
    const redundantIdx = existingNew.find(i => 
      Object.keys(i.key).length === 1 && i.key._openid === 1
    );
    if (redundantIdx) {
      console.log(`[提示] 存在可清理的冗余索引: ${redundantIdx.name}，新索引创建后可在控制台手动删除`);
    }
  } catch (e) {
    console.log('获取已有索引列表失败:', e.message);
  }

  return { total: indexes.length, results, collectionsCreated };
};
