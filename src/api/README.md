# 接口与业务状态

新增业务接口放在 `src/api`，以 `apiXxx` 命名并声明入参与响应类型。每个端点在模块作用域创建自己的 `useLockRequest` 实例，并发策略按端点选择。鉴权、签名和传输交给请求层，页面负责业务反馈与跳转。

新接口默认用 `toApiResult` 返回 `[err, res]`。先以 `res === null` 判断请求失败（拒绝值可能为空或为锁对象），有响应再按该接口的业务码判断，最后读取数据。`apiMenus` 保留专用的 `[是否开放, 菜单数据]`。

业务初始化若已确认入口失效、业务码失败或缺少必需数据，清理当前入口对应的业务 store 和返回记录，回首页提示重新进入。断网或超时则保留草稿供重试。按活动、入口和身份恢复确需持久化的数据，抽奖、提交、核销等操作仍等服务端确认后开放。

## H5 分享与访问量

填写 `VITE_APP_H5_PROJECT_ID` 后，构建时请求 MM 的 `GET /h5/share?projectId=项目编号`，将标题、图标、描述、Open Graph 和 Twitter 卡片写入 HTML，不请求微信签名也不计数。副标题和图标允许留空。请求失败、资料格式错误或编号不符时停止构建。启动开发服务器不会发起这次请求。

构建插件把 `index.html` 的 `share:start` 和 `share:end` 换成带项目编号的 `mm-share:start` 和结束标记。保留发布文件中的这对注释，业务脚本和自定义标签放在区域外。未配置编号时不生成 MM 标记。后台只同步已登记的正式首页，检测和重试入口在「H5管理 → 更多」。

应用启动时通过 `apiH5Share` 向 MM 的 `POST /h5/share` 提交当前 HTTPS 地址，保留查询参数并去掉片段。后台按已登记的网址查找活动，返回的编号必须与配置一致。请求失败或编号不符时跳过本次分享和计数，页面照常显示。

页面标题和关键词使用 `title`，微信好友、朋友圈、Open Graph 和 Twitter 使用 `shareTitle`。分享标题留空时跟随页面标题。微信内复用响应中的签名，好友和朋友圈均分享后台固定链接，链接不带访客查询参数。签名暂不可用时跳过微信配置，仍可统计访问量。

正式浏览器页面通过 `apiRecordStat` 上报「访问量」分组。开发模式、测试发布、`__test__` 目录和 Electron 不自动计数。

- **PV（浏览量）** 每次打开或刷新记一次。页面内切换路由不重复计数。
- **UV（独立访客数）** 按 PV 返回的北京时间日期去重。同一项目、同一站点、同一浏览器每天记一次，成功后只在本地保存日期。支持 Web Locks 的浏览器会协调多个标签页。禁用本地存储时只记 PV。清除浏览器数据或更换设备后可能重新计数。

## 开关与互动统计

开关使用数字项目编号。互动统计使用管理后台已创建的 8 位项目编号。查询统计使用北京时间和 `YYYY-MM-DD`，省略日期时从项目创建日查到今天。公共接口的成功业务码为 `200`。

浏览器 H5 在事件发生时调用 `apiRecordStat`，按需传入分组 `title` 和字符串备注 `remark`。按参与人数统计时，同一轮同一节点计一次。

## 通用实时消息

大屏、手机或控台跨设备通信时，在开发机上用 `node -p "crypto.randomUUID()"` 为项目生成一次随机频道名。将同一个值填到两端的 `VITE_APP_REALTIME_CHANNEL`，启动后即可收发。服务地址由 `VITE_APP_MM_API_URL` 配置。

频道名最长 64 位，消息类型最长 48 位。两者都用小写英文字母或数字开头，后续还可包含点、下划线和短横线。

```ts
import { apiSendRealtimeMessage } from '@/api'
import { useRealtimeMessages } from '@/hooks/network/useRealtimeMessages'

const { status } = useRealtimeMessages({
  onMessage: handleMessage,
})

const [err, res] = await apiSendRealtimeMessage({
  type: 'video.play',
  payload: { video: 'opening' },
})
```

- 发送后先检查 `res === null`，再检查 `res.code === 200`。成功时可读取 `res.data.subscribers`，`0` 表示当时无人在线接收。留空频道时，发送返回配置错误。
- `onMessage` 接收 `{ type, payload }`。组件挂载或激活时连接，停用或卸载时关闭。网络中断后浏览器自动重连，并继续接收新消息。
- `status` 提供 `connecting`、`connected`、`reconnecting`、`closed` 状态。

## Electron F8 与 F12

Electron 每轮实际开始、首次打印提交成功时用 `recordInteractionStat(event, title?, remark?)` 记录。同一事件只走客户端入口。返回值中的 `saved` 表示本地保存结果，业务流程可以直接继续。

在 F12 选择项目时自动填入编号。手动改变资源地址会清空旧编号。正式统计按项目编号归档，联网时尝试上报一次。未设置编号、编号格式无效或当前内容归属未知时，匿名统计按实际完整资源地址保存在本机。格式有效但云端项目不存在时保留原本地项目归属。匿名、离线和上报失败的历史不会补传。

F8 查看当前内容对应的本地统计和归档。清空会归档本地统计，线上数据由后台独立管理。正式项目可通过字符串 `remark` 在云端事件明细保留业务备注。
