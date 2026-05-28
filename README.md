# 考研错题回顾

一个本地优先的考研错题 PWA，支持错题归档、图片附件、抽题回顾、复习记录、导入导出备份。

## 使用

部署到 GitHub Pages 后，用手机浏览器打开 HTTPS 地址：

- Android Chrome / Edge：点页面里的“安装到设备”，或浏览器菜单里的“安装应用 / 添加到主屏幕”。
- iPhone Safari：点分享按钮，选择“添加到主屏幕”。

## 数据

错题数据保存在当前设备浏览器的 IndexedDB 中，不会上传到 GitHub。换手机或换浏览器时，请用页面里的“导出备份 / 导入备份”迁移数据。

## GitHub Pages 部署

1. 新建一个公开仓库，例如 `kaoyan-cuoti-review`。
2. 把本目录里的所有文件上传到仓库根目录。
3. 打开仓库 `Settings` -> `Pages`。
4. Source 选择 `Deploy from a branch`，Branch 选择 `main`，目录选择 `/root`。
5. 等待 GitHub 生成 `https://你的用户名.github.io/kaoyan-cuoti-review/`。
