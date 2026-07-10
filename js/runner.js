/**
 * 交互式逐步执行器：Run / Step / Reset
 * 同步展示：代码高亮 · 栈/堆内存 · 生命周期阶段 · 机制说明 · 控制台
 */
(function () {
  "use strict";

  const PHASE_META = {
    enter: { color: "#5ba3d9", icon: "→" },
    alloc: { color: "#e05d38", icon: "◆" },
    move: { color: "#e8a84a", icon: "⇢" },
    borrow: { color: "#5ba3d9", icon: "↔" },
    unborrow: { color: "#3dba8b", icon: "↩" },
    run: { color: "#3dba8b", icon: "▶" },
    await: { color: "#9b7ed9", icon: "⏸" },
    wake: { color: "#e8a84a", icon: "⚡" },
    clone: { color: "#c4785a", icon: "⊕" },
    drop: { color: "#8b939e", icon: "⌫" },
    exit: { color: "#8b939e", icon: "■" },
    error: { color: "#e05a5a", icon: "✕" },
  };

  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function kindClass(kind) {
    return (
      {
        owner: "mem-owner",
        borrow: "mem-borrow",
        moved: "mem-moved",
        frame: "mem-frame",
        copy: "mem-copy",
        uninit: "mem-uninit",
        error: "mem-error",
      }[kind] || "mem-frame"
    );
  }

  function renderCode(code, highlightLine) {
    const lines = code.replace(/\n$/, "").split("\n");
    return lines
      .map((line, i) => {
        const n = i + 1;
        const active = n === highlightLine ? " is-active" : "";
        return `<div class="pg-line${active}" data-ln="${n}"><span class="pg-ln">${n}</span><span class="pg-src">${esc(line) || " "}</span></div>`;
      })
      .join("");
  }

  function renderMemorySvg(step) {
    const stack = step.stack || [];
    const heap = step.heap || [];
    const refs = step.refs || [];
    const W = 640;
    const stackH = Math.max(120, 36 + stack.length * 36);
    const heapH = Math.max(120, 36 + heap.length * 44);
    const H = Math.max(stackH, heapH) + 50;

    const stackBoxes = stack
      .map((item, i) => {
        const y = 40 + i * 36;
        const cls = kindClass(item.kind);
        const colors = {
          "mem-owner": "#e05d38",
          "mem-borrow": "#5ba3d9",
          "mem-moved": "#5c6570",
          "mem-frame": "#3d4a5c",
          "mem-copy": "#3dba8b",
          "mem-uninit": "#e8a84a",
          "mem-error": "#e05a5a",
        };
        const stroke = colors[cls] || "#3d4a5c";
        return `
          <g class="svg-float" style="animation-delay:${i * 0.05}s">
            <rect x="24" y="${y}" width="200" height="30" rx="6"
              fill="#1a2029" stroke="${stroke}" stroke-width="1.5"
              ${item.kind === "moved" ? 'stroke-dasharray="4 3" opacity="0.55"' : ""}
              ${item.kind === "error" ? 'fill="rgba(224,90,90,0.12)"' : ""}/>
            <text x="34" y="${y + 14}" fill="${stroke}" font-size="11" font-family="JetBrains Mono,monospace" font-weight="600">${esc(item.name)}</text>
            <text x="34" y="${y + 25}" fill="#8b939e" font-size="9" font-family="Source Sans 3,sans-serif">${esc(item.detail || "")}</text>
          </g>`;
      })
      .join("");

    const heapBoxes = heap
      .map((item, i) => {
        const y = 40 + i * 44;
        return `
          <g>
            <rect x="400" y="${y}" width="210" height="38" rx="6"
              fill="rgba(224,93,56,0.08)" stroke="#e05d38" stroke-width="1.5"/>
            <text x="410" y="${y + 15}" fill="#e05d38" font-size="10" font-family="JetBrains Mono,monospace" font-weight="700">${esc(item.id)}</text>
            <text x="410" y="${y + 30}" fill="#e8e4dc" font-size="11" font-family="JetBrains Mono,monospace">${esc(item.value)}</text>
            <text x="560" y="${y + 15}" fill="#8b939e" font-size="9" text-anchor="end">owner: ${esc(item.owner || "—")}</text>
          </g>`;
      })
      .join("");

    // Simple ref arrows as lines (stack col → heap col)
    const arrows = refs
      .map((r, i) => {
        const si = stack.findIndex((s) => s.name === r.from);
        const hi = heap.findIndex((h) => h.id === r.to);
        if (si < 0) return "";
        const y1 = 55 + si * 36;
        const y2 = hi >= 0 ? 58 + hi * 44 : y1;
        const x1 = 224;
        const x2 = hi >= 0 ? 400 : 300;
        const color = r.label && r.label.includes("悬") ? "#e05a5a" : "#5ba3d9";
        return `
          <path d="M${x1} ${y1} C${x1 + 60} ${y1}, ${x2 - 60} ${y2}, ${x2} ${y2}"
            fill="none" stroke="${color}" stroke-width="1.5" class="svg-flow" marker-end="url(#pgArrow${i})"/>
          <defs>
            <marker id="pgArrow${i}" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto">
              <path d="M0,0 L6,3 L0,6 Z" fill="${color}"/>
            </marker>
          </defs>
          <text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 4}" fill="${color}" font-size="9"
            text-anchor="middle" font-family="JetBrains Mono,monospace">${esc(r.label || "")}</text>`;
      })
      .join("");

    const emptyStack =
      stack.length === 0
        ? `<text x="124" y="${H / 2}" text-anchor="middle" fill="#5c6570" font-size="12">（空）</text>`
        : "";
    const emptyHeap =
      heap.length === 0
        ? `<text x="505" y="${H / 2}" text-anchor="middle" fill="#5c6570" font-size="12">（空）</text>`
        : "";

    return `
      <svg viewBox="0 0 ${W} ${H}" class="pg-mem-svg" xmlns="http://www.w3.org/2000/svg">
        <rect x="12" y="8" width="224" height="${H - 16}" rx="10" fill="#0d1117" stroke="#2a3340"/>
        <text x="24" y="28" fill="#8b939e" font-size="11" font-family="Syne,sans-serif" font-weight="700">STACK 栈</text>
        ${emptyStack}${stackBoxes}

        <rect x="388" y="8" width="234" height="${H - 16}" rx="10" fill="#0d1117" stroke="#2a3340"/>
        <text x="400" y="28" fill="#8b939e" font-size="11" font-family="Syne,sans-serif" font-weight="700">HEAP 堆</text>
        ${emptyHeap}${heapBoxes}

        ${arrows}
      </svg>`;
  }

  function renderLifecycle(steps, currentIdx) {
    return steps
      .map((s, i) => {
        const meta = PHASE_META[s.phase] || PHASE_META.run;
        const state =
          i < currentIdx ? "done" : i === currentIdx ? "current" : "todo";
        return `
          <div class="pg-phase ${state}" style="--phase:${meta.color}">
            <span class="pg-phase-dot">${meta.icon}</span>
            <span class="pg-phase-label">${esc(s.phaseLabel || s.phase)}</span>
          </div>`;
      })
      .join('<div class="pg-phase-line"></div>');
  }

  function completeForPlayground(code) {
    let c = code.trim();
    // strip teaching comments that break compile only if they're incomplete markers
    if (!/\bfn\s+main\b/.test(c) && !/\basync\s+fn\s+main\b/.test(c)) {
      c = c + "\n\nfn main() {\n    // call your API here\n}\n";
    }
    return c;
  }

  function mountPlayground(root) {
    const demoId = root.dataset.demo;
    const demo = window.RUST_DEMOS?.[demoId];
    if (!demo) {
      root.innerHTML = `<p class="pg-missing">未找到演示：${esc(demoId)}</p>`;
      return;
    }
    const meta = window.RUST_DEMO_META?.[demoId] || {};
    let activeCode = demo.code;
    let usingFix = false;

    let idx = -1; // -1 = 未开始
    let autoTimer = null;

    const fixBtn = meta.fixCode
      ? `<button type="button" class="pg-btn pg-fix" title="切换到可编译的正确版">${esc(meta.fixLabel || "一键正确版")}</button>`
      : "";

    root.innerHTML = `
      <div class="playground-inner">
        <div class="pg-toolbar">
          <div class="pg-title">
            <span class="pg-badge">LIVE</span>
            <strong>${esc(demo.title)}</strong>
          </div>
          <div class="pg-actions">
            <button type="button" class="pg-btn pg-run" title="自动逐步运行 · 快捷键 R">▶ Run</button>
            <button type="button" class="pg-btn pg-step" title="单步 · 快捷键 Space">⏭ Step</button>
            <button type="button" class="pg-btn pg-reset" title="重置">↺ Reset</button>
            ${fixBtn}
            <button type="button" class="pg-btn pg-play" title="官方 Playground 真编译">↗ Playground</button>
          </div>
        </div>
        <p class="pg-concept">${esc(demo.concept)}</p>
        <div class="pg-grid">
          <div class="pg-code-pane">
            <div class="pg-pane-label">源码 · 当前行高亮 · Space=Step · R=Run</div>
            <div class="pg-code" tabindex="0"></div>
          </div>
          <div class="pg-side">
            <div class="pg-pane-label">运行周期 Lifecycle</div>
            <div class="pg-lifecycle"></div>
            <div class="pg-pane-label">控制台 stdout</div>
            <pre class="pg-console"></pre>
          </div>
        </div>
        <div class="pg-pane-label">内存状态 Memory（栈 / 堆 / 引用关系）</div>
        <div class="pg-memory"></div>
        <div class="pg-explain">
          <div class="pg-note"><strong>这一步在干什么</strong><p data-note>—</p></div>
          <div class="pg-mech"><strong>机制原理</strong><p data-mech>—</p></div>
        </div>
        <div class="pg-error" hidden></div>
        <div class="pg-progress-text"></div>
        <div class="pg-verify">
          <strong>本机验证</strong>
          <pre data-local>${esc(meta.localCmd || "cargo new demo && cd demo && cargo run")}</pre>
        </div>
      </div>
    `;

    const els = {
      code: root.querySelector(".pg-code"),
      life: root.querySelector(".pg-lifecycle"),
      console: root.querySelector(".pg-console"),
      memory: root.querySelector(".pg-memory"),
      note: root.querySelector("[data-note]"),
      mech: root.querySelector("[data-mech]"),
      error: root.querySelector(".pg-error"),
      progress: root.querySelector(".pg-progress-text"),
      run: root.querySelector(".pg-run"),
      step: root.querySelector(".pg-step"),
      reset: root.querySelector(".pg-reset"),
      play: root.querySelector(".pg-play"),
      fix: root.querySelector(".pg-fix"),
    };

    function currentSteps() {
      // fix mode: single success path message
      if (usingFix) {
        return [
          {
            line: 1,
            phase: "run",
            phaseLabel: "正确版可编译",
            stdout: "（请点 ↗ Playground 或本机 cargo run 验证）\n",
            stack: [{ name: "main", kind: "frame", detail: "ok" }],
            heap: [],
            refs: [],
            note: "已切换到可编译的正确版本。教学模拟步骤仅示意「问题已消除」。",
            mechanism: meta.fixLabel || "缩短寿命冲突 / 只用合法 owner",
          },
        ];
      }
      return demo.steps;
    }

    function stopAuto() {
      if (autoTimer) {
        clearInterval(autoTimer);
        autoTimer = null;
      }
      els.run.textContent = "▶ Run";
      els.run.classList.remove("is-running");
    }

    function paintIdle() {
      idx = -1;
      els.code.innerHTML = renderCode(activeCode, null);
      const steps = currentSteps();
      els.life.innerHTML = renderLifecycle(steps, -1);
      els.console.textContent = "（点击 Run 或 Step 开始 · Space/R）";
      els.memory.innerHTML = renderMemorySvg({ stack: [], heap: [], refs: [] });
      els.note.textContent = usingFix
        ? "当前为正确版代码。"
        : "就绪。将按编译/运行语义逐步演示。";
      els.mech.textContent = demo.concept;
      els.error.hidden = true;
      els.progress.textContent = `0 / ${steps.length} 步`;
    }

    function paintStep() {
      const steps = currentSteps();
      const step = steps[idx];
      if (!step) return;
      els.code.innerHTML = renderCode(activeCode, step.line);
      els.life.innerHTML = renderLifecycle(steps, idx);
      els.console.textContent = step.stdout || "（无输出）";
      els.memory.innerHTML = renderMemorySvg(step);
      els.note.textContent = step.note || "";
      els.mech.textContent = step.mechanism || "";
      if (step.error) {
        els.error.hidden = false;
        els.error.textContent = step.error;
      } else {
        els.error.hidden = true;
      }
      els.progress.textContent = `${idx + 1} / ${steps.length} 步 · ${step.phaseLabel || step.phase}`;

      const active = els.code.querySelector(".pg-line.is-active");
      active?.scrollIntoView({ block: "nearest", behavior: "smooth" });

      if (idx >= steps.length - 1) {
        window.RustForge?.markLab?.(demoId);
      }
    }

    function stepOnce() {
      const steps = currentSteps();
      if (idx >= steps.length - 1) {
        stopAuto();
        return false;
      }
      idx += 1;
      paintStep();
      if (idx >= steps.length - 1) {
        stopAuto();
        return false;
      }
      return true;
    }

    els.step.addEventListener("click", () => {
      stopAuto();
      const steps = currentSteps();
      if (idx >= steps.length - 1) {
        paintIdle();
        stepOnce();
        return;
      }
      stepOnce();
    });

    els.run.addEventListener("click", () => {
      if (autoTimer) {
        stopAuto();
        return;
      }
      const steps = currentSteps();
      if (idx >= steps.length - 1 || idx < 0) {
        paintIdle();
      }
      els.run.textContent = "⏸ Pause";
      els.run.classList.add("is-running");
      if (idx < 0) stepOnce();
      autoTimer = setInterval(() => {
        if (!stepOnce()) stopAuto();
      }, 1100);
    });

    els.reset.addEventListener("click", () => {
      stopAuto();
      usingFix = false;
      activeCode = demo.code;
      if (els.fix) els.fix.textContent = meta.fixLabel || "一键正确版";
      paintIdle();
    });

    els.fix?.addEventListener("click", () => {
      stopAuto();
      usingFix = !usingFix;
      activeCode = usingFix ? meta.fixCode : demo.code;
      els.fix.textContent = usingFix ? "回到问题版" : meta.fixLabel || "一键正确版";
      paintIdle();
    });

    els.play?.addEventListener("click", () => {
      const code =
        meta.playCode ||
        (usingFix && meta.fixCode) ||
        completeForPlayground(activeCode);
      const url =
        "https://play.rust-lang.org/?version=stable&mode=debug&edition=2021&code=" +
        encodeURIComponent(code);
      window.open(url, "_blank", "noopener,noreferrer");
    });

    paintIdle();
  }

  function init() {
    document.querySelectorAll(".playground[data-demo]").forEach(mountPlayground);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.RustPlayground = { remount: init };
})();
