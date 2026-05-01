# 🧪 高中物理备课 Agent 工作流系统

基于 Gemini 大语言模型 + 本地 RAG 知识库的**教学提问设计与学情诊断 Agent 系统**。

## 核心架构

本系统采用**强制性三阶段线性推理工作流**，结合本地 SQLite RAG 知识库，实现从教案分析到学情归档的完整闭环。

### 三阶段工作流

| 阶段 | 功能 | Agent 行为 |
|------|------|-----------|
| **Phase 1 - 微环节提问链生成** | 教师输入教案，Agent 生成 5 组层次化提问簇 | 结合 RAG 知识库，运用 UbD 逆向设计理念，生成"铺垫小问 → 核心发问 → 易错预判"的问题链 |
| **Phase 2 - 结构化素材落地** | 根据确认的提问链，生成板书设计建议 | 自动抽取适配课堂节奏的板书逻辑与重点高亮 |
| **Phase 3 - 闭环自进化归档** | 教师输入课后反馈，Agent 自动归档 | 语义提取与差异对比，生成结构化学情档案，注入 RAG 知识库 |

### RAG 三库隔离架构

- **KB1 教科书/教学理论库**：教材原文、课标考纲、问题设计方法论
- **KB2 教学素材库**：板书设计、教学素材模板
- **KB3 学情反馈库**：历史课后反馈、学生易错点、教学心得（由系统自动归档生成）

## 技术栈

- **前端**：Next.js 16 + React 19
- **后端**：Next.js API Routes
- **数据库**：SQLite (better-sqlite3) — 本地持久化，零配置
- **LLM**：Google Gemini API
- **知识库**：本地 RAG 检索增强生成（支持文件上传、关键词检索、pinned 优先）

## 快速开始

```bash
# 安装依赖
npm install

# 配置环境变量
cp .env.example .env.local
# 编辑 .env.local，填入你的 Gemini API Key

# 启动开发服务器
npm run dev
```

访问 `http://localhost:3000` 即可使用。

## 环境变量

在 `.env.local` 中配置：

```
GEMINI_API_KEY=你的_Gemini_API_Key
```

## 项目结构

```
src/
├── app/
│   ├── page.js              # 主页面（会话管理 + 工作流控制）
│   ├── layout.js             # 全局布局
│   ├── globals.css           # 全局样式（暗色主题）
│   └── api/
│       ├── chat/route.js     # 核心对话 API（阶段推进 + AI 调用）
│       ├── kb/route.js       # 知识库 CRUD API
│       └── kb/export/route.js # 知识库导出 API
├── components/
│   ├── ChatPanel.jsx         # 对话面板组件
│   ├── WorkflowPanel.jsx     # 左侧工作流导航面板
│   └── KnowledgePanel.jsx    # 右侧知识库管理面板
└── lib/
    ├── gemini.js             # Gemini API 封装 + 系统提示词（UbD 教学理念）
    ├── db.js                 # SQLite 数据库操作层
    ├── knowledge.js          # 知识库管理逻辑（三库隔离 + pinned 优先）
    └── workflow.js           # 工作流阶段定义
```

## 核心提示词设计理念

系统提示词基于以下教育学理论构建：

- **理解为先（UbD）**：问题设计对应明确的认知层次
- **问题化学习**：提问不仅用于测试，更用于引导学习
- **微环节提问链**：每个选项包含铺垫小问 → 核心发问的梯度设计
- **动态迁移能力**：支持同课异构（换班调难度）和顺延新课（承前启后）

## License

MIT
