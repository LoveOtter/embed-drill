# EmbedDrill · 嵌入式笔试真题实验室

基于 **26 套真实公司嵌入式笔试真题（315 道题 · 323 张原卷高清扫描图 · 34 类高频考点）** 打造的纯静态零后端刷题网站。全部 315 道真题解析均经过 C17 / 嵌入式硬件 / 电路数值全量技术审核与四段式教学级重构。

## 核心亮点

- **全 9 种题型真交互**：单选、多选（含双解 / C17 UB 陷阱专项标注）、填空归一化比对、读代码写输出、手写 C 编程草稿编辑器（带行号 / Tab 缩进 / 左右对照标准实现）、电路计算与题图缩放、概念简答、技术英译汉、个人经历自述题。
- **四段式审核精讲**：每题统一提供「核心结论 → 分步推导 / 代码执行轨迹 → 常见踩坑与标准边界 → 面试延伸追问」，非选择题配 2–4 条得分要点自评 Checklist，站内 `/audit` 页公开完整审核日志与原卷缺口清单。
- **双主题工程美学 + 全键盘刷题**：Datasheet 工程纸浅色 / Oscilloscope 示波器暗色双主题；支持 `J/K` 切题、`1-8` 选选项、`Space` 揭晓解析、`O` 原卷高清灯箱缩放旋转对比、`B` 收藏、`?` 快捷键面板。
- **限时模拟考场 & 艾宾浩斯错题本**：真卷还原 / 大厂综合 20 题 / 薄弱项靶向 15 题三种模考，考后自动生成五大知识域诊断报告；SM-2 阶梯间隔复习（1天 → 3天 → 7天 → 14天 → 30天）。
- **零后端一键上线 + 多端便携同步**：采用 `HashRouter` + PWA 离线缓存，直接拖到 Vercel / Cloudflare Pages / GitHub Pages 秒开；本地 IndexedDB 存进度，支持**紧凑同步码（`ED1:...`）**和完整 `.json` 档案跨设备迁移。

## 本地开发

```bash
npm install
npm run dev
```

## 常用脚本

```bash
# 运行全部前端单元测试
npm test

# 校验 315 题数据结构与 323 张图片完整性
npm run validate:bank

# 构建生产包（产物在 dist/）
npm run build

# 本地预览生产包
npm run preview
```

## 3 分钟免费上线（任选其一）

### 1. Vercel（最简单）
1. 将本目录推送到 GitHub 仓库；
2. 登录 [Vercel](https://vercel.com) → `Add New Project` → 导入仓库；
3. 框架自动识别为 Vite，直接点击 `Deploy`（已内置 `vercel.json`）。

### 2. Cloudflare Pages
1. 登录 Cloudflare Dashboard → `Workers & Pages` → `Create` → `Pages`；
2. 连接 Git 仓库，构建命令填 `npm run build`，输出目录填 `dist`，点击部署即可。

### 3. GitHub Pages
1. 将本目录推送到 GitHub `main` 分支；
2. 仓库 `Settings` → `Pages` → Source 选择 `GitHub Actions`；
3. 内置的 `.github/workflows/deploy-pages.yml` 会自动跑测试、构建并发布（因采用 `HashRouter` 与相对路径 `base: './'`，子路径下零 404 问题）。

## 审核报告与离线文档

- 全量审核与勘误报告：[docs/audit-report.md](docs/audit-report.md)
- 审核优化后的完整 Markdown 精讲导出：[docs/嵌入式笔试真题26套-审核优化精讲版.md](docs/嵌入式笔试真题26套-审核优化精讲版.md)
