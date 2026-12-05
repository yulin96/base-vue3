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

[生成器](https://github.com/yulin96/create-base-vue) 从远端模板取文件，分别设置项目名、环境变量和移动端/PC 适配。修改转换涉及的文件后，可将模板地址指向本地快照，用 `--local --yes` 生成两种项目，检查最终的入口、样式与配置。

## 配置和发布

[Vite 环境变量](.env) 配置业务接口、统计、MQTT、缓存、分享和上传目录。开发环境差异放在 [.env.development](.env.development)。平台服务配置位于 [src/config/services.ts](src/config/services.ts)。

`VITE_*` 会暴露给客户端。通过进程环境传入 OSS/FTP 账号和密钥。测试上传只切换上传目录，测试后端地址按业务单独配置。OSS 接入域名和交付给用户的资源域名可以不同。

`pnpm build:only` 执行普通构建。`pnpm build:deploy:test` 和 `pnpm build:deploy` 先执行 `pnpm check`，通过后按对应环境构建并上传。

访问部署目录内的 `clear.html` 会清除当前源的全部 localStorage，包括同源其他项目。

## 开发检查

`pnpm check` 执行类型、代码和回归检查。用 `sh .codex/review.sh` 启动只读 Codex 会话。推送、强制清理及上传入口的命令审批见 [项目规则](.codex/rules/project.rules)。

## 接入参考

- [界面设计](DESIGN.md)
- [开关和互动统计](src/api/README.md)
- [Electron 配置](src/utils/platform/electronConfig.md)与[串口设备](src/utils/platform/electronSerial.md)
- [折叠屏模拟尺寸与实测来源](折叠屏适配参考.md)
