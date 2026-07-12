# 数据库初始化

在微信开发者工具中，打开「云开发」控制台，进入「数据库」，手动创建以下3个集合：

## 1. users 集合（用户表）
无需手动创建字段，添加数据时自动生成。
权限设置：仅创建者可读写

## 2. notes 集合（笔记表）
字段说明：
- _id: 自动生成
- _openid: 自动关联用户（无需手动设置）
- title: string - 笔记标题
- content: string - 笔记正文
- createdAt: Date - 创建时间
- updatedAt: Date - 更新时间

权限设置：仅创建者可读写

## 3. todos 集合（待办表）
字段说明：
- _id: 自动生成
- _openid: 自动关联用户（无需手动设置）
- title: string - 待办标题
- deadline: Date - 截止时间
- completed: Boolean - 是否完成（默认 false）
- reminded: Boolean - 是否已推送提醒（默认 false）
- createdAt: Date - 创建时间
- updatedAt: Date - 更新时间

权限设置：仅创建者可读写
