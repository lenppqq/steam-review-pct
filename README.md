# Steam 显示好评率

油猴（Tampermonkey）脚本：在 Steam 搜索页、标签/分类页、商品页的评价旁显示具体好评百分比。

- 低于 90%：红 → 黄 → 绿 渐变色
- ≥ 90%：动态渐变绿 + 绿色外框
- ≥ 95%：更亮的动态渐变绿 + 流动彩虹外框

## 安装

装好 Tampermonkey 后，点击下面的链接安装：

**[安装 steam-review-pct.user.js](https://raw.githubusercontent.com/lenppqq/steam-review-pct/main/steam-review-pct.user.js)**

## 自动更新

脚本头里设置了 `@updateURL` / `@downloadURL`，指向本仓库 `main` 分支的 raw 文件。
修改脚本后把 `@version` 调大再推送，Tampermonkey 会在下次检查更新时自动拉取新版本
（默认每天检查一次，也可以在 Tampermonkey 管理面板里手动「检查更新」）。
