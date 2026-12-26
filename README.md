# Base Vue3

用于移动 H5 和固定比例活动大屏的 Vue 3 模板。

## 创建项目

```sh
npx create-base-vue
```

按提示选择移动端或 PC 固定画布。PC 模式使用实际设计稿宽高。按 [脚手架说明](https://github.com/yulin96/create-base-vue) 选择本地生成或推送。直接运行模板时，Node 和 pnpm 版本以 [package.json](package.json) 为准。

```sh
pnpm install
pnpm dev
```

## 脚手架同步维护

[生成器](https://github.com/yulin96/create-base-vue) 设置包名和移动端/PC 适配，保留模板的 `.env`。生成时按端别选择根指令、设计规范、PC 互动及 Electron 统计章节。修改这些章节、模板路径或适配配置后，用脚手架的 `pnpm test` 对本地模板提交验证两种产物。

## 配置和发布

[Vite 环境变量](.env) 配置业务接口、MM 服务地址、缓存、分享和上传目录。开发环境差异放在 [.env.development](.env.development)。平台服务配置位于 [src/config/services.ts](src/config/services.ts)。

从「H5管理」复制活动的 8 位项目编号，填入 `.env` 的 `VITE_APP_H5_PROJECT_ID`。构建时自动从 MM 读取标题、图标和分享资料，写入 `index.html`。读取失败会停止构建。编号留空时沿用本地标题和分享配置，关闭自动统计。

页面部署到活动登记的 HTTPS 网址后，每次打开会重新获取标题、图标和微信分享资料，并在「统计 → 访问量」下记录 PV（浏览量）和 UV（独立访客数）。修改分享资料后，MM 会自动比对并更新正式首页的分享区域。旧页面需用新版模板发布一次才能启用同步。[分享与计数规则](src/api/README.md#h5-分享与访问量)

`VITE_*` 会暴露给客户端。通过进程环境传入 OSS/FTP 账号和密钥。测试上传只切换上传目录，测试后端地址按业务单独配置。OSS 接入域名和交付给用户的资源域名可以不同。

`pnpm build` 运行类型检查和普通构建，`pnpm build:only` 仅构建。`pnpm build:deploy:test` 和 `pnpm build:deploy` 先执行 `pnpm check`，通过后按对应环境构建并上传。

访问部署目录内的 `clear.html` 会清除当前源的全部 localStorage，包括同源其他项目。

## 开发检查

`pnpm check` 并行执行 `pnpm type-check` 和 `pnpm lint`。用 `sh .codex/review.sh` 启动只读 Codex 会话。推送、强制清理及上传入口的命令审批见 [项目规则](.codex/rules/project.rules)。

## PC 互动项目

- 外层视口居中，业务画布使用生成时指定的设计稿宽高。沿用根字号整体等比缩放，视口比例不同时默认完整显示并留白。长列表在画布内局部滚动。
- 使用 Electron 时复用客户端 F12，只声明当前业务需要现场调整的字段及其类型和默认值。 [配置说明](src/utils/platform/electronConfig.md) · [串口设备](src/utils/platform/electronSerial.md)
- Electron 拍照直接使用 `getUserMedia` 返回的视频流，美颜跟随客户端 F12「相机设置」。
- 多窗口通过 `sendToScreen` 投递消息，需要确认执行结果时由接收方回执。`onScreenMessage` 返回的取消函数在卸载时调用。
- 单次连续互动优先在 `App.vue` 用业务状态切换视图，可移除未使用的 Vue Router。需要独立 URL、浏览器前进后退或通过链接恢复指定页面时，保留 Vue Router。
- 默认每轮实际开始时记一次「开始」。有打印时，客户端确认提交成功后记一次「打印」。按需添加备注。 [统计接入](src/api/README.md)
- 打印和统计默认静默。统计发出后继续业务流程，失败时不弹提示、不打日志、不自动重试。客户端缺少接口或调用失败时释放业务锁，仅在打印提交成功后执行成功分支。实际纸张方向和静默打印在目标设备验收。

## 接入参考

- [界面设计](DESIGN.md)
- [开关和互动统计](src/api/README.md)
- [通用实时消息](src/api/README.md#通用实时消息)
- [折叠屏模拟尺寸与实测来源](折叠屏适配参考.md)
