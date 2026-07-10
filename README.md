# Rust Forge · 从语言核心到企业级工程

交互式中文教程：所有权、生命周期、Trait、模块、宏、异步、Cargo Workspace、测试/CI，以及企业 monorepo。

## 怎么看

```bash
open index.html
# 或
python3 -m http.server 8765 --directory .
```

### 顶栏能力

| 功能 | 说明 |
|------|------|
| **搜索** | 搜章节 / `E0382` / `workspace`；快捷键 `/` |
| **EN / 中文** | 侧边栏关键词中英切换 |
| **动效** | 减少动画（也尊重系统「减少动态效果」） |
| **进度** | 清除阅读进度 / 测验 / 实验室记录 |
| **继续阅读** | 自动记住上次章节 |

侧边栏：`·` 已读 · `✓` 本章测验通过 · 顶部进度条。

### LIVE 实验室

| 按钮 | 作用 |
|------|------|
| **▶ Run** | 自动逐步（快捷键 `R`） |
| **⏭ Step** | 单步（`Space`） |
| **↺ Reset** | 重置 |
| **一键正确版** | 问题演示可切换可编译版 |
| **↗ Playground** | 官方真编译（自动尽量补全） |

同步显示：源码高亮 · 运行周期 · 栈/堆 SVG · 机制说明 · **本机验证命令**。

### 增强 1–7

双栏对比、调参实验、Playground、Workspace 构建动画、错误翻译、Cargo 沙盒、Send/Sync 红绿灯。

### 其它

- 代码块：行号、长代码折叠、copy / 纯代码  
- 每章检测 3 题 → 侧边点亮 ✓  
- 知识地图可点击跳转  
- 企业章仓库浏览器  
- 常见坑速查表  
- 测试 / Features / thiserror·anyhow / CI / Unsafe 边界  
- 打印样式（Ctrl/Cmd+P）  

## 目录

```
rust-tutorial/
├── index.html
├── css/style.css
├── js/
│   ├── app.js
│   ├── demos.js
│   ├── runner.js
│   ├── extras.js
│   └── enhance.js      # 进度/搜索/测验/行号…
├── examples/enterprise-workspace/
│   ├── crates/ …
│   ├── apps/server …
│   └── .github/workflows/ci.yml
└── README.md
```

## 示例工程

```bash
cd examples/enterprise-workspace
cargo test --workspace
cargo run -p server
```

## 官方对照

- [The Rust Book](https://doc.rust-lang.org/book/)
- [Cargo Workspaces](https://doc.rust-lang.org/cargo/guide/workspaces.html)
- [Async Book](https://rust-lang.github.io/async-book/)
- [Rustonomicon](https://doc.rust-lang.org/nomicon/)
