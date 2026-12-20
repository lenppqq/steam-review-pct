# Steam 显示好评率

这款油猴（Tampermonkey）脚本会在 Steam 评价旁显示具体好评率。达到 90% 时，彩色波纹会从百分比数字向外扩散，越远越淡。

搜索结果、标签页和分类页的游戏卡片只在信息区显示波纹，封面保持原色。文字、价格和按钮始终在波纹上方。商品页的每行评测按自己的好评率独立显示光效。

| 好评率 | 百分比 | 背景光效 |
| --- | --- | --- |
| 低于 90% | 随好评率从红色过渡到黄色、绿色 | 保留原样 |
| 90% 至 94% | 动态绿色渐变和绿框 | 绿色、青色和蓝色波纹，每 4 秒一轮 |
| 95% 及以上 | 更亮的动态绿色渐变和流动彩虹框 | 彩虹波纹，每 3 秒一轮 |

背景波纹需要浏览器支持 CSS `:has()`，平滑扩散需要支持 `@property`。开启系统的“减少动态效果”后，脚本会保留静态渐变和数字边框。

## 安装

装好 Tampermonkey 后，点击下面的链接安装：

**[安装 steam-review-pct.user.js](https://raw.githubusercontent.com/lenppqq/steam-review-pct/main/steam-review-pct.user.js)**

## 自动更新

脚本头里设置了 `@updateURL` / `@downloadURL`，指向本仓库 `main` 分支的 raw 文件。
修改脚本后把 `@version` 调大再推送，Tampermonkey 会在下次检查更新时自动拉取新版本
（默认每天检查一次，也可以在 Tampermonkey 管理面板里手动「检查更新」）。
