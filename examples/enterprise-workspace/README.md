# 企业级 Cargo Workspace 示例

对应教程第 14–15 章。展示：

| 包 | 类型 | 职责 |
|---|---|---|
| `my-core` | lib | 领域模型 + `UserRepo` trait + `UserService` |
| `my-api` | lib | DTO / 协议层 |
| `my-cli` | bin | 命令行薄外壳 |
| `server` | **bin + lib** | 组装依赖、可测试、可运行 |

## 依赖方向（只能单向）

```
my-core  ←  my-api
   ↑           ↑
   └──── server (bin+lib)
   ↑
 my-cli
```

## 命令

```bash
cd examples/enterprise-workspace

cargo build --workspace
cargo test --workspace
cargo run -p server
cargo run -p my-cli
```

## 关键教义

1. **逻辑进 lib，main 只接线**（`apps/server`）
2. **core 定义 trait，实现放边缘**（`InMemoryUserRepo` 在 server 里；生产可挪到 `crates/db`）
3. **path 依赖 + workspace.dependencies** 统一版本
4. **一个 lock、一个 target**，全工作区共享

详见上级目录教程 `index.html` 第 14–15 章。
