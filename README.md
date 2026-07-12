# 奔云笔 - 微信小程序

> 一个简洁高效的笔记+待办管理微信小程序

## 功能

- 🔐 **微信登录** - 一键登录，安全便捷
- 📝 **笔记管理** - 创建、编辑、删除笔记，显示创建/修改时间
- ✅ **待办清单** - 待办事项管理，支持设置截止时间
- 🔔 **到期提醒** - 待办到期时通过微信订阅消息推送通知
- 👤 **个人中心** - 数据统计、用户信息管理

## 技术栈

- 微信小程序原生框架
- 微信云开发（云数据库 + 云函数 + 定时触发器）
- 微信订阅消息

## 快速开始

详细设置步骤请查看 → [设置指南.md](./设置指南.md)

## 上架前检查清单

- [x] 替换 `app.js` 中的云环境ID为你自己的（当前：cloudbase-d6g1fih504c33822f）
- [x] 在微信公众平台申请订阅消息模板并填入代码
- [x] 确认 `project.config.json` 中的 `appid` 为你的小程序AppID（当前：wx0b5705f049d5d6b8）
- [x] 确认 TabBar 图标为原创生成，无版权风险
- [ ] （可选）如需TTS功能，按 `cloudfunctions/speechSynth/index.js` 顶部说明配置

## 许可证

本项目采用 [MIT License](LICENSE)。

云函数 `sendReminder` 和 `userLogin` 额外适用 [ISC License](https://opensource.org/licenses/ISC)。

## 版权

Copyright (c) 2025 奔云笔 (BenYunBi)
