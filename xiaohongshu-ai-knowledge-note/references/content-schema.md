# 内容 JSON 规范

使用 UTF-8 JSON。完整示例见 `sample-content.json`。

## 顶层字段

- `meta.series`：固定为“大禹 AI 产品思考录”。
- `meta.issue`：期数，如 `#01`。
- `meta.footer`：默认 `DAYU AI`。
- `meta.postTitle`：小红书标题。
- `meta.postBody`：小红书正文。
- `meta.hashtags`：3–5 个标签。
- `meta.sources`：来源数组，每项含 `title` 和 `url`。
- `cover`、`what`、`why`、`how`、`boundary`：五页内容。

## 文字行对象

需要控制颜色的多行文字使用：

```json
{"text": "关键结论", "tone": "blue", "weight": 500}
```

`tone` 只允许 `ink`、`blue`、`muted`、`weak`。省略时使用 `ink`。正文 `weight` 只用 400 或 500。

## 固定页结构

- `cover`：`eyebrow`、`topic`。
- `what`：`kicker`、`title`、`caseLabel`、`storyLines`（最多 3）、`steps`（固定 5）、`summaryLines`（最多 3）。
- `why`：`kicker`、`title`、`left`、`right`、`summaryLines`。左右卡各含 `label`、可选 `headline`、`bullets`（最多 4）、`footer`。
- `how`：`kicker`、`title`、`items`（固定 6，每项含 `title`、`desc`）、`exampleLabel`、`exampleLines`（最多 3）、`takeawayLines`（最多 2）。
- `boundary`：`kicker`、`title`、`items`（固定 4，每项含 `icon`、`problem`、`solution`）、`contrastLines`（最多 2）、`closingLines`（最多 3）。

## 长度限制

- `cover.topic`：建议 ≤10 个中文等宽单位。
- 正文主标题：建议 ≤18 个中文等宽单位。
- bullet：建议 ≤10 个中文等宽单位。
- 单行正文：建议 ≤24 个中文等宽单位。
- 每页所有可见文字（含品牌、期数、标签）≤200 个非空白字符。

渲染器会检查页文字上限和数组数量；超限时必须先改文案，不得靠缩小到难以阅读来塞入。
