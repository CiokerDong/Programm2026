# Nuxt 4 + Vue 3 + Verovio 最小验证

## 已实现

- Nuxt 4 + Vue 3 项目启动。
- 上传 `.musicxml` 后由 Verovio 渲染 SVG。
- 加载示例 `public/sample.musicxml`。
- 在原 MusicXML 中添加名为 `Annotation` 的谱表并重新渲染。
- Annotation谱号可切换为高音谱号或低音谱号。
- 键盘可写入真实音符并设置音名、时值、附点、变音和连线状态。
- 普通 `↑/↓` 移动相邻自然音名；`Ctrl+↑/↓` 移动八度。
- `Ctrl+←/→` 调整降升变音；普通 `←/→` 切换前后音符或休止符。
- `Delete/Backspace` 可移除选中音符。
- 鼠标可选中已写入的音符或休止符。
- 当前选中对象显示蓝色半透明高亮框。
- 编辑结果可导出为 JSON，包含修改后的 MusicXML。
- 支持未选中、选中、全选三种选择状态。
- 普通左键进入单选；`Ctrl+左键`选第二个音符或休止符后全选两者之间区域。
- 单选或全选状态按 `Esc` 回到未选中并清除高亮。

## 已验证

- Verovio 可加载和渲染示例及用户上传的 `.musicxml`。
- Annotation谱表、谱号切换、真实音符、变音、鼠标选中和左右导航已在浏览器中运行验证。
- Nuxt `npm run build` 已通过。
- 变音记号已写入 `<alter>` 和 `<accidental>`，Verovio 能显示升降号。

## 已知限制

- 键盘光标位置和小节内拍位尚未精确吸附。
- 鼠标选择是验证原型，不是正式打谱坐标模型。
- 小节内多个音符的编辑仍需完整拍位、重叠和排序规则。
- 连音、符杠、休止符属性和跨小节逻辑仍不完整。
- 尚未接入 FastAPI 或现有 `music21` 分析模块。
- 不代表已支持 PDF、图片、MIDI、`.mxl` 或正式分析基准。

## 更新

- 新建 `Annotation` 谱表默认使用低音谱号（F谱号）。
- 新建谱表复制原始谱例首小节及后续小节中的拍号、调号和 divisions属性。
- 鼠标左键可选中 Annotation谱号；选中后按 `G` 改为高音谱号，按 `F` 改为低音谱号。
- 全选状态下按 `Delete` 或 `Backspace` 可删除区域内全部音符，并以休止符填补空位。
- 全选高亮基于起止音符或休止符的实际 SVG 包围框计算，避免按谱表比例放大错位。
- 鼠标选择优先命中音符符头或休止符的实际 SVG符号范围，贴合符号而不是按拍值比例猜测。
- 删除选中音符后，在原拍位写入相同时值和附点状态的休止符。

## 前端结构拆分（2026-12-13）

- 已新增 `app/components/LyricEditor.vue`，文本标注输入框与键盘事件已从 `app.vue` 分离。
- 已新增 `app/types/annotation.ts`，集中声明音符、选择区域和时值类型。
- 已新增 `app/utils/duration.ts`，集中声明时值换算和休止符时值推断工具。
- 已实现第二阶段拆分。模块导航见仓库根目录 PROJECT.md。

## 浏览器回归测试

在本目录运行 `npm ci` 和 `npm run build`，然后用 `PORT=3333 node .output/server/index.mjs` 启动生产版。在装有 Python Playwright 和 Chromium 的环境中，另开终端进入同一目录运行 `python tests/editor.py`。可用 `EDITOR_URL` 指定本地实例。测试只使用仓库示例谱，按操作顺序将导出的 JSON 写到标准输出，便于跨版本比较。
