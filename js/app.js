/* Rust Forge Tutorial — interactions */

(function () {
  "use strict";

  // ─── Sidebar / mobile ───
  const sidebar = document.getElementById("sidebar");
  const overlay = document.getElementById("sidebar-overlay");
  const menuBtn = document.getElementById("menu-btn");

  function openSidebar() {
    sidebar?.classList.add("open");
    overlay?.classList.add("show");
  }
  function closeSidebar() {
    sidebar?.classList.remove("open");
    overlay?.classList.remove("show");
  }

  menuBtn?.addEventListener("click", openSidebar);
  overlay?.addEventListener("click", closeSidebar);

  document.querySelectorAll(".nav-link").forEach((link) => {
    link.addEventListener("click", () => {
      if (window.innerWidth <= 900) closeSidebar();
    });
  });

  // ─── Progress + active nav ───
  const progressBar = document.getElementById("progress-bar");
  const chapterLabel = document.getElementById("chapter-label");
  const sections = [...document.querySelectorAll(".section[id]")];
  const navLinks = [...document.querySelectorAll(".nav-link")];

  function updateProgress() {
    const scrollTop = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
    if (progressBar) progressBar.style.width = `${Math.min(100, pct)}%`;

    let current = sections[0];
    for (const sec of sections) {
      const rect = sec.getBoundingClientRect();
      if (rect.top <= 120) current = sec;
    }
    if (current) {
      const id = current.id;
      navLinks.forEach((l) => {
        l.classList.toggle("active", l.getAttribute("href") === `#${id}`);
      });
      const title = current.querySelector("h2");
      if (chapterLabel && title) {
        const num = title.querySelector(".ch-num")?.textContent || "";
        const text = title.childNodes[title.childNodes.length - 1]?.textContent?.trim() || title.textContent;
        chapterLabel.innerHTML = num
          ? `<strong>${num}</strong> ${text.replace(num, "").trim()}`
          : text;
      }
    }
  }

  window.addEventListener("scroll", updateProgress, { passive: true });
  updateProgress();

  // ─── Section reveal ───
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) e.target.classList.add("visible");
      });
    },
    { threshold: 0.08 }
  );
  sections.forEach((s) => observer.observe(s));

  // ─── Tabs ───
  document.querySelectorAll("[data-tabs]").forEach((root) => {
    const btns = root.querySelectorAll(".tab-btn");
    const panels = root.querySelectorAll(".tab-panel");
    btns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.tab;
        btns.forEach((b) => b.classList.toggle("active", b === btn));
        panels.forEach((p) => p.classList.toggle("active", p.dataset.panel === id));
      });
    });
  });

  // ─── Copy code ───
  document.querySelectorAll(".code-block").forEach((block) => {
    const header = block.querySelector(".code-header");
    const code = block.querySelector("pre code, code");
    if (!header || !code) return;
    if (header.querySelector(".copy-btn")) return;
    const btn = document.createElement("button");
    btn.className = "copy-btn";
    btn.textContent = "copy";
    btn.addEventListener("click", async () => {
      try {
        const live =
          block.querySelector(".code-body code, pre code, code") || code;
        await navigator.clipboard.writeText(live.innerText);
        btn.textContent = "copied!";
        setTimeout(() => (btn.textContent = "copy"), 1500);
      } catch {
        btn.textContent = "fail";
      }
    });
    header.appendChild(btn);
  });

  // ─── Ownership interactive demo ───
  const demoStage = document.getElementById("own-stage");
  const demoStatus = document.getElementById("own-status");
  const demoBtns = document.querySelectorAll("[data-own]");

  const ownScenes = {
    create: {
      html: `
        <div class="memory-box owner">
          <div class="label">栈 · 变量 s</div>
          <div class="val">owner</div>
        </div>
        <div class="arrow-label"><span class="arr">→</span>拥有</div>
        <div class="memory-box owner">
          <div class="label">堆 · String</div>
          <div class="val">"hello"</div>
        </div>`,
      status: "ok",
      msg: "let s = String::from(\"hello\");  // s 是唯一所有者",
    },
    move: {
      html: `
        <div class="memory-box dropped">
          <div class="label">变量 s</div>
          <div class="val">✗ 已失效</div>
        </div>
        <div class="arrow-label"><span class="arr">⇢</span>move</div>
        <div class="memory-box moved owner">
          <div class="label">变量 t</div>
          <div class="val">owner</div>
        </div>
        <div class="arrow-label"><span class="arr">→</span></div>
        <div class="memory-box owner">
          <div class="label">堆 · String</div>
          <div class="val">"hello"</div>
        </div>`,
      status: "ok",
      msg: "let t = s;  // 所有权从 s 移到 t，s 不能再使用",
    },
    use_after: {
      html: `
        <div class="memory-box dropped">
          <div class="label">变量 s</div>
          <div class="val">✗ moved</div>
        </div>
        <div class="arrow-label" style="color:var(--danger)">✗ println!(s)</div>
        <div class="memory-box owner">
          <div class="label">变量 t</div>
          <div class="val">owner</div>
        </div>`,
      status: "err",
      msg: "error[E0382]: borrow of moved value: `s`  // 编译期拦截！",
    },
    borrow: {
      html: `
        <div class="memory-box owner">
          <div class="label">变量 s</div>
          <div class="val">owner</div>
        </div>
        <div class="arrow-label"><span class="arr">↔</span>&amp;s</div>
        <div class="memory-box borrowed">
          <div class="label">变量 r</div>
          <div class="val">&amp;String</div>
        </div>
        <div class="arrow-label"><span class="arr">→</span></div>
        <div class="memory-box owner">
          <div class="label">堆 · String</div>
          <div class="val">"hello"</div>
        </div>`,
      status: "ok",
      msg: "let r = &s;  // 借用：s 仍拥有数据，r 只是只读引用",
    },
    mut_borrow: {
      html: `
        <div class="memory-box owner">
          <div class="label">变量 s</div>
          <div class="val">owner</div>
        </div>
        <div class="arrow-label"><span class="arr">↔</span>&amp;mut</div>
        <div class="memory-box borrowed" style="border-color:var(--amber)">
          <div class="label">变量 m</div>
          <div class="val">&amp;mut String</div>
        </div>
        <div class="arrow-label"><span class="arr">→</span></div>
        <div class="memory-box owner">
          <div class="label">堆 · String</div>
          <div class="val">"hello!"</div>
        </div>`,
      status: "ok",
      msg: "let m = &mut s;  // 同一时刻只能有一个可变借用（或任意只读借用）",
    },
    drop: {
      html: `
        <div class="memory-box dropped">
          <div class="label">作用域结束</div>
          <div class="val">s dropped</div>
        </div>
        <div class="arrow-label"><span class="arr">↓</span>Drop</div>
        <div class="memory-box dropped">
          <div class="label">堆内存</div>
          <div class="val">已释放</div>
        </div>`,
      status: "ok",
      msg: "}  // 离开作用域自动调用 drop，无需 GC，也无需手动 free",
    },
  };

  function showOwn(key) {
    const scene = ownScenes[key];
    if (!scene || !demoStage || !demoStatus) return;
    demoStage.innerHTML = scene.html;
    demoStatus.textContent = scene.msg;
    demoStatus.className = `demo-status ${scene.status}`;
    demoBtns.forEach((b) => b.classList.toggle("active", b.dataset.own === key));
  }

  demoBtns.forEach((b) => b.addEventListener("click", () => showOwn(b.dataset.own)));
  if (demoStage) showOwn("create");

  // ─── Lifetime demo ───
  const ltBtns = document.querySelectorAll("[data-lt]");
  const ltValid = document.getElementById("lt-valid");
  const ltInvalid = document.getElementById("lt-invalid");
  const ltMsg = document.getElementById("lt-msg");

  ltBtns.forEach((b) => {
    b.addEventListener("click", () => {
      const mode = b.dataset.lt;
      ltBtns.forEach((x) => x.classList.toggle("active", x === b));
      if (mode === "valid") {
        ltValid.style.display = "block";
        ltInvalid.style.display = "none";
        if (ltMsg) {
          ltMsg.className = "demo-status ok";
          ltMsg.textContent = "数据 x 的生命周期 'b 覆盖引用 r 的 'a → 合法";
        }
      } else {
        ltValid.style.display = "none";
        ltInvalid.style.display = "block";
        if (ltMsg) {
          ltMsg.className = "demo-status err";
          ltMsg.textContent = "x 在内层作用域结束就 drop 了，但 r 还想在外层用 → 悬垂引用，编译失败";
        }
      }
    });
  });

  // ─── Quiz ───
  document.querySelectorAll(".quiz").forEach((quiz) => {
    const answer = quiz.dataset.answer;
    const feedback = quiz.querySelector(".quiz-feedback");
    quiz.querySelectorAll(".quiz-option").forEach((opt) => {
      opt.addEventListener("click", () => {
        if (quiz.dataset.locked) return;
        quiz.dataset.locked = "1";
        const correct = opt.dataset.value === answer;
        opt.classList.add(correct ? "correct" : "wrong");
        quiz.querySelectorAll(".quiz-option").forEach((o) => {
          if (o.dataset.value === answer) o.classList.add("correct");
        });
        if (feedback) {
          feedback.textContent = correct
            ? "✓ 正确！" + (quiz.dataset.explain || "")
            : "✗ 不对。" + (quiz.dataset.explain || "再想想所有权规则。");
        }
      });
    });
  });

  // ─── Async animation restart ───
  const asyncDemo = document.getElementById("async-anim");
  if (asyncDemo) {
    // CSS-driven; optional restart button
    document.getElementById("restart-async")?.addEventListener("click", () => {
      asyncDemo.querySelectorAll(".task-block").forEach((el) => {
        el.style.animation = "none";
        void el.offsetWidth;
        el.style.animation = "";
      });
    });
  }

  // Keyboard: j/k chapter nav via hash
  const sectionIds = sections.map((s) => s.id);
  document.addEventListener("keydown", (e) => {
    if (e.target.matches("input, textarea")) return;
    const hash = location.hash.slice(1) || sectionIds[0];
    const idx = sectionIds.indexOf(hash);
    if (e.key === "j" || e.key === "ArrowRight") {
      if (idx < sectionIds.length - 1) {
        location.hash = sectionIds[idx + 1];
      }
    } else if (e.key === "k" || e.key === "ArrowLeft") {
      if (idx > 0) location.hash = sectionIds[idx - 1];
    }
  });
})();
