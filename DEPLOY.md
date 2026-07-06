# 随时随地打开的方法

当前项目是纯静态网站，可以发布到任何支持静态网页托管的平台。发布后会得到一个 `https://...` 网址，手机、平板、电脑都能直接打开。

## 推荐方式：GitHub Pages

适合长期使用，免费，网址固定。

1. 注册或登录 GitHub。
2. 新建一个仓库，例如 `sports-physiology-exam`。
3. 上传本文件夹里的内容，至少包括：
   - `index.html`
   - `styles.css`
   - `app.js`
   - `question-bank.js`
   - `manifest.webmanifest`
   - `sw.js`
   - `assets/`
4. 在仓库页面打开 `Settings`。
5. 进入 `Pages`。
6. `Build and deployment` 选择 `Deploy from a branch`。
7. Branch 选择 `main` 和 `/root`。
8. 保存后等待 1-3 分钟，GitHub 会给出一个 `https://用户名.github.io/仓库名/` 地址。

## 更省事的方式：Netlify 或 Vercel

适合不想配置仓库时使用。

1. 打开 Netlify Drop 或 Vercel。
2. 把整个项目文件夹拖进去。
3. 平台会自动生成一个 HTTPS 网址。

## 添加到手机桌面

发布到 HTTPS 后：

- iPhone：Safari 打开网址，点分享，选择“添加到主屏幕”。
- Android：Chrome 打开网址，菜单里选择“添加到主屏幕”或“安装应用”。

添加后会像 App 一样从桌面打开。首次打开并加载完成后，核心页面和题库会缓存，网络不好时也能继续刷题。

## 只在同一 Wi-Fi 下使用

如果不发布到公网，只想在宿舍或教室同一 Wi-Fi 下用，运行：

```powershell
.\start-mobile.ps1
```

这种方式要求电脑一直开着，并且手机和平板要连接同一个 Wi-Fi。
