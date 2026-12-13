# PROJECT.md

## 状态说明

- **已实现**：代码中已有且可运行。
- **已验证**：已通过构建或实际浏览器交互验证。
- **计划中**：明确下一步目标，但尚未实现。
- **待确认**：缺少决策、证据或正式标准。

## 项目背景

本项目在现有 Python/`music21` 音乐分析程序基础上开发网页工作台。目标是通过浏览器上传和显示 MusicXML，编辑谱表、音符、谱号和标注，启动现有分析逻辑，并展示可审核的分析结果。

本项目不是音乐门户，也不是只上传乐谱后自动分析的页面；乐谱窗口内的编辑是核心功能。

## 已实现与已验证

### 原有分析程序（已实现）

仓库包含 Notebook 和 Python 模块，形成音乐分析原型：

- `Hauptprogramm.ipynb`：主流程入口。
- `Notenbearbeitung.py`、`Zeitindex_tools.py`：音符和时间切片。
- `Rhythmus_und_Takt.py`：拍号和节奏分析。
- `HarmonischerKontext.py`：和声片段和上下文。
- `Klang.py`、`Generalbassbezifferung.py`、`akkord_tools.py`、`Akkord_Definieren.py`：和弦与数字低音。
- `Dissonanzanalyse.py`、`Bestimmung_KonsonanterSatz.py`、`sonority_Klassifier.py`、`zielton_selector.py`：不协和、协和和目标音分析。
- `Markierung.py`：分析事件转乐谱标记。
- 其余装饰音和扩展模块提供辅助处理。

### Nuxt 技术验证（已实现、已验证）

验证项目位于 `.web-poC-nuxt/`：

- Nuxt 4、Vue 3 可启动。
- Verovio 可加载并渲染 MusicXML。
- 可上传 `.musicxml`。
- 可添加名为 `Annotation` 的谱表并重新渲染。
- 可切换高音谱号和低音谱号，并写回当前 MusicXML。
- 可通过键盘写入真实音符，支持音名、时值、八度、附点、变音和连线。
- 可用 `Delete` 或 `Backspace` 移除选中的音符。
- 鼠标可选中已写入的音符或休止符；普通 `←/→` 可切换序列对象。
- 选中对象使用蓝色半透明高亮框。
- 可导出包含编辑后 MusicXML 的 JSON。
- `npm run build` 已通过。
- 可复制原始谱例的拍号、调号和 divisions属性。
- Annotation谱表默认使用低音谱号，可由鼠标选中并用 G/F键切换。

## 技术栈

### 已采用于验证项目

- 前端框架：Nuxt 4.7.1、Vue 3.5.x、Vue Router 5。
- 乐谱渲染：Verovio 6.4.1。
- 包管理：npm。
- 开发运行：Node.js、npm。
- 原型编辑：浏览器中的 DOM、当前 MusicXML 文本和内存中的 `annotationNotes` 状态。

### 原分析环境

- 语言：Python。
- Notebook 元数据：Python 3.13.0；正式支持范围待确认。
- 已确认可导入：`music21 9.9.2`、`numpy 1.26.4`、`pandas 2.3.1`、`openpyxl 3.1.5`。

### 计划中

- 后端：FastAPI。
- 会话、上传、临时文件清理和正式分析接口。
- 前端与现有 Python 分析模块的稳定服务边界。
- 自动化测试和乐谱基准。

## 系统架构

当前处于技术验证阶段，不是完整生产架构：

```text
浏览器
  -> Nuxt/Vue 页面
  -> Verovio WASM/SVG 渲染
  -> 浏览器 DOM 中解析和修改 MusicXML
  -> 编辑 JSON 导出

正式架构（计划中）
浏览器
  -> Nuxt 工作台
  -> FastAPI
  -> 稳定 Python 服务边界
  -> 现有 music21 分析模块
  -> 可序列化分析结果
  -> 前端重新渲染或标记乐谱
```

## 目录结构

```text
Hauptprogramm.ipynb       主分析 Notebook
*.py                      现有音乐分析模块
.web-poC-nuxt/            Nuxt + Verovio 技术验证项目
  app/app.vue             挂载 ScoreEditor 的应用入口
  public/sample.musicxml  验证用示例乐谱
  bridge_to_music21.py    JSON 到 music21 的小型桥接验证
  POC.md                  验证范围和已知限制
AGENTS.md                 AI 开发规则和维护规则
PROJECT.md                项目现状和架构
PROGRESS.md               阶段进度
TODO.md                   优先级任务
DECISIONS.md              重要技术决策
```

其他目录：

- `.web-poC/`：此前的纯浏览器静态 OSMD 验证。
- `node-verification/`：Node.js 环境验证产物。
- `docs/`：项目说明文档。

## 环境与运行

验证项目运行：

```powershell
cd E:\Forschung\Programm2026\.web-poC-nuxt
npm run dev -- --host 127.0.0.1 --port 5174
```

浏览器访问：`http://127.0.0.1:5174/`。

生产构建：

```powershell
cd E:\Forschung\Programm2026\.web-poC-nuxt
npm run build
```

当前应区分：以上命令只运行 Nuxt 验证项目，不启动 FastAPI，也不执行完整分析。

## 待确认

- 正式前端是否长期采用 Nuxt 4/Vue 3，或改用候选方案。
- FastAPI 正式接口和依赖版本范围。
- 辅助谱表名称异常处理。
- 音符选择、节奏、变音和连线的完整编辑规则。
- 正式启动、测试、格式化和静态检查命令。
- 测试乐谱、审核基准、容差和同步处理阈值。

### 当前拆分进展

- `.web-poC-nuxt/app/components/LyricEditor.vue`：文本标注输入和快捷键组件。
- `.web-poC-nuxt/app/types/annotation.ts`：注释音符和选择状态共享类型。
- `.web-poC-nuxt/app/utils/duration.ts`：时值换算与休止符时值推断工具。
- 已实现：`app/components` 负责工具栏、状态栏、乐谱与歌词界面，`app/composables/useScoreEditor.ts` 组装操作。
- `app/editor/state.ts` 创建实例状态，同目录按渲染、文件、选区、输入及编辑操作拆分。
- `app/core` 处理 MusicXML 谱表、音符、休止符和音高，不依赖 Vue。
