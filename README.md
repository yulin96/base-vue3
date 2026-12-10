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

[生成器](https://github.com/yulin96/create-base-vue) 设置项目名、环境变量和移动端/PC 适配。生成时按端别选择根指令、设计规范、PC 互动及 Electron 统计章节。修改这些章节、模板路径或适配配置后，用脚手架的 `pnpm test` 对本地模板提交验证两种产物。

## 配置和发布

[Vite 环境变量](.env) 配置业务接口、MM 服务地址、缓存、分享和上传目录。开发环境差异放在 [.env.development](.env.development)。平台服务配置位于 [src/config/services.ts](src/config/services.ts)。

`VITE_*` 会暴露给客户端。通过进程环境传入 OSS/FTP 账号和密钥。测试上传只切换上传目录，测试后端地址按业务单独配置。OSS 接入域名和交付给用户的资源域名可以不同。

`pnpm build` 运行类型检查和普通构建，`pnpm build:only` 仅构建。`pnpm build:deploy:test` 和 `pnpm build:deploy` 先执行 `pnpm check`，通过后按对应环境构建并上传。

访问部署目录内的 `clear.html` 会清除当前源的全部 localStorage，包括同源其他项目。

## 开发检查

`pnpm check` 执行类型、代码和回归检查。用 `sh .codex/review.sh` 启动只读 Codex 会话。推送、强制清理及上传入口的命令审批见 [项目规则](.codex/rules/project.rules)。

## 摄像头拍照

H5 和 PC 项目需要摄像头拍照时，默认用 [`startBeautyCamera`](src/utils/platform/beautyCamera.ts) 实时美颜预览并拍摄。声网 SDK 在打开相机时按需加载，美颜在本地处理。通过 HTTPS 或 localhost 打开页面，并允许访问摄像头。

给预览准备一个有尺寸的空 `<div>`，点击开启相机时调用下列入口。`capture()` 返回处理后画面的 JPEG `Blob`。

```ts
import { startBeautyCamera } from '@/utils/platform/beautyCamera'

const controller = new AbortController()
const camera = await startBeautyCamera(previewElement, { signal: controller.signal })

// 在拍照按钮的点击处理里调用，countdown 是用于显示倒计时的 Vue ref。
try {
  const photo = await camera.capture((seconds) => (countdown.value = seconds))
  // 使用 photo 继续业务流程。
} finally {
  countdown.value = 0
}
```

传入回调时立即显示 `3`，每秒更新至 `2`、`1`，倒计时结束后从实时美颜预览取帧。直接调用 `camera.capture()` 会立即取帧。拍照期间禁用拍照按钮。

退出拍照页时调用 `controller.abort()`。关闭按钮可用 `await camera.stop()`。两者都会取消进行中的倒计时，拍照请求以 `AbortError` 结束。默认对比度 `1`（正常）、磨皮 `0.6`、提亮 `0.35`、红润 `0.2`、锐化 `0`。传入 `beauty` 可覆盖个别参数，`camera` 可指定摄像头或分辨率。需要镜像预览时翻转预览容器，成片镜像按业务需求处理。

## PC 互动项目

- 外层视口居中，业务画布使用生成时指定的设计稿宽高。沿用根字号整体等比缩放，视口比例不同时默认完整显示并留白。长列表在画布内局部滚动。
- 使用 Electron 时复用客户端 F12，只声明当前业务需要现场调整的字段及其类型和默认值。 [配置说明](src/utils/platform/electronConfig.md) · [串口设备](src/utils/platform/electronSerial.md)
- Electron 拍照项目默认接入 F12 内置的「相机镜像」（`cameraMirror`），用于左右翻转相机预览。拍摄成品是否镜像按业务需求。
- 多窗口通过 `sendToScreen` 投递消息，需要确认执行结果时由接收方回执。`onScreenMessage` 返回的取消函数在卸载时调用。
- 单次连续互动优先在 `App.vue` 用业务状态切换视图，可移除未使用的 Vue Router。需要独立 URL、浏览器前进后退或通过链接恢复指定页面时，保留 Vue Router。
- 默认每轮实际开始时记一次「开始」。有打印时，客户端确认提交成功后记一次「打印」。按需添加备注。 [统计接入](src/api/README.md)
- 打印和统计默认静默。统计发出后继续业务流程，失败时不弹提示、不打日志、不自动重试。客户端缺少接口或调用失败时释放业务锁，仅在打印提交成功后执行成功分支。相机镜像、实际纸张方向和静默打印在目标设备验收。

## 接入参考

- [界面设计](DESIGN.md)
- [开关和互动统计](src/api/README.md)
- [通用实时消息](src/api/README.md#通用实时消息)
- [折叠屏模拟尺寸与实测来源](折叠屏适配参考.md)
