/**
 * 增强实验室 1–7：
 * 1 双栏对比  2 可调参数  3 Playground 跳转
 * 4 Workspace 构建动画  5 错误翻译器
 * 6 Cargo 命令沙盒  7 Send/Sync 红绿灯
 */
(function () {
  "use strict";

  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function openPlayground(code) {
    const url =
      "https://play.rust-lang.org/?version=stable&mode=debug&edition=2021&code=" +
      encodeURIComponent(code);
    window.open(url, "_blank", "noopener,noreferrer");
  }

  window.RustPlaygroundOpen = openPlayground;

  // ─── 1. Dual compare labs ───
  const COMPARES = {
    "move-vs-clone": {
      title: "Move vs Clone：同一时刻两种写法",
      left: {
        label: "❌ 用已 move 的值",
        code: `fn main() {
    let s1 = String::from("hi");
    let s2 = s1; // move
    println!("{s1}"); // E0382
}`,
        steps: [
          {
            note: "s1 拥有堆上 \"hi\"",
            stack: "s1 → H1",
            heap: '"hi"',
            status: "ok",
            out: "",
          },
          {
            note: "move 后 s1 失效，s2 成为 owner",
            stack: "s1 ✗ · s2 → H1",
            heap: '"hi"',
            status: "ok",
            out: "",
          },
          {
            note: "使用 s1 → 编译错误，根本不会生成机器码",
            stack: "s1 ✗  · s2 owner",
            heap: '"hi"',
            status: "err",
            out: "error[E0382]: borrow of moved value: `s1`",
          },
        ],
      },
      right: {
        label: "✅ clone 后两边都能用",
        code: `fn main() {
    let s1 = String::from("hi");
    let s2 = s1.clone();
    println!("{s1} {s2}");
}`,
        steps: [
          {
            note: "s1 拥有堆上 \"hi\"",
            stack: "s1 → H1",
            heap: '"hi"',
            status: "ok",
            out: "",
          },
          {
            note: "clone 深拷贝出 H2，s1 仍有效",
            stack: "s1 → H1 · s2 → H2",
            heap: 'H1 "hi" · H2 "hi"',
            status: "ok",
            out: "",
          },
          {
            note: "两个变量都能打印（多花一份堆内存）",
            stack: "s1 · s2 都存活",
            heap: "两份数据",
            status: "ok",
            out: "hi hi",
          },
        ],
      },
    },
    "static-vs-dyn": {
      title: "静态分发 vs 动态分发",
      left: {
        label: "静态 · 泛型 T: Greet",
        code: `fn say<T: Greet>(x: &T) {
    println!("{}", x.greet());
}`,
        steps: [
          {
            note: "编译期：每个具体类型生成一份 say 代码（单态化）",
            stack: "say::<User>",
            heap: "无 vtable",
            status: "ok",
            out: "",
          },
          {
            note: "调用 greet 是直接函数调用，可内联",
            stack: "call User::greet",
            heap: "—",
            status: "ok",
            out: "Hi, Ada",
          },
          {
            note: "零成本：运行期无查找开销；二进制可能更大",
            stack: "done",
            heap: "—",
            status: "ok",
            out: "Hi, Ada",
          },
        ],
      },
      right: {
        label: "动态 · &dyn Greet",
        code: `fn say_dyn(x: &dyn Greet) {
    println!("{}", x.greet());
}`,
        steps: [
          {
            note: "参数是胖指针：数据地址 + vtable 地址",
            stack: "x: { data*, vtable* }",
            heap: "vtable → greet",
            status: "ok",
            out: "",
          },
          {
            note: "运行期查 vtable 再调 greet",
            stack: "indirect call",
            heap: "vtable",
            status: "ok",
            out: "Hi, Ada",
          },
          {
            note: "一份代码服务所有类型；有间接调用开销",
            stack: "done",
            heap: "vtable 常驻",
            status: "ok",
            out: "Hi, Ada",
          },
        ],
      },
    },
  };

  function mountCompare(root) {
    const conf = COMPARES[root.dataset.compare];
    if (!conf) return;
    let idx = -1;
    let timer = null;

    root.innerHTML = `
      <div class="xlab">
        <div class="xlab-bar">
          <div class="xlab-title"><span class="pg-badge">1 · 对比</span> ${esc(conf.title)}</div>
          <div class="pg-actions">
            <button type="button" class="pg-btn pg-run x-run">▶ Run 同步</button>
            <button type="button" class="pg-btn pg-step x-step">⏭ Step</button>
            <button type="button" class="pg-btn x-reset">↺</button>
          </div>
        </div>
        <div class="dual-grid">
          <div class="dual-pane dual-bad">
            <div class="dual-head">${esc(conf.left.label)}</div>
            <pre class="dual-code">${esc(conf.left.code)}</pre>
            <div class="dual-meta">
              <div class="dual-row"><b>栈</b> <span data-ls>—</span></div>
              <div class="dual-row"><b>堆</b> <span data-lh>—</span></div>
              <div class="dual-note" data-ln>—</div>
              <pre class="dual-out" data-lo></pre>
            </div>
          </div>
          <div class="dual-pane dual-good">
            <div class="dual-head">${esc(conf.right.label)}</div>
            <pre class="dual-code">${esc(conf.right.code)}</pre>
            <div class="dual-meta">
              <div class="dual-row"><b>栈</b> <span data-rs>—</span></div>
              <div class="dual-row"><b>堆</b> <span data-rh>—</span></div>
              <div class="dual-note" data-rn>—</div>
              <pre class="dual-out" data-ro></pre>
            </div>
          </div>
        </div>
        <div class="xlab-foot"><span data-prog>0 / ${conf.left.steps.length}</span>
          <button type="button" class="pg-btn" data-play-left>↗ 左栏 Playground</button>
          <button type="button" class="pg-btn" data-play-right>↗ 右栏 Playground</button>
        </div>
      </div>`;

    const L = conf.left.steps;
    const R = conf.right.steps;
    const els = {
      ls: root.querySelector("[data-ls]"),
      lh: root.querySelector("[data-lh]"),
      ln: root.querySelector("[data-ln]"),
      lo: root.querySelector("[data-lo]"),
      rs: root.querySelector("[data-rs]"),
      rh: root.querySelector("[data-rh]"),
      rn: root.querySelector("[data-rn]"),
      ro: root.querySelector("[data-ro]"),
      prog: root.querySelector("[data-prog]"),
    };

    function paint() {
      if (idx < 0) {
        els.ls.textContent = els.rs.textContent = "—";
        els.lh.textContent = els.rh.textContent = "—";
        els.ln.textContent = els.rn.textContent = "点击 Run / Step 同步对比";
        els.lo.textContent = els.ro.textContent = "";
        els.lo.className = els.ro.className = "dual-out";
        els.prog.textContent = `0 / ${L.length}`;
        return;
      }
      const a = L[idx];
      const b = R[idx];
      els.ls.textContent = a.stack;
      els.lh.textContent = a.heap;
      els.ln.textContent = a.note;
      els.lo.textContent = a.out || "（无输出）";
      els.lo.className = "dual-out " + (a.status === "err" ? "is-err" : "is-ok");
      els.rs.textContent = b.stack;
      els.rh.textContent = b.heap;
      els.rn.textContent = b.note;
      els.ro.textContent = b.out || "（无输出）";
      els.ro.className = "dual-out " + (b.status === "err" ? "is-err" : "is-ok");
      els.prog.textContent = `${idx + 1} / ${L.length}`;
    }

    function step() {
      if (idx >= L.length - 1) {
        idx = -1;
      }
      idx++;
      paint();
      return idx < L.length - 1;
    }

    root.querySelector(".x-step").onclick = () => {
      clearInterval(timer);
      timer = null;
      step();
    };
    root.querySelector(".x-run").onclick = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
        return;
      }
      if (idx >= L.length - 1) idx = -1;
      step();
      timer = setInterval(() => {
        if (!step()) {
          clearInterval(timer);
          timer = null;
        }
      }, 1000);
    };
    root.querySelector(".x-reset").onclick = () => {
      clearInterval(timer);
      timer = null;
      idx = -1;
      paint();
    };
    root.querySelector("[data-play-left]").onclick = () =>
      openPlayground(conf.left.code);
    root.querySelector("[data-play-right]").onclick = () =>
      openPlayground(conf.right.code);
    paint();
  }

  // ─── 2. Parametric lab ───
  function mountParam(root) {
    root.innerHTML = `
      <div class="xlab">
        <div class="xlab-bar">
          <div class="xlab-title"><span class="pg-badge">2 · 参数</span> 改参数，看借用结果变不变</div>
          <div class="pg-actions">
            <button type="button" class="pg-btn pg-run" data-go>▶ 分析</button>
            <button type="button" class="pg-btn" data-play>↗ Playground</button>
          </div>
        </div>
        <div class="param-form">
          <label>字符串内容
            <input type="text" data-str value="hello" maxlength="24" />
          </label>
          <label class="chk"><input type="checkbox" data-mut /> 变量 mut</label>
          <label class="chk"><input type="checkbox" data-shared checked /> 先取不可变借用 &amp;s</label>
          <label class="chk"><input type="checkbox" data-mutbor /> 再取可变借用 &amp;mut s</label>
          <label class="chk"><input type="checkbox" data-useboth /> 同时使用两个借用打印</label>
        </div>
        <pre class="param-code" data-code></pre>
        <div class="param-result" data-res></div>
        <div class="param-mem" data-mem></div>
      </div>`;

    const str = root.querySelector("[data-str]");
    const mut = root.querySelector("[data-mut]");
    const shared = root.querySelector("[data-shared]");
    const mutbor = root.querySelector("[data-mutbor]");
    const useboth = root.querySelector("[data-useboth]");
    const codeEl = root.querySelector("[data-code]");
    const res = root.querySelector("[data-res]");
    const mem = root.querySelector("[data-mem]");

    function buildCode() {
      const s = str.value || "hello";
      const lines = ["fn main() {"];
      lines.push(
        mut.checked
          ? `    let mut s = String::from("${s}");`
          : `    let s = String::from("${s}");`
      );
      if (shared.checked) lines.push("    let r1 = &s;");
      if (mutbor.checked) lines.push("    let r2 = &mut s;");
      if (useboth.checked && shared.checked && mutbor.checked) {
        lines.push('    println!("{r1} {r2}");');
      } else if (shared.checked) {
        lines.push('    println!("{r1}");');
      } else if (mutbor.checked) {
        lines.push('    println!("{r2}");');
      } else {
        lines.push('    println!("{s}");');
      }
      lines.push("}");
      return lines.join("\n");
    }

    function analyze() {
      const code = buildCode();
      codeEl.textContent = code;

      let ok = true;
      let msg = "";
      let mechanism = "";

      if (mutbor.checked && !mut.checked) {
        ok = false;
        msg = "error[E0596]: cannot borrow `s` as mutable, as it is not declared as mutable";
        mechanism = "要 &mut s，变量本身必须是 let mut s。";
      } else if (shared.checked && mutbor.checked && useboth.checked) {
        ok = false;
        msg =
          "error[E0502]: cannot borrow `s` as mutable because it is also borrowed as immutable";
        mechanism =
          "r1 的不可变借用在 println 时仍活跃，不能同时存在 &mut。把 r1 用完再取 &mut，或不要同时打印。";
      } else if (shared.checked && mutbor.checked && !useboth.checked) {
        // NLL: if r1 not used after r2, might be ok depending on order
        // In our code r1 is created then r2 - if we only print r2, r1 might still be considered live until end of scope in simple model
        // Actually with NLL, if r1 is never used after creation and before r2... r1 is unused so it's ok in modern Rust if r1 is never used.
        // Our generated code if !useboth and both: we only println r2, r1 is unused - compiles with warning unused.
        ok = true;
        msg = "编译通过（r1 未在 &mut 之后使用；NLL 允许）。可能有 unused warning。";
        mechanism = "非词法生命周期：借用在最后一次使用后结束，不是整块 {}。";
      } else if (mutbor.checked) {
        ok = true;
        msg = "编译通过：独占可变借用。";
        mechanism = "同一时刻只有一个 &mut，可以改数据。";
      } else if (shared.checked) {
        ok = true;
        msg = "编译通过：只读借用，s 仍是 owner。";
        mechanism = "可以有很多个 &T 同时存在。";
      } else {
        ok = true;
        msg = "编译通过：仅使用 owner。";
        mechanism = "没有借用，最简单。";
      }

      res.className = "param-result " + (ok ? "is-ok" : "is-err");
      res.innerHTML = `<strong>${ok ? "✓ 通过" : "✕ 拒绝"}</strong><pre>${esc(msg)}</pre><p>${esc(mechanism)}</p>`;

      const heap = `"${str.value || "hello"}"`;
      let arrows = "s owns " + heap;
      if (shared.checked) arrows += " · r1 → 只读借用";
      if (mutbor.checked && mut.checked && ok) arrows += " · r2 → 可变借用";
      if (!ok && mutbor.checked) arrows += " · r2 被拒绝";
      mem.innerHTML = `
        <svg viewBox="0 0 560 100" class="pg-mem-svg">
          <rect x="20" y="25" width="140" height="50" rx="8" fill="#1a2029" stroke="${ok ? "#e05d38" : "#e05a5a"}" stroke-width="1.5"/>
          <text x="90" y="48" text-anchor="middle" fill="#e8e4dc" font-size="12" font-family="JetBrains Mono,monospace">s ${mut.checked ? "mut" : ""}</text>
          <text x="90" y="64" text-anchor="middle" fill="#8b939e" font-size="10">owner</text>
          <text x="200" y="55" fill="#5ba3d9" font-size="14">→</text>
          <rect x="230" y="25" width="160" height="50" rx="8" fill="rgba(224,93,56,0.1)" stroke="#e05d38"/>
          <text x="310" y="55" text-anchor="middle" fill="#e05d38" font-size="13" font-family="JetBrains Mono,monospace">${esc(heap)}</text>
          <text x="20" y="95" fill="#8b939e" font-size="11">${esc(arrows)}</text>
        </svg>`;
    }

    root.querySelector("[data-go]").onclick = analyze;
    root.querySelector("[data-play]").onclick = () => openPlayground(buildCode());
    [str, mut, shared, mutbor, useboth].forEach((el) =>
      el.addEventListener("change", analyze)
    );
    str.addEventListener("input", analyze);
    analyze();
  }

  // ─── 4. Workspace build animation ───
  function mountWsBuild(root) {
    const stages = [
      {
        id: "core",
        label: "my-core",
        kind: "rlib",
        detail: "编译领域库 → target/.../libmy_core.rlib",
        deps: [],
      },
      {
        id: "api",
        label: "my-api",
        kind: "rlib",
        detail: "依赖 core 已就绪 → libmy_api.rlib",
        deps: ["core"],
      },
      {
        id: "cli",
        label: "my-cli",
        kind: "bin",
        detail: "链接 core → 可执行文件 my-cli",
        deps: ["core"],
      },
      {
        id: "server",
        label: "server",
        kind: "bin+lib",
        detail: "先编 server lib，再链 bin；依赖 core+api",
        deps: ["core", "api"],
      },
    ];

    root.innerHTML = `
      <div class="xlab">
        <div class="xlab-bar">
          <div class="xlab-title"><span class="pg-badge">4 · Build</span> cargo build --workspace 模拟</div>
          <div class="pg-actions">
            <button type="button" class="pg-btn pg-run" data-run>▶ 构建</button>
            <button type="button" class="pg-btn" data-reset>↺</button>
          </div>
        </div>
        <div class="ws-graph" data-graph></div>
        <pre class="ws-log" data-log>$ cargo build --workspace\n（点击构建开始）</pre>
        <p class="ws-hint" data-hint>依赖只能单向：core → api / cli / server。无环依赖。</p>
      </div>`;

    const graph = root.querySelector("[data-graph]");
    const log = root.querySelector("[data-log]");
    const hint = root.querySelector("[data-hint]");

    function render(active, done) {
      graph.innerHTML = stages
        .map((s) => {
          let st = "todo";
          if (done.has(s.id)) st = "done";
          if (active === s.id) st = "active";
          return `<div class="ws-node ${st}" data-id="${s.id}">
            <div class="ws-name">${esc(s.label)}</div>
            <div class="ws-kind">${esc(s.kind)}</div>
          </div>`;
        })
        .join('<div class="ws-arrow">→</div>');
    }

    let timer = null;
    function reset() {
      clearTimeout(timer);
      render(null, new Set());
      log.textContent = "$ cargo build --workspace\n（点击构建开始）";
      hint.textContent = "依赖只能单向：core → api / cli / server。无环依赖。";
    }

    root.querySelector("[data-run]").onclick = () => {
      reset();
      const done = new Set();
      let i = 0;
      log.textContent = "$ cargo build --workspace\n";
      function next() {
        if (i >= stages.length) {
          log.textContent += "\n    Finished dev [unoptimized + debuginfo] target(s)\n";
          hint.textContent =
            "完成：共享一个 target/ 与 Cargo.lock；-p server 可只编依赖闭包。";
          render(null, done);
          return;
        }
        const s = stages[i];
        render(s.id, done);
        log.textContent += `   Compiling ${s.label} v0.1.0\n`;
        hint.textContent = s.detail;
        timer = setTimeout(() => {
          done.add(s.id);
          i++;
          render(null, done);
          next();
        }, 900);
      }
      next();
    };
    root.querySelector("[data-reset]").onclick = reset;
    reset();
  }

  // ─── 5. Error translator ───
  const ERRORS = [
    {
      code: "E0382",
      title: "borrow of moved value",
      raw: "error[E0382]: borrow of moved value: `s`",
      plain:
        "你把 s 的所有权已经挪走了（赋值或传入吃掉 String 的函数），却还想再用 s。",
      fix: "1) 改成借用 fn f(s: &String)\n2) 需要两份时 s.clone()\n3) 重构让只有一方拥有",
      sample: `fn main() {
    let s = String::from("a");
    let t = s;
    println!("{s}"); // E0382
}`,
    },
    {
      code: "E0502",
      title: "cannot borrow as mutable … immutable",
      raw: "error[E0502]: cannot borrow `s` as mutable because it is also borrowed as immutable",
      plain:
        "已经有人拿着只读借用 &s 时，你又想 &mut s。读写不能同时发生。",
      fix: "缩短不可变借用的使用区间：先读完再用 &mut；或拆开作用域。",
      sample: `fn main() {
    let mut s = String::from("a");
    let r = &s;
    let m = &mut s; // E0502
    println!("{r} {m}");
}`,
    },
    {
      code: "E0597",
      title: "does not live long enough",
      raw: "error[E0597]: `x` does not live long enough",
      plain:
        "引用比它指向的数据活得更久——数据已经销毁，引用还想指着（悬垂）。",
      fix: "拉长数据寿命，或缩短引用寿命；函数不要返回指向局部变量的引用。",
      sample: `fn main() {
    let r;
    {
        let x = 5;
        r = &x;
    }
    println!("{r}"); // E0597
}`,
    },
    {
      code: "E0596",
      title: "cannot borrow as mutable",
      raw: "error[E0596]: cannot borrow `s` as mutable, as it is not declared as mutable",
      plain: "变量不是 mut，却要 &mut 或修改它。",
      fix: "写成 let mut s = ...",
      sample: `fn main() {
    let s = String::from("a");
    s.push('!'); // E0596
}`,
    },
    {
      code: "E0308",
      title: "mismatched types",
      raw: "error[E0308]: mismatched types\nexpected `i32`, found `String`",
      plain: "类型对不上：函数/变量期望 A，你给了 B。",
      fix: "改类型、加转换（.parse()、as、From/Into）、或改函数签名。",
      sample: `fn main() {
    let n: i32 = String::from("1"); // E0308
}`,
    },
    {
      code: "E0277",
      title: "trait bound not satisfied",
      raw: "error[E0277]: the trait bound `T: std::fmt::Display` is not satisfied",
      plain: "泛型 T 缺少某个 trait（能力）。比如 println!(\"{}\") 需要 Display。",
      fix: "给 T 加 bound：fn f<T: Display>(x: T)，或换用 {:?} + Debug。",
      sample: `fn show<T>(x: T) {
    println!("{x}"); // 需要 Display
}`,
    },
  ];

  function mountErrors(root) {
    root.innerHTML = `
      <div class="xlab">
        <div class="xlab-bar">
          <div class="xlab-title"><span class="pg-badge">5 · 错误</span> 编译器在骂什么？</div>
        </div>
        <div class="err-list" data-list></div>
        <div class="err-detail" data-detail>
          <p class="err-placeholder">点左侧错误码，看大白话解释与改法。</p>
        </div>
      </div>`;
    const list = root.querySelector("[data-list]");
    const detail = root.querySelector("[data-detail]");
    list.innerHTML = ERRORS.map(
      (e, i) =>
        `<button type="button" class="err-item" data-i="${i}"><code>${e.code}</code> ${esc(e.title)}</button>`
    ).join("");

    list.addEventListener("click", (ev) => {
      const btn = ev.target.closest(".err-item");
      if (!btn) return;
      list.querySelectorAll(".err-item").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const e = ERRORS[+btn.dataset.i];
      detail.innerHTML = `
        <div class="err-raw">${esc(e.raw)}</div>
        <h4>大白话</h4>
        <p>${esc(e.plain)}</p>
        <h4>怎么改</h4>
        <pre class="err-fix">${esc(e.fix)}</pre>
        <h4>最小复现</h4>
        <pre class="dual-code">${esc(e.sample)}</pre>
        <button type="button" class="pg-btn pg-run" data-play>↗ 在 Playground 复现</button>`;
      detail.querySelector("[data-play]").onclick = () => openPlayground(e.sample);
    });
  }

  // ─── 6. Cargo sandbox ───
  function mountCargo(root) {
    const state = {
      cwd: "hello",
      files: {
        "Cargo.toml": `[package]
name = "hello"
version = "0.1.0"
edition = "2021"

[dependencies]
`,
        "src/main.rs": `fn main() {
    println!("Hello, world!");
}
`,
      },
      deps: [],
    };

    root.innerHTML = `
      <div class="xlab">
        <div class="xlab-bar">
          <div class="xlab-title"><span class="pg-badge">6 · Cargo</span> 假终端 · 试 cargo 命令</div>
        </div>
        <div class="cargo-layout">
          <div class="cargo-term">
            <div class="cargo-out" data-out></div>
            <div class="cargo-input-row">
              <span class="cargo-ps">$</span>
              <input type="text" class="cargo-in" data-in placeholder="cargo add serde --features derive" spellcheck="false" />
              <button type="button" class="pg-btn" data-enter>↵</button>
            </div>
            <div class="cargo-hints">
              <button type="button" class="lab-chip" data-cmd="cargo tree">cargo tree</button>
              <button type="button" class="lab-chip" data-cmd="cargo add serde --features derive">cargo add serde</button>
              <button type="button" class="lab-chip" data-cmd="cargo new utils --lib">cargo new utils --lib</button>
              <button type="button" class="lab-chip" data-cmd="cargo build">cargo build</button>
              <button type="button" class="lab-chip" data-cmd="ls">ls</button>
              <button type="button" class="lab-chip" data-cmd="cat Cargo.toml">cat Cargo.toml</button>
              <button type="button" class="lab-chip" data-cmd="help">help</button>
            </div>
          </div>
          <div class="cargo-tree" data-tree></div>
        </div>
      </div>`;

    const out = root.querySelector("[data-out]");
    const input = root.querySelector("[data-in]");
    const tree = root.querySelector("[data-tree]");

    function print(line) {
      out.textContent += line + "\n";
      out.scrollTop = out.scrollHeight;
    }

    function refreshTree() {
      const names = Object.keys(state.files).sort();
      let html = `<div class="file-tree"><span class="dir">${esc(state.cwd)}/</span>\n`;
      const dirs = new Set();
      names.forEach((n) => {
        const parts = n.split("/");
        if (parts.length > 1) dirs.add(parts[0]);
      });
      [...dirs].sort().forEach((d) => {
        html += `├── <span class="dir">${esc(d)}/</span>\n`;
        names
          .filter((n) => n.startsWith(d + "/"))
          .forEach((n, i, arr) => {
            const leaf = n.slice(d.length + 1);
            const last = i === arr.length - 1;
            html += `│   ${last ? "└" : "├"}── <span class="file">${esc(leaf)}</span>\n`;
          });
      });
      names
        .filter((n) => !n.includes("/"))
        .forEach((n, i, arr) => {
          const last = i === arr.length - 1 && dirs.size === 0;
          // simplistic
          html += `├── <span class="file">${esc(n)}</span>\n`;
        });
      html += `</div><p class="ws-hint">依赖: ${state.deps.length ? state.deps.join(", ") : "（无）"}</p>`;
      tree.innerHTML = html;
    }

    function rebuildToml() {
      let deps = "";
      state.deps.forEach((d) => {
        if (d === "serde+derive") {
          deps += 'serde = { version = "1", features = ["derive"] }\n';
        } else {
          deps += `${d} = "1"\n`;
        }
      });
      state.files["Cargo.toml"] = `[package]
name = "hello"
version = "0.1.0"
edition = "2021"

[dependencies]
${deps}`;
    }

    function run(cmd) {
      const c = cmd.trim();
      if (!c) return;
      print(`$ ${c}`);
      const parts = c.split(/\s+/);

      if (c === "help") {
        print(
          "支持: ls | cat <file> | cargo build | cargo add <crate> [--features x] | cargo new <name> --lib | cargo tree | clear"
        );
      } else if (c === "clear") {
        out.textContent = "";
      } else if (c === "ls") {
        print(Object.keys(state.files).sort().join("\n"));
      } else if (parts[0] === "cat" && parts[1]) {
        const f = state.files[parts[1]];
        print(f != null ? f : `cat: ${parts[1]}: No such file`);
      } else if (c === "cargo build" || c === "cargo run") {
        print("   Compiling hello v0.1.0");
        state.deps.forEach((d) => print(`   Compiling ${d.split("+")[0]}`));
        print("    Finished dev [unoptimized + debuginfo]");
        if (c === "cargo run") {
          print("     Running `target/debug/hello`");
          print("Hello, world!");
        }
      } else if (parts[0] === "cargo" && parts[1] === "add") {
        const name = parts[2];
        if (!name) {
          print("error: must specify a package");
        } else {
          const feat =
            parts.includes("--features") || parts.includes("-F")
              ? parts[parts.indexOf("--features") + 1] ||
                parts[parts.indexOf("-F") + 1]
              : null;
          const key = feat ? `${name}+${feat}` : name;
          if (!state.deps.includes(key) && !state.deps.includes(name)) {
            state.deps.push(feat === "derive" && name === "serde" ? "serde+derive" : name);
          }
          rebuildToml();
          print(`    Updating crates.io index`);
          print(`      Adding ${name} v1 to dependencies`);
        }
      } else if (parts[0] === "cargo" && parts[1] === "new") {
        const name = parts[2] || "pkg";
        const lib = parts.includes("--lib");
        if (lib) {
          state.files[`../${name}/Cargo.toml`] = `[package]\nname = "${name}"\nversion = "0.1.0"\nedition = "2021"\n`;
          state.files[`../${name}/src/lib.rs`] = `pub fn add(a: i32, b: i32) -> i32 {\n    a + b\n}\n`;
          print(`    Created library \`${name}\` package`);
          print(`（示意：真实环境会在工作区目录创建；此处写入虚拟文件）`);
        } else {
          print(`    Created binary \`${name}\` package`);
        }
      } else if (c === "cargo tree") {
        print("hello v0.1.0");
        state.deps.forEach((d, i) => {
          const last = i === state.deps.length - 1;
          print(`${last ? "└" : "├"}── ${d.split("+")[0]} v1`);
        });
        if (!state.deps.length) print("（无依赖）");
      } else {
        print(`sim: 未知命令（输入 help 查看）`);
      }
      refreshTree();
    }

    root.querySelector("[data-enter]").onclick = () => {
      run(input.value);
      input.value = "";
      input.focus();
    };
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        run(input.value);
        input.value = "";
      }
    });
    root.querySelectorAll("[data-cmd]").forEach((b) => {
      b.onclick = () => run(b.dataset.cmd);
    });
    print("Rust Forge Cargo Simulator · 输入 help");
    refreshTree();
  }

  // ─── 7. Send / Sync traffic lights ───
  const SEND_SYNC = [
    { ty: "i32", send: true, sync: true, why: "纯值，无共享可变" },
    { ty: "String", send: true, sync: true, why: "独占所有权可搬家到其它线程" },
    { ty: "Rc<T>", send: false, sync: false, why: "引用计数非原子，跨线程不安全" },
    { ty: "Arc<T>", send: true, sync: true, why: "原子引用计数；T 也需 Send/Sync" },
    { ty: "Arc<Mutex<T>>", send: true, sync: true, why: "企业标配共享可变状态" },
    { ty: "Rc<RefCell<T>>", send: false, sync: false, why: "单线程内部可变" },
    { ty: "*mut T 裸指针", send: false, sync: false, why: "默认不自动实现，需 unsafe 自己保证" },
    { ty: "&T (T: Sync)", send: true, sync: true, why: "共享引用可跨线程读" },
    { ty: "&mut T", send: true, sync: false, why: "可发送独占借用；Sync 对 &mut 无意义（不能共享）" },
    { ty: "Cell<T>", send: true, sync: false, why: "可 Send（若 T: Send）但不能多线程共享" },
  ];

  function mountSendSync(root) {
    root.innerHTML = `
      <div class="xlab">
        <div class="xlab-bar">
          <div class="xlab-title"><span class="pg-badge">7 · 线程</span> Send / Sync 红绿灯</div>
        </div>
        <p class="pg-concept" style="border:none">
          <b>Send</b>：所有权可以搬到另一个线程。<b>Sync</b>：可以安全地被多线程共享引用（&T 是 Send）。
          点一行看动画。
        </p>
        <div class="ss-table" data-ss></div>
        <div class="ss-stage" data-stage>
          <div class="ss-thread">Thread A</div>
          <div class="ss-wire" data-wire></div>
          <div class="ss-thread">Thread B</div>
        </div>
        <p class="ws-hint" data-why>选择一个类型…</p>
      </div>`;

    const table = root.querySelector("[data-ss]");
    const wire = root.querySelector("[data-wire]");
    const why = root.querySelector("[data-why]");

    table.innerHTML = `
      <div class="ss-row ss-head"><span>类型</span><span>Send</span><span>Sync</span></div>
      ${SEND_SYNC.map(
        (r, i) => `
        <button type="button" class="ss-row" data-i="${i}">
          <span><code>${esc(r.ty)}</code></span>
          <span class="light ${r.send ? "green" : "red"}">${r.send ? "●" : "●"}</span>
          <span class="light ${r.sync ? "green" : "red"}">${r.sync ? "●" : "●"}</span>
        </button>`
      ).join("")}`;

    table.addEventListener("click", (ev) => {
      const row = ev.target.closest(".ss-row[data-i]");
      if (!row) return;
      table.querySelectorAll(".ss-row").forEach((r) => r.classList.remove("active"));
      row.classList.add("active");
      const r = SEND_SYNC[+row.dataset.i];
      why.textContent = r.why;
      wire.innerHTML = "";
      if (r.send) {
        wire.innerHTML = `<div class="ss-packet send">move / Send ✓</div>`;
      } else {
        wire.innerHTML = `<div class="ss-packet nosend">禁止跨线程 ✕</div>`;
      }
      if (r.sync) {
        wire.innerHTML += `<div class="ss-packet sync">共享 &amp;T · Sync ✓</div>`;
      }
    });
  }

  // ─── Boot ───
  function init() {
    document.querySelectorAll("[data-compare]").forEach(mountCompare);
    document.querySelectorAll("[data-param-lab]").forEach(mountParam);
    document.querySelectorAll("[data-ws-build]").forEach(mountWsBuild);
    document.querySelectorAll("[data-err-lab]").forEach(mountErrors);
    document.querySelectorAll("[data-cargo-lab]").forEach(mountCargo);
    document.querySelectorAll("[data-sendsync]").forEach(mountSendSync);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
