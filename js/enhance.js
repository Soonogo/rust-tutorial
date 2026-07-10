/**
 * 全站增强：进度记忆 · 搜索 · 中英关键词 · 代码行号/纯复制 · 章节测验
 * 可点知识图 · 仓库浏览器 · 速查 · 无障碍 · 键盘
 */
(function () {
  "use strict";

  const KEY = "rust-forge-v2";
  const defaultState = () => ({
    lastSection: "intro",
    lastScroll: 0,
    visited: {},
    labs: {},
    quizzes: {},
    lang: "zh",
    reducedMotion: false,
  });

  function load() {
    try {
      return { ...defaultState(), ...JSON.parse(localStorage.getItem(KEY) || "{}") };
    } catch {
      return defaultState();
    }
  }
  function save(s) {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch (_) {}
  }

  let state = load();
  window.RustForge = window.RustForge || {};
  window.RustForge.state = state;
  window.RustForge.markLab = function (id) {
    state.labs[id] = true;
    save(state);
    paintNav();
  };
  window.RustForge.markVisited = function (id) {
    if (!id) return;
    state.visited[id] = true;
    state.lastSection = id;
    save(state);
    paintNav();
  };

  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  // ─── Glossary CN/EN ───
  const GLOSSARY = {
    ownership: ["所有权", "Ownership"],
    borrow: ["借用", "Borrowing"],
    lifetime: ["生命周期", "Lifetime"],
    trait: ["特征/接口", "Trait"],
    crate: ["单元箱", "Crate"],
    package: ["包", "Package"],
    workspace: ["工作区", "Workspace"],
    move: ["移动", "Move"],
    drop: ["析构释放", "Drop"],
    async: ["异步", "Async"],
    macro: ["宏", "Macro"],
    panic: ["不可恢复崩溃", "Panic"],
  };

  function applyLang() {
    document.documentElement.dataset.lang = state.lang;
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const k = el.dataset.i18n;
      const pair = GLOSSARY[k];
      if (!pair) return;
      el.textContent = state.lang === "zh" ? pair[0] : pair[1];
      el.title = state.lang === "zh" ? pair[1] : pair[0];
    });
    const btn = document.getElementById("lang-toggle");
    if (btn) btn.textContent = state.lang === "zh" ? "EN" : "中文";
  }

  // ─── Nav completion paint ───
  function paintNav() {
    document.querySelectorAll(".nav-link[href^='#']").forEach((a) => {
      const id = a.getAttribute("href").slice(1);
      a.classList.toggle("is-visited", !!state.visited[id]);
      a.classList.toggle("is-quizzed", !!state.quizzes[id]);
      let mark = a.querySelector(".nav-mark");
      if (!mark) {
        mark = document.createElement("span");
        mark.className = "nav-mark";
        a.appendChild(mark);
      }
      if (state.quizzes[id]) mark.textContent = "✓";
      else if (state.visited[id]) mark.textContent = "·";
      else mark.textContent = "";
    });
    const fill = document.getElementById("learn-fill");
    const sections = document.querySelectorAll(".section[id]");
    const total = sections.length || 1;
    const done = Object.keys(state.visited).length;
    if (fill) fill.style.width = `${Math.min(100, (done / total) * 100)}%`;
    const labCount = document.getElementById("lab-count");
    if (labCount)
      labCount.textContent = `${Object.keys(state.labs).length} labs`;
  }

  // ─── Resume banner ───
  function showResume() {
    if (!state.lastSection || state.lastSection === "intro") return;
    if (location.hash && location.hash.length > 1) return;
    const bar = document.getElementById("resume-bar");
    if (!bar) return;
    bar.hidden = false;
    bar.querySelector("[data-resume-label]").textContent =
      state.lastSection;
    bar.querySelector("[data-resume]").onclick = () => {
      location.hash = state.lastSection;
      bar.hidden = true;
    };
    bar.querySelector("[data-resume-dismiss]").onclick = () => {
      bar.hidden = true;
    };
  }

  // ─── Track visited on scroll ───
  function trackScroll() {
    const sections = [...document.querySelectorAll(".section[id]")];
    let current = sections[0];
    for (const sec of sections) {
      if (sec.getBoundingClientRect().top <= 140) current = sec;
    }
    if (current) {
      window.RustForge.markVisited(current.id);
      state.lastScroll = window.scrollY;
      save(state);
    }
  }

  // ─── Search ───
  function buildSearchIndex() {
    return [...document.querySelectorAll(".section[id]")].map((sec) => {
      const h2 = sec.querySelector("h2");
      const title = h2 ? h2.innerText.replace(/\s+/g, " ").trim() : sec.id;
      const text = sec.innerText.slice(0, 4000);
      return { id: sec.id, title, text: text.toLowerCase() };
    });
  }

  function initSearch() {
    const input = document.getElementById("site-search");
    const panel = document.getElementById("search-panel");
    if (!input || !panel) return;
    let index = null;
    const getIndex = () => index || (index = buildSearchIndex());

    function run(q) {
      q = q.trim().toLowerCase();
      if (q.length < 1) {
        panel.hidden = true;
        panel.innerHTML = "";
        return;
      }
      const hits = getIndex()
        .map((item) => {
          const inTitle = item.title.toLowerCase().includes(q);
          const pos = item.text.indexOf(q);
          if (!inTitle && pos < 0) return null;
          const snip =
            pos >= 0
              ? item.text.slice(Math.max(0, pos - 30), pos + 50)
              : item.title;
          return { ...item, snip, score: inTitle ? 2 : 1 };
        })
        .filter(Boolean)
        .sort((a, b) => b.score - a.score)
        .slice(0, 12);

      if (!hits.length) {
        panel.hidden = false;
        panel.innerHTML = `<div class="search-empty">无结果</div>`;
        return;
      }
      panel.hidden = false;
      panel.innerHTML = hits
        .map(
          (h) =>
            `<a class="search-hit" href="#${h.id}"><strong>${esc(h.title)}</strong><span>…${esc(h.snip)}…</span></a>`
        )
        .join("");
      panel.querySelectorAll("a").forEach((a) =>
        a.addEventListener("click", () => {
          panel.hidden = true;
          input.blur();
        })
      );
    }

    input.addEventListener("input", () => run(input.value));
    input.addEventListener("focus", () => {
      if (input.value) run(input.value);
    });
    document.addEventListener("click", (e) => {
      if (!panel.contains(e.target) && e.target !== input) panel.hidden = true;
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        panel.hidden = true;
        input.blur();
      }
      if (e.key === "Enter") {
        const first = panel.querySelector("a");
        if (first) {
          first.click();
          e.preventDefault();
        }
      }
    });
  }

  // ─── Code blocks: line numbers, pure copy, collapse ───
  function enhanceCodeBlocks() {
    document.querySelectorAll(".code-block").forEach((block) => {
      if (block.dataset.enhanced) return;
      block.dataset.enhanced = "1";
      const pre = block.querySelector("pre");
      const code = block.querySelector("pre code, code");
      const header = block.querySelector(".code-header");
      if (!code || !header) return;

      // line numbers
      const raw = code.innerText.replace(/\n$/, "");
      const lines = raw.split("\n");
      if (pre && lines.length > 1 && !block.querySelector(".code-with-lines")) {
        const wrap = document.createElement("div");
        wrap.className = "code-with-lines";
        const ln = document.createElement("div");
        ln.className = "code-lns";
        ln.setAttribute("aria-hidden", "true");
        ln.innerHTML = lines.map((_, i) => `<span>${i + 1}</span>`).join("");
        const body = document.createElement("pre");
        body.className = "code-body";
        const nc = document.createElement("code");
        nc.innerHTML = code.innerHTML;
        body.appendChild(nc);
        wrap.appendChild(ln);
        wrap.appendChild(body);
        if (pre.parentNode) pre.replaceWith(wrap);
        else code.replaceWith(wrap);
      }

      // collapse long
      const lineCount = lines.length;
      if (lineCount > 14 && !block.querySelector(".code-fold-btn")) {
        block.classList.add("is-collapsed");
        const fold = document.createElement("button");
        fold.type = "button";
        fold.className = "code-fold-btn";
        fold.textContent = `展开全部 ${lineCount} 行`;
        fold.onclick = () => {
          const collapsed = block.classList.toggle("is-collapsed");
          fold.textContent = collapsed
            ? `展开全部 ${lineCount} 行`
            : "收起";
        };
        block.appendChild(fold);
      }

      // pure copy
      if (!header.querySelector(".copy-pure-btn")) {
        const pure = document.createElement("button");
        pure.type = "button";
        pure.className = "copy-btn copy-pure-btn";
        pure.textContent = "纯代码";
        pure.title = "复制去掉 // 行注释后的代码";
        pure.onclick = async () => {
          const text = (block.querySelector(".code-body code, pre code, code") || code)
            .innerText;
          const cleaned = text
            .split("\n")
            .filter((l) => !/^\s*\/\//.test(l))
            .join("\n")
            .replace(/\n{3,}/g, "\n\n");
          try {
            await navigator.clipboard.writeText(cleaned);
            pure.textContent = "ok";
            setTimeout(() => (pure.textContent = "纯代码"), 1200);
          } catch {
            pure.textContent = "fail";
          }
        };
        header.appendChild(pure);
      }
    });
  }

  // ─── Chapter quizzes ───
  const QUIZZES = {
    ownership: [
      {
        q: "let t = s（s 是 String）之后，s 还能用吗？",
        options: ["能，只是复制", "不能，所有权已 move", "只有 mut 时不能"],
        a: 1,
      },
      {
        q: "离开作用域时谁负责释放堆内存？",
        options: ["手动 free", "垃圾回收器", "owner 的 Drop"],
        a: 2,
      },
      {
        q: "i32 赋值会 move 吗？",
        options: ["会", "不会，Copy 类型是复制", "只有引用会"],
        a: 1,
      },
    ],
    borrow: [
      {
        q: "同一时刻允许？",
        options: ["多个 &mut", "多个 & 或一个 &mut", "随意混用"],
        a: 1,
      },
      {
        q: "fn f(s: &String) 会拿走所有权吗？",
        options: ["会", "不会，只是借用", "只有 mut 才不会"],
        a: 1,
      },
      {
        q: "函数参数优先用？",
        options: ["String", "&String 总是最好", "&str 更灵活"],
        a: 2,
      },
    ],
    lifetime: [
      {
        q: "生命周期标注的作用？",
        options: ["延长变量存活", "描述引用之间关系给编译器", "开启 GC"],
        a: 1,
      },
      {
        q: "'static 应该？",
        options: ["报错就加", "仅当真活到程序结束", "等于全局可变"],
        a: 1,
      },
      {
        q: "返回局部变量的引用？",
        options: ["可以", "不行，会悬垂", "加 'a 就行"],
        a: 1,
      },
    ],
    traits: [
      {
        q: "T: Greet 是？",
        options: ["动态分发", "trait bound 静态分发", "宏"],
        a: 1,
      },
      {
        q: "&dyn Greet 多了什么？",
        options: ["只有数据指针", "数据指针 + vtable", "所有权转移"],
        a: 1,
      },
      {
        q: "#[derive(Debug)] 是？",
        options: ["运行时反射", "编译期生成 impl", "Cargo 插件"],
        a: 1,
      },
    ],
    errors: [
      {
        q: "库代码优先？",
        options: ["panic!", "返回 Result", "unwrap 一切"],
        a: 1,
      },
      {
        q: "? 运算符在 Err 时？",
        options: ["忽略", "提前 return Err", "转成 panic"],
        a: 1,
      },
      {
        q: "应用里快速拼错误常用？",
        options: ["anyhow", "只用 String", "永远 panic"],
        a: 0,
      },
    ],
    modules: [
      {
        q: "默认可见性？",
        options: ["全部 pub", "私有", "crate 内公开"],
        a: 1,
      },
      {
        q: "Package 可以同时有？",
        options: ["多个 lib", "一个 lib + 多个 bin", "不能有 bin"],
        a: 1,
      },
      {
        q: "use crate:: 从哪开始？",
        options: ["当前文件", "crate 根", "父模块"],
        a: 1,
      },
    ],
    cargo: [
      {
        q: "Workspace 共享？",
        options: ["各有 Cargo.lock", "一个 lock 和 target", "不能共享依赖"],
        a: 1,
      },
      {
        q: "path 依赖用于？",
        options: ["crates.io", "本地/工作区内 crate", "仅 git"],
        a: 1,
      },
      {
        q: "dev-dependencies 会？",
        options: ["打进发布产物", "仅测试/示例", "替代 [dependencies]"],
        a: 1,
      },
    ],
    binlib: [
      {
        q: "main.rs 应尽量？",
        options: ["塞满业务", "接线：解析参数、调 lib、处理错误", "禁止存在"],
        a: 1,
      },
      {
        q: "为何要 lib？",
        options: ["好看", "可测试可复用", "编译更快"],
        a: 1,
      },
      {
        q: "额外二进制放？",
        options: ["src/bin/", "只能一个 main", "tests/"],
        a: 0,
      },
    ],
    async: [
      {
        q: "async fn 返回？",
        options: ["立刻跑完的结果", "Future（状态机）", "线程句柄"],
        a: 1,
      },
      {
        q: ".await 时线程？",
        options: ["必须阻塞睡死", "可让出跑别的任务", "一定开新线程"],
        a: 1,
      },
      {
        q: "重 CPU 在 async 里？",
        options: ["直接算", "spawn_blocking / 别的线程池", "只能用 Rc"],
        a: 1,
      },
    ],
    workspace: [
      {
        q: "成员互相依赖要？",
        options: ["自动发现", "path 依赖写进 Cargo.toml", "同名即可"],
        a: 1,
      },
      {
        q: "cargo run -p server 含义？",
        options: ["跑全部", "只跑名为 server 的包", "发布 server"],
        a: 1,
      },
      {
        q: "依赖方向应？",
        options: ["随便双向", "单向，core 不依赖 app", "只有 app 之间"],
        a: 1,
      },
    ],
    testing: [
      {
        q: "#[cfg(test)] 模块？",
        options: ["总是编译", "仅测试时编译", "发布时强制"],
        a: 1,
      },
      {
        q: "集成测试放？",
        options: ["src/ 任意", "tests/ 目录", "必须 main.rs"],
        a: 1,
      },
      {
        q: "测 trait 实现常用？",
        options: ["只能真数据库", "mock / 内存实现注入", "禁止测 async"],
        a: 1,
      },
    ],
  };

  function mountQuizzes() {
    Object.keys(QUIZZES).forEach((secId) => {
      const sec = document.getElementById(secId);
      if (!sec || sec.querySelector(".chapter-quiz")) return;
      const questions = QUIZZES[secId];
      const box = document.createElement("div");
      box.className = "chapter-quiz";
      box.innerHTML = `
        <h3>本章检测 · 答对 ${questions.length} 题点亮侧边 ✓</h3>
        <div class="cq-list"></div>
        <div class="cq-status" data-st>${
          state.quizzes[secId] ? "已通过 ✓" : "尚未通过"
        }</div>`;
      const list = box.querySelector(".cq-list");
      const answers = {};
      questions.forEach((item, qi) => {
        const card = document.createElement("div");
        card.className = "cq-item";
        card.innerHTML = `<p class="cq-q">${qi + 1}. ${esc(item.q)}</p>`;
        item.options.forEach((opt, oi) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "quiz-option";
          b.textContent = opt;
          b.onclick = () => {
            if (card.dataset.locked) return;
            card.dataset.locked = "1";
            answers[qi] = oi;
            const ok = oi === item.a;
            b.classList.add(ok ? "correct" : "wrong");
            card.querySelectorAll("button").forEach((btn, j) => {
              if (j === item.a) btn.classList.add("correct");
            });
            if (Object.keys(answers).length === questions.length) {
              const pass = questions.every((q, i) => answers[i] === q.a);
              const st = box.querySelector("[data-st]");
              if (pass) {
                state.quizzes[secId] = true;
                save(state);
                paintNav();
                st.textContent = "全部正确 · 本章已点亮 ✓";
                st.classList.add("ok");
              } else {
                st.textContent = "有错 · 刷新本章可重做（或继续往下）";
                st.classList.add("bad");
              }
            }
          };
          card.appendChild(b);
        });
        list.appendChild(card);
      });
      const nav = sec.querySelector(".chapter-nav");
      if (nav) sec.insertBefore(box, nav);
      else sec.appendChild(box);
    });
  }

  // ─── Clickable knowledge map ───
  function initKnowledgeMap() {
    document.querySelectorAll("[data-map-link]").forEach((el) => {
      el.style.cursor = "pointer";
      el.addEventListener("click", () => {
        location.hash = el.getAttribute("data-map-link");
      });
    });
  }

  // ─── Repo browser ───
  const REPO_FILES = {
    "Cargo.toml": `[workspace]
resolver = "2"
members = ["crates/core", "crates/api", "crates/cli", "apps/server"]

[workspace.dependencies]
serde = { version = "1", features = ["derive"] }
tokio = { version = "1", features = ["full"] }
anyhow = "1"`,
    "crates/core/src/lib.rs": `pub mod domain;
pub mod ports;
pub mod services;

pub use domain::user::User;
pub use ports::user_repo::UserRepo;
pub use services::user_service::UserService;`,
    "crates/core/src/ports/user_repo.rs": `use crate::domain::user::User;
use async_trait::async_trait;

#[async_trait]
pub trait UserRepo: Send + Sync {
    async fn find_by_id(&self, id: &str) -> anyhow::Result<Option<User>>;
    async fn save(&self, user: &User) -> anyhow::Result<()>;
}`,
    "crates/core/src/domain/user.rs": `use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct User {
    pub id: String,
    pub name: String,
    pub email: String,
}`,
    "apps/server/src/main.rs": `use my_api::{describe_routes, UserDto};
use server::build_user_service;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let svc = build_user_service();
    let user = svc.register("1", "Ada", "ada@example.com").await?;
    println!("{:?}", UserDto::from(user));
    println!("routes: {:?}", describe_routes());
    Ok(())
}`,
    "apps/server/src/lib.rs": `// InMemoryUserRepo + build_user_service()
// bin 调 lib · lib 注入 dyn UserRepo`,
    ".github/workflows/ci.yml": `name: ci
on: [push, pull_request]
jobs:
  check:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: dtolnay/rust-toolchain@stable
        with:
          components: rustfmt, clippy
      - run: cargo fmt --all -- --check
      - run: cargo clippy --workspace --all-targets -- -D warnings
      - run: cargo test --workspace`,
  };

  function initRepoBrowser() {
    const root = document.getElementById("repo-browser");
    if (!root) return;
    const files = Object.keys(REPO_FILES);
    root.innerHTML = `
      <div class="repo-layout">
        <div class="repo-files" data-files></div>
        <pre class="repo-view" data-view>点左侧文件查看…</pre>
      </div>`;
    const fl = root.querySelector("[data-files]");
    const view = root.querySelector("[data-view]");
    fl.innerHTML = files
      .map(
        (f, i) =>
          `<button type="button" class="repo-file" data-f="${esc(f)}">${esc(f)}</button>`
      )
      .join("");
    fl.addEventListener("click", (e) => {
      const b = e.target.closest(".repo-file");
      if (!b) return;
      fl.querySelectorAll(".repo-file").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      view.textContent = REPO_FILES[b.dataset.f] || "";
    });
    fl.querySelector(".repo-file")?.click();
  }

  // ─── Reduced motion ───
  function initA11y() {
    const prefer = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (state.reducedMotion || prefer) {
      document.documentElement.classList.add("reduce-motion");
    }
    const btn = document.getElementById("motion-toggle");
    if (btn) {
      btn.textContent = document.documentElement.classList.contains("reduce-motion")
        ? "动效:关"
        : "动效:开";
      btn.onclick = () => {
        const on = document.documentElement.classList.toggle("reduce-motion");
        state.reducedMotion = on;
        save(state);
        btn.textContent = on ? "动效:关" : "动效:开";
      };
    }
  }

  // ─── Keyboard for labs ───
  function initLabKeys() {
    document.addEventListener("keydown", (e) => {
      if (e.target.matches("input, textarea")) return;
      const lab =
        document.querySelector(".playground:hover") ||
        document.querySelector(".playground:focus-within") ||
        document.querySelector(".section.visible .playground");
      if (!lab) return;
      if (e.code === "Space" && !e.repeat) {
        e.preventDefault();
        lab.querySelector(".pg-step")?.click();
      }
      if (e.key === "r" || e.key === "R") {
        if (e.metaKey || e.ctrlKey) return;
        lab.querySelector(".pg-run")?.click();
      }
    });
  }

  // ─── Topbar controls ───
  function initTopbar() {
    document.getElementById("lang-toggle")?.addEventListener("click", () => {
      state.lang = state.lang === "zh" ? "en" : "zh";
      save(state);
      applyLang();
    });
    document.getElementById("reset-progress")?.addEventListener("click", () => {
      if (confirm("清除阅读进度、测验与实验室记录？")) {
        state = defaultState();
        save(state);
        paintNav();
        location.reload();
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "/" && !e.target.matches("input, textarea")) {
        e.preventDefault();
        document.getElementById("site-search")?.focus();
      }
    });
  }

  function boot() {
    applyLang();
    paintNav();
    showResume();
    initSearch();
    enhanceCodeBlocks();
    mountQuizzes();
    initKnowledgeMap();
    initRepoBrowser();
    initA11y();
    initLabKeys();
    initTopbar();
    window.addEventListener("scroll", trackScroll, { passive: true });
    trackScroll();
    // re-enhance after a tick (dynamic content)
    setTimeout(enhanceCodeBlocks, 200);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
