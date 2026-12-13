# Windows 本地开发交接

在 Codex 中打开仓库根目录，确认分支为 `Webseit-platform`。先读 PROJECT.md、PROGRESS.md、TODO.md、DECISIONS.md 和 AGENTS.md。

## 本地启动（待 Windows 验证）

安装 Node.js 24 和 npm 后，在仓库根目录的 PowerShell 执行以下命令。

```powershell
Set-Location .web-poC-nuxt
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1 --port 3000
```

保持窗口运行，在 Chrome 打开 http://127.0.0.1:3000/ 。点击「加载乐谱」和「添加标注」，输入 C、D，单击第一个音符后按 Ctrl+L，输入 64 并按空格，检查歌词和选中位置。刷新前先导出编辑数据。

## 当前进展

- 已实现前端模块化。入口为 app/components/ScoreEditor.vue，操作由 app/composables/useScoreEditor.ts 组装。模块职责见 PROJECT.md。
- 已在 Linux 云端通过生产构建、Vue 类型检查和 Chromium 回归测试。六次导出与重构前一致。测试步骤见 .web-poC-nuxt/POC.md。
- 已知限制见 PROGRESS.md 和 DECISIONS.md。方向键定位后的歌词编辑、批量删除后剩余音符的记号需单独评估。复杂多小节乐谱待验证。
- 当前前端可独立运行。Python 分析后端尚未接入。

## 新聊天提示词

请阅读 HANDOFF.md 和项目文档，核对本地分支和未提交修改，在 Windows 上启动并验证现有 Nuxt 乐谱编辑器，保留已有功能。
