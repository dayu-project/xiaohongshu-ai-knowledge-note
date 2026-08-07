---
name: xiaohongshu-ai-knowledge-note
description: Create or revise five-page Xiaohongshu concept and knowledge-explainer notes in the fixed Dayu AI blue V9 visual system. Use when the user asks for 小红书概念科普、AI 名词图解、知识卡片、五页图文、封面与正文统一、沿用大禹 AI 产品思考录模板，或要求继续修改该系列的标题、组件、IP、字号、颜色、对齐和留白。 Supports research-backed AI topics such as AIGC, Agent, RAG, MCP, Token, Prompt Engineering, Harness, and Loop, then renders 1080x1440 PNG pages and a publishing package.
---

# 大禹 AI 小红书知识图解

始终复用 V9 的蓝色视觉系统、机器人 IP、五页叙事和组件层级。允许替换概念与内容，不随意改变品牌、版式骨架或颜色体系。

## V9 视觉预览

![大禹 AI 小红书知识图解 V9 五页高清模板](assets/reference-v9/preview-contact-sheet-hd.png)

## 工作流

1. 明确概念指向。若一词多义、缩写含义不清或应用语境会改变结论，先询问用户。
2. 对 AI、软件或新兴技术概念先检索。至少交叉验证 2 个一手来源，优先官方文档、标准、原始论文；记录“是什么、为什么、怎么做、边界”。不得凭记忆编造当代事实。
3. 按 `references/content-workflow.md` 写成五页故事：封面、是什么、为什么、怎么做、边界/总结。
4. 按 `references/content-schema.md` 创建内容 JSON。每页可见文字不得超过 200 字；标题要短，正文要有比喻或场景，但不能牺牲准确性。
5. 阅读 `references/style-system.md`。不得改变固定品牌文案、V9 配色、正文页左对齐页眉、封面居中页眉、圆点装饰、IP 尺寸和浅蓝无模糊投影。
6. 运行 `scripts/render-note.js`，使用 `assets/robot-ip-transparent-v2.png` 生成 1080x1440 PNG。
7. 用图像查看工具检查五页和联系表。重点检查：裁切、溢出、错字、对齐、层级、色彩突兀、组件歪斜、投影脏污、正文过密。
8. 只修改有问题的内容字段或渲染参数，再重新生成；不要用文生图重画文字页。
9. 输出 5 张 PNG、`preview-contact-sheet.png`、`发布文案与来源.md`，并压缩为 ZIP。

## 渲染命令

先使用 Codex 工作区依赖加载器取得 Node 和 `node_modules` 路径，再执行：

```bash
NODE_PATH="<bundled-node-modules>" "<bundled-node>" \
  scripts/render-note.js \
  --content "/absolute/path/content.json" \
  --output "/absolute/path/output"
```

若当前环境已经能解析 `sharp`，可直接使用现有 Node。不要安装依赖，除非用户明确授权。

## 固定规则

- 页数固定为 5，顺序固定为：封面、是什么、为什么、怎么做、边界/总结。
- 画布固定为 1080×1440，3:4 竖版。
- 五页总览图固定为 4110×1200 高清 PNG，文件大小以约 1 MB 为目标。
- 固定品牌文案为“大禹 AI 产品思考录”；默认底部署名为“DAYU AI”。
- 封面页眉居中；四张正文页页眉统一左对齐。
- 封面关键词用蓝色重字，标题整体大；正文主标题为黑色，关键结论用蓝色。
- 机器人 IP 只用于封面，宽 590px，保持透明背景，不添加第三方品牌或文字。
- 机器人投影为清晰的浅蓝椭圆，不模糊、不发灰、不外溢。
- 只使用 V9 的黑、蓝、青、浅蓝、灰和白；不要引入深蓝大色块、绿色或红色作为常规组件色。
- 装饰点必须是圆形，不用方点、硬括号或尖锐造型。
- 概念标题使用中文书名号样式 `「概念」`；不使用左右独立括号装饰。
- 正文每页可见文字小于或等于 200 字。小红书标题和正文分别保持精简，正文建议不超过 200 字。

## 修改既有成品

用户指出局部问题时，保留未被点名的页面和规则：

- “封面不用动”意味着只重渲染正文页。
- “正文全部左对齐”只影响四张正文页的页眉或指定组件。
- “主体小一点”优先微调机器人宽度和位置，不联动改变标题。
- “投影不干净”使用固定浅蓝无模糊椭圆，不添加滤镜。
- “颜色突兀”先回收到 `references/style-system.md` 的颜色令牌。

## 资源

- `scripts/render-note.js`：确定性五页渲染器。
- `assets/robot-ip-transparent-v2.png`：固定机器人 IP。
- `assets/reference-v9/`：V9 五页参考与联系表，仅用于视觉核对。
- `references/content-schema.md`：内容 JSON 字段与限制。
- `references/content-workflow.md`：研究、叙事和发布文案流程。
- `references/style-system.md`：颜色、字号、字重、对齐和组件规范。
- `references/sample-content.json`：提示词工程示例输入。
