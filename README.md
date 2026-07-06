# 运动生理学期末模拟刷题站

电脑上直接打开 `index.html` 即可使用。当前题库已按《运动生理学》第四版第一章至第十七章、老师画重点和已提供课后题整理到 `question-bank.js`。

## 手机和平板打开

电脑和手机/平板连接同一个 Wi-Fi，然后在 PowerShell 里运行：

```powershell
.\start-mobile.ps1
```

窗口会显示类似 `http://192.168.x.x:4173/` 的地址，在手机或平板浏览器里打开这个地址即可刷题。电脑不能关机，PowerShell 窗口也要保持打开；按 `Ctrl+C` 可以停止服务。

## 去哪里都能打开

要离开同一个 Wi-Fi 也能随时打开，需要把这个文件夹发布成 HTTPS 静态网站，例如 GitHub Pages、Netlify 或 Vercel。项目已经支持 PWA，发布后可以添加到手机桌面。具体步骤见 `DEPLOY.md`。

## 已支持

- 按考试结构自动组卷：5 个选择、5 个填空、5 个判断、6 个名词解释、6 个简答、2 个论述。
- 可生成多套试卷。
- 支持按章节、老师重点标签筛选和关键词搜索。
- 选择、填空、判断自动判分。
- 主观题显示参考答案并支持自评。
- 交卷后显示本套作答进度、客观题正确率和需复习题数。
- 提交后答案不长期保存，刷新或换卷后可重新做空白卷。
- 错题进入错题本，附答案解析。
- 题库 JSON 可导出、导入到本机。
- 题库管理页显示题型数量、重复题号和缺字段提醒。
- 页面已适配电脑、平板和手机窄屏。
- 已支持 PWA manifest 和离线缓存，发布到 HTTPS 后可添加到手机桌面。

## 当前题库状态

- 总题量：164 题。
- 选择题：38 题。
- 填空题：17 题。
- 判断题：47 题。
- 名词解释：15 题。
- 简答题：39 题。
- 论述题：8 题。
- 已加入筛选标签：老师重点、课后题、期末作业、内环境、静息电位、肌肉收缩、三大供能系统、血液、呼吸、心血管、消化吸收、神经调节、内分泌、免疫、身体素质、运动技能、疲劳恢复、儿童少年运动、高原训练模式、健身锻炼原则等。

## 校验题库

使用 Codex 自带 Node 或本机 Node 执行：

```powershell
node .\tools\validate-bank.js
node .\tools\audit-goal.js
```

如果本机 `node` 被系统拦截，可以用 Codex 运行时里的 Node：

```powershell
& 'C:\Users\MECHREVO\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' .\tools\validate-bank.js
& 'C:\Users\MECHREVO\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe' .\tools\audit-goal.js
```

## 后续整理题库时建议提供

- 课程或教材名称。
- 每章课后题原文。
- 老师画的重点或课堂强调内容。
- 老师给过的标准答案、评分点或关键词。
- 你希望更偏“背诵版”还是“考试模拟版”。

可参考 `data/chapter-intake-template.md` 粘贴每章材料；题库字段规范见 `QUESTION_BANK_SCHEMA.md`。
