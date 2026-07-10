/**
 * 可逐步「运行」的教学演示数据。
 * 每一步描述：高亮行、栈/堆、输出、生命周期阶段、机制说明。
 * （浏览器内语义模拟，非真实 rustc；用于建立心智模型）
 */
window.RUST_DEMOS = {
  "hello": {
    title: "最小程序生命周期",
    concept: "程序从 main 进入，执行完毕后进程结束。无堆分配时几乎只有栈上的临时调用。",
    code: `fn main() {
    println!("Hello, Rust!");
}`,
    steps: [
      {
        line: 1,
        phase: "enter",
        phaseLabel: "进入 main",
        stdout: "",
        stack: [{ name: "main", kind: "frame", detail: "调用栈帧" }],
        heap: [],
        refs: [],
        note: "操作系统把控制权交给 main。此时还没有业务数据。",
        mechanism: "每个函数调用都会在栈上压入一个「栈帧」，记录局部变量和返回地址。",
      },
      {
        line: 2,
        phase: "run",
        phaseLabel: "执行宏",
        stdout: "Hello, Rust!\n",
        stack: [{ name: "main", kind: "frame", detail: "调用栈帧" }],
        heap: [],
        refs: [],
        note: "println! 是宏，编译期展开成写 stdout 的代码；运行期把字符串打到控制台。",
        mechanism: "宏在编译期展开，运行期没有「解释宏」的开销——这是零成本抽象的一例。",
      },
      {
        line: 3,
        phase: "exit",
        phaseLabel: "离开 main / 进程结束",
        stdout: "Hello, Rust!\n",
        stack: [],
        heap: [],
        refs: [],
        note: "main 返回，栈帧弹出，进程以退出码 0 结束。",
        mechanism: "没有手动 free，也没有 GC 扫描——作用域结束即清理（本例无堆数据）。",
      },
    ],
  },

  "ownership-move": {
    title: "所有权 Move：赋值是搬家",
    concept: "String 在堆上；赋值把所有权从 s1 移到 s2，s1 失效，避免 double-free。",
    code: `fn main() {
    let s1 = String::from("hello");
    let s2 = s1; // move
    // println!("{s1}"); // ❌ 不能用
    println!("{s2}");
}`,
    steps: [
      {
        line: 1,
        phase: "enter",
        phaseLabel: "进入 main",
        stdout: "",
        stack: [{ name: "main", kind: "frame", detail: "栈帧" }],
        heap: [],
        refs: [],
        note: "进入函数，准备创建局部变量。",
        mechanism: "所有权规则在编译期检查；下面动画是运行期「如果合法会怎样」的心智模型。",
      },
      {
        line: 2,
        phase: "alloc",
        phaseLabel: "堆分配 + 绑定 owner",
        stdout: "",
        stack: [
          { name: "main", kind: "frame", detail: "栈帧" },
          { name: "s1", kind: "owner", detail: "String { ptr, len, cap }", heapId: "H1" },
        ],
        heap: [{ id: "H1", value: '"hello"', bytes: "68 65 6c 6c 6f", owner: "s1" }],
        refs: [{ from: "s1", to: "H1", label: "owns" }],
        note: "String::from 在堆上分配字符数据；s1 是唯一所有者。",
        mechanism: "栈上存的是「胖指针」三元组 (ptr, len, capacity)，真正的字符在堆上。",
      },
      {
        line: 3,
        phase: "move",
        phaseLabel: "Move 所有权",
        stdout: "",
        stack: [
          { name: "main", kind: "frame", detail: "栈帧" },
          { name: "s1", kind: "moved", detail: "✗ 已失效 (moved)", heapId: null },
          { name: "s2", kind: "owner", detail: "String { ptr, len, cap }", heapId: "H1" },
        ],
        heap: [{ id: "H1", value: '"hello"', bytes: "68 65 6c 6c 6f", owner: "s2" }],
        refs: [{ from: "s2", to: "H1", label: "owns" }],
        note: "let s2 = s1 把所有权「搬家」给 s2。堆数据不复制，只转移所有者。",
        mechanism: "若此时仍允许用 s1，会有两个变量在 drop 时 free 同一块堆 → double-free。Rust 直接禁止。",
      },
      {
        line: 5,
        phase: "run",
        phaseLabel: "使用合法 owner",
        stdout: "hello\n",
        stack: [
          { name: "main", kind: "frame", detail: "栈帧" },
          { name: "s1", kind: "moved", detail: "✗ moved", heapId: null },
          { name: "s2", kind: "owner", detail: "String", heapId: "H1" },
        ],
        heap: [{ id: "H1", value: '"hello"', bytes: "…", owner: "s2" }],
        refs: [{ from: "s2", to: "H1", label: "owns" }],
        note: "只能通过 s2 访问。若取消注释 println!(s1)，编译期 E0382。",
        mechanism: "错误在编译期抓住，运行期根本不会生成危险代码。",
      },
      {
        line: 6,
        phase: "drop",
        phaseLabel: "离开作用域 · Drop",
        stdout: "hello\n",
        stack: [],
        heap: [],
        refs: [],
        note: "s2 离开作用域 → 自动 drop → 释放 H1。s1 已 moved，不会再 drop 堆。",
        mechanism: "Drop trait 在离开作用域时调用，等价于 C++ 析构，但规则由编译器强制。",
      },
    ],
  },

  "borrow-shared": {
    title: "不可变借用：用完不搬走",
    concept: "用 & 借出只读视图；所有者仍在，借用结束后可继续用 owner。",
    code: `fn len(s: &String) -> usize {
    s.len()
}

fn main() {
    let s = String::from("hi");
    let n = len(&s);
    println!("{n} {s}");
}`,
    steps: [
      {
        line: 5,
        phase: "enter",
        phaseLabel: "main 开始",
        stdout: "",
        stack: [{ name: "main", kind: "frame", detail: "栈帧" }],
        heap: [],
        refs: [],
        note: "进入 main。",
        mechanism: "借用检查器跟踪每条引用的「活跃区间」。",
      },
      {
        line: 6,
        phase: "alloc",
        phaseLabel: "创建 owner",
        stdout: "",
        stack: [
          { name: "main", kind: "frame", detail: "栈帧" },
          { name: "s", kind: "owner", detail: "String", heapId: "H1" },
        ],
        heap: [{ id: "H1", value: '"hi"', owner: "s" }],
        refs: [{ from: "s", to: "H1", label: "owns" }],
        note: "s 拥有堆上的 \"hi\"。",
        mechanism: "同一时刻：多个 &T，或一个 &mut T，不能混用。",
      },
      {
        line: 7,
        phase: "borrow",
        phaseLabel: "调用 len(&s)",
        stdout: "",
        stack: [
          { name: "main", kind: "frame", detail: "栈帧" },
          { name: "s", kind: "owner", detail: "String", heapId: "H1" },
          { name: "len", kind: "frame", detail: "函数栈帧" },
          { name: "s (param)", kind: "borrow", detail: "&String", heapId: "H1" },
        ],
        heap: [{ id: "H1", value: '"hi"', owner: "s" }],
        refs: [
          { from: "s", to: "H1", label: "owns" },
          { from: "s (param)", to: "H1", label: "& 借用" },
        ],
        note: "参数是引用：不转移所有权，只传入地址视图。",
        mechanism: "借用期间，owner 不能被可变借用或 move（保证引用始终有效）。",
      },
      {
        line: 2,
        phase: "run",
        phaseLabel: "读取长度",
        stdout: "",
        stack: [
          { name: "main", kind: "frame", detail: "栈帧" },
          { name: "s", kind: "owner", detail: "String", heapId: "H1" },
          { name: "len", kind: "frame", detail: "返回 2" },
          { name: "s (param)", kind: "borrow", detail: "&String", heapId: "H1" },
        ],
        heap: [{ id: "H1", value: '"hi"', owner: "s" }],
        refs: [
          { from: "s", to: "H1", label: "owns" },
          { from: "s (param)", to: "H1", label: "&" },
        ],
        note: "只读访问 len 字段，不修改堆数据。",
        mechanism: "不可变借用可以有很多个，因为大家保证不改数据。",
      },
      {
        line: 7,
        phase: "unborrow",
        phaseLabel: "借用结束 · n=2",
        stdout: "",
        stack: [
          { name: "main", kind: "frame", detail: "栈帧" },
          { name: "s", kind: "owner", detail: "String", heapId: "H1" },
          { name: "n", kind: "copy", detail: "2 (Copy 类型)" },
        ],
        heap: [{ id: "H1", value: '"hi"', owner: "s" }],
        refs: [{ from: "s", to: "H1", label: "owns" }],
        note: "len 返回后，&s 的借用结束。s 仍完整可用；n 是 i32/usize 的 Copy。",
        mechanism: "借用的「寿命」通常短于函数调用；结束后 owner 恢复完全控制权。",
      },
      {
        line: 8,
        phase: "run",
        phaseLabel: "打印",
        stdout: "2 hi\n",
        stack: [
          { name: "main", kind: "frame", detail: "栈帧" },
          { name: "s", kind: "owner", detail: "String", heapId: "H1" },
          { name: "n", kind: "copy", detail: "2" },
        ],
        heap: [{ id: "H1", value: '"hi"', owner: "s" }],
        refs: [{ from: "s", to: "H1", label: "owns" }],
        note: "s 和 n 都能用——因为只是借过，没有 move。",
        mechanism: "对比 move：若写成 len(s) 且参数是 String，s 会被吃掉。",
      },
      {
        line: 9,
        phase: "drop",
        phaseLabel: "Drop s",
        stdout: "2 hi\n",
        stack: [],
        heap: [],
        refs: [],
        note: "s drop，堆释放。",
        mechanism: "整个过程没有 GC，也没有手动 free。",
      },
    ],
  },

  "borrow-conflict": {
    title: "可变借用冲突（编译期拦截）",
    concept: "不能同时存在 &mut 和其它借用。下面模拟「若强行运行」的危险，并标出编译错误。",
    code: `fn main() {
    let mut s = String::from("hi");
    let r1 = &s;
    let r2 = &mut s; // ❌
    println!("{r1} {r2}");
}`,
    steps: [
      {
        line: 2,
        phase: "alloc",
        phaseLabel: "创建 mut owner",
        stdout: "",
        stack: [
          { name: "s", kind: "owner", detail: "mut String", heapId: "H1" },
        ],
        heap: [{ id: "H1", value: '"hi"', owner: "s" }],
        refs: [{ from: "s", to: "H1", label: "owns" }],
        note: "s 可变，数据在堆上。",
        mechanism: "可变是为了允许 &mut，但规则仍是「独占」。",
      },
      {
        line: 3,
        phase: "borrow",
        phaseLabel: "不可变借用 r1",
        stdout: "",
        stack: [
          { name: "s", kind: "owner", detail: "mut String", heapId: "H1" },
          { name: "r1", kind: "borrow", detail: "&String", heapId: "H1" },
        ],
        heap: [{ id: "H1", value: '"hi"', owner: "s" }],
        refs: [
          { from: "s", to: "H1", label: "owns" },
          { from: "r1", to: "H1", label: "&" },
        ],
        note: "r1 只读借用生效。",
        mechanism: "只要 r1 还活着，就不能再 &mut s。",
      },
      {
        line: 4,
        phase: "error",
        phaseLabel: "编译错误 E0502",
        stdout: "",
        error: "error[E0502]: cannot borrow `s` as mutable because it is also borrowed as immutable",
        stack: [
          { name: "s", kind: "owner", detail: "mut String", heapId: "H1" },
          { name: "r1", kind: "borrow", detail: "&String 仍活跃", heapId: "H1" },
          { name: "r2", kind: "error", detail: "&mut 被拒绝", heapId: null },
        ],
        heap: [{ id: "H1", value: '"hi"', owner: "s" }],
        refs: [
          { from: "s", to: "H1", label: "owns" },
          { from: "r1", to: "H1", label: "& 活跃" },
        ],
        note: "编译器拒绝：若允许，r1 读的时候 r2 可能改数据 → 数据竞争 / 迭代器失效。",
        mechanism: "借用检查器在编译期证明「不会同时读写」——这是 Rust 无畏并发的根基之一。",
      },
    ],
  },

  "lifetime-ok": {
    title: "生命周期：合法的 longest",
    concept: "'a 表示返回引用的保质期 ≤ 两个参数中较短者。",
    code: `fn longest<'a>(x: &'a str, y: &'a str) -> &'a str {
    if x.len() > y.len() { x } else { y }
}

fn main() {
    let a = String::from("long");
    let b = String::from("xy");
    let r = longest(a.as_str(), b.as_str());
    println!("{r}");
}`,
    steps: [
      {
        line: 6,
        phase: "alloc",
        phaseLabel: "创建 a",
        stdout: "",
        stack: [{ name: "a", kind: "owner", detail: "String", heapId: "Ha" }],
        heap: [{ id: "Ha", value: '"long"', owner: "a" }],
        refs: [{ from: "a", to: "Ha", label: "owns" }],
        note: "a 拥有 \"long\"。",
        mechanism: "as_str() 会得到 &str，生命周期绑在 a 上。",
      },
      {
        line: 7,
        phase: "alloc",
        phaseLabel: "创建 b",
        stdout: "",
        stack: [
          { name: "a", kind: "owner", detail: "String", heapId: "Ha" },
          { name: "b", kind: "owner", detail: "String", heapId: "Hb" },
        ],
        heap: [
          { id: "Ha", value: '"long"', owner: "a" },
          { id: "Hb", value: '"xy"', owner: "b" },
        ],
        refs: [
          { from: "a", to: "Ha", label: "owns" },
          { from: "b", to: "Hb", label: "owns" },
        ],
        note: "a、b 都还活着，交集寿命较长。",
        mechanism: "返回的 &str 的 'a = min(lifetime(a), lifetime(b))。",
      },
      {
        line: 8,
        phase: "borrow",
        phaseLabel: "longest 返回 &a",
        stdout: "",
        stack: [
          { name: "a", kind: "owner", detail: "String", heapId: "Ha" },
          { name: "b", kind: "owner", detail: "String", heapId: "Hb" },
          { name: "r", kind: "borrow", detail: "&str → a", heapId: "Ha" },
        ],
        heap: [
          { id: "Ha", value: '"long"', owner: "a" },
          { id: "Hb", value: '"xy"', owner: "b" },
        ],
        refs: [
          { from: "a", to: "Ha", label: "owns" },
          { from: "b", to: "Hb", label: "owns" },
          { from: "r", to: "Ha", label: "'a 借用" },
        ],
        note: "\"long\" 更长，r 指向 a 的数据。此时 a、b 都未 drop，合法。",
        mechanism: "生命周期标注不改变运行期，只帮助编译器证明安全性。",
      },
      {
        line: 9,
        phase: "run",
        phaseLabel: "打印 r",
        stdout: "long\n",
        stack: [
          { name: "a", kind: "owner", detail: "String", heapId: "Ha" },
          { name: "b", kind: "owner", detail: "String", heapId: "Hb" },
          { name: "r", kind: "borrow", detail: "&str", heapId: "Ha" },
        ],
        heap: [
          { id: "Ha", value: '"long"', owner: "a" },
          { id: "Hb", value: '"xy"', owner: "b" },
        ],
        refs: [{ from: "r", to: "Ha", label: "'a" }],
        note: "安全打印。",
        mechanism: "若 b 在 r 使用前就 drop，且 r 可能指向 b，编译器会报错（见下一演示）。",
      },
      {
        line: 10,
        phase: "drop",
        phaseLabel: "全部 drop",
        stdout: "long\n",
        stack: [],
        heap: [],
        refs: [],
        note: "r 的借用区间先结束，再 drop a/b。顺序由作用域保证。",
        mechanism: "NLL（非词法生命周期）让借用在最后一次使用后结束，更灵活。",
      },
    ],
  },

  "lifetime-bad": {
    title: "生命周期：悬垂引用被拒",
    concept: "内层变量 x 先死，外层 r 还想指着它 → 编译失败。",
    code: `fn main() {
    let r;
    {
        let x = 5;
        r = &x; // ❌ x 活得不够久
    }
    println!("{r}");
}`,
    steps: [
      {
        line: 2,
        phase: "enter",
        phaseLabel: "声明 r（未初始化）",
        stdout: "",
        stack: [{ name: "r", kind: "uninit", detail: "将存放 &i32" }],
        heap: [],
        refs: [],
        note: "r 在外层作用域，寿命很长。",
        mechanism: "引用的寿命不能超过它指向的数据。",
      },
      {
        line: 4,
        phase: "alloc",
        phaseLabel: "内层创建 x",
        stdout: "",
        stack: [
          { name: "r", kind: "uninit", detail: "等待赋值" },
          { name: "x", kind: "copy", detail: "5 (栈上 i32)" },
        ],
        heap: [],
        refs: [],
        note: "x 是内层变量，寿命短。",
        mechanism: "i32 在栈上，离开内层 {} 就会失效。",
      },
      {
        line: 5,
        phase: "error",
        phaseLabel: "编译错误 E0597",
        stdout: "",
        error: "error[E0597]: `x` does not live long enough",
        stack: [
          { name: "r", kind: "error", detail: "想指向 x", heapId: null },
          { name: "x", kind: "copy", detail: "5 · 即将 drop" },
        ],
        heap: [],
        refs: [{ from: "r", to: "x", label: "悬垂!" }],
        note: "r 的寿命 'outer > x 的寿命 'inner。编译器拒绝。",
        mechanism: "若放行，println 时 x 已不存在 → 读到垃圾内存。这就是生命周期要消灭的 bug。",
      },
    ],
  },

  "result-try": {
    title: "Result 与 ? 运算符",
    concept: "? 遇到 Err 立刻从当前函数返回；Ok 则取出值继续。",
    code: `fn parse_port(s: &str) -> Result<u16, String> {
    s.parse::<u16>().map_err(|e| e.to_string())
}

fn boot(cfg: &str) -> Result<u16, String> {
    let port = parse_port(cfg)?; // 失败则 return Err
    Ok(port)
}

fn main() {
    match boot("8080") {
        Ok(p) => println!("listen {p}"),
        Err(e) => println!("err {e}"),
    }
}`,
    steps: [
      {
        line: 11,
        phase: "enter",
        phaseLabel: "main → boot(\"8080\")",
        stdout: "",
        stack: [
          { name: "main", kind: "frame", detail: "栈帧" },
          { name: "boot", kind: "frame", detail: "cfg=\"8080\"" },
        ],
        heap: [],
        refs: [],
        note: "调用 boot，准备解析端口。",
        mechanism: "Result 是枚举：Ok(T) | Err(E)，强制处理失败路径。",
      },
      {
        line: 6,
        phase: "run",
        phaseLabel: "parse 成功 · ? 解包",
        stdout: "",
        stack: [
          { name: "main", kind: "frame", detail: "栈帧" },
          { name: "boot", kind: "frame", detail: "…" },
          { name: "port", kind: "copy", detail: "Ok → 8080" },
        ],
        heap: [],
        refs: [],
        note: "parse 得到 Ok(8080)，? 取出 8080 赋给 port。",
        mechanism: "? 等价于 match + 提前 return Err，但更短。",
      },
      {
        line: 7,
        phase: "run",
        phaseLabel: "返回 Ok(port)",
        stdout: "",
        stack: [
          { name: "main", kind: "frame", detail: "拿到 Ok(8080)" },
        ],
        heap: [],
        refs: [],
        note: "boot 成功返回。",
        mechanism: "错误类型可通过 From/map_err 转换，方便在调用链上传播。",
      },
      {
        line: 12,
        phase: "run",
        phaseLabel: "match 打印",
        stdout: "listen 8080\n",
        stack: [{ name: "main", kind: "frame", detail: "结束" }],
        heap: [],
        refs: [],
        note: "走到 Ok 分支。",
        mechanism: "企业代码：库返回 Result，main 统一打印/exit。",
      },
      {
        line: 15,
        phase: "exit",
        phaseLabel: "正常结束",
        stdout: "listen 8080\n",
        stack: [],
        heap: [],
        refs: [],
        note: "无 panic，可控退出。",
        mechanism: "对比 unwrap：失败就炸线程，库代码应避免。",
      },
    ],
  },

  "async-await": {
    title: "async/.await 状态机",
    concept: "async fn 返回 Future；.await 时让出线程，IO 完成后被唤醒继续。",
    code: `#[tokio::main]
async fn main() {
    println!("A start");
    let body = fetch("url").await; // 让出
    println!("A got {body}");
}`,
    steps: [
      {
        line: 2,
        phase: "enter",
        phaseLabel: "Runtime 启动任务",
        stdout: "",
        stack: [{ name: "task-A", kind: "frame", detail: "Future 状态机 · state0" }],
        heap: [{ id: "FutA", value: "Future { state: 0 }", owner: "runtime" }],
        refs: [],
        note: "Tokio runtime 调度 task-A。async 函数被编译成状态机。",
        mechanism: "async fn 不立刻跑完，而是生成 impl Future 的状态机结构体。",
      },
      {
        line: 3,
        phase: "run",
        phaseLabel: "同步代码段",
        stdout: "A start\n",
        stack: [{ name: "task-A", kind: "frame", detail: "state0 → 打印" }],
        heap: [{ id: "FutA", value: "Future { state: 0 }", owner: "runtime" }],
        refs: [],
        note: "遇到 .await 之前的代码同步执行。",
        mechanism: "状态机在 poll() 时从当前 state 往下跑，直到下一个 await 点。",
      },
      {
        line: 4,
        phase: "await",
        phaseLabel: ".await · 挂起",
        stdout: "A start\n",
        stack: [{ name: "task-A", kind: "borrow", detail: "Pending · 已挂起" }],
        heap: [
          { id: "FutA", value: "Future { state: 1, waiting: IO }", owner: "runtime" },
          { id: "IO", value: "网络读缓冲…", owner: "reactor" },
        ],
        refs: [{ from: "FutA", to: "IO", label: "wait" }],
        note: "IO 未完成 → 返回 Pending。线程去跑别的任务，不阻塞。",
        mechanism: "这就是「一个线程干很多 IO」的关键：等待时不占着线程睡觉。",
      },
      {
        line: 4,
        phase: "wake",
        phaseLabel: "IO 完成 · 唤醒",
        stdout: "A start\n",
        stack: [{ name: "task-A", kind: "frame", detail: "Ready · 继续 state1" }],
        heap: [
          { id: "FutA", value: "Future { state: 1 }", owner: "runtime" },
          { id: "body", value: '"ok"', owner: "task-A" },
        ],
        refs: [],
        note: "reactor 通知 runtime：socket 可读。task-A 重新 poll。",
        mechanism: "Waker 模式：IO 事件 → 唤醒 Future → 再 poll。",
      },
      {
        line: 5,
        phase: "run",
        phaseLabel: "await 之后继续",
        stdout: "A start\nA got ok\n",
        stack: [
          { name: "task-A", kind: "frame", detail: "完成" },
          { name: "body", kind: "owner", detail: "String", heapId: "body" },
        ],
        heap: [{ id: "body", value: '"ok"', owner: "body" }],
        refs: [{ from: "body", to: "body", label: "owns" }],
        note: "从挂起点恢复，像没中断过一样往下写。",
        mechanism: "跨 .await 保存的局部变量必须能放进状态机（常需 Send）。",
      },
      {
        line: 6,
        phase: "exit",
        phaseLabel: "任务结束",
        stdout: "A start\nA got ok\n",
        stack: [],
        heap: [],
        refs: [],
        note: "Future 完成，runtime 回收任务。",
        mechanism: "对比线程：线程阻塞代价高；async 用状态机切换，成本极低。",
      },
    ],
  },

  "arc-share": {
    title: "Arc 共享所有权",
    concept: "Arc 用引用计数让多所有者共享只读数据；clone 只增加计数。",
    code: `use std::sync::Arc;

fn main() {
    let a = Arc::new(String::from("cfg"));
    let b = Arc::clone(&a);
    println!("{a} {b} count={}", Arc::strong_count(&a));
}`,
    steps: [
      {
        line: 4,
        phase: "alloc",
        phaseLabel: "Arc::new",
        stdout: "",
        stack: [{ name: "a", kind: "owner", detail: "Arc ptr", heapId: "ARC" }],
        heap: [{ id: "ARC", value: 'strong=1 · "cfg"', owner: "a" }],
        refs: [{ from: "a", to: "ARC", label: "Arc" }],
        note: "堆上分配：引用计数头 + String 数据。strong_count = 1。",
        mechanism: "Arc = Atomically Reference Counted，可跨线程（对比 Rc）。",
      },
      {
        line: 5,
        phase: "clone",
        phaseLabel: "Arc::clone",
        stdout: "",
        stack: [
          { name: "a", kind: "owner", detail: "Arc ptr", heapId: "ARC" },
          { name: "b", kind: "owner", detail: "Arc ptr", heapId: "ARC" },
        ],
        heap: [{ id: "ARC", value: 'strong=2 · "cfg"', owner: "a,b" }],
        refs: [
          { from: "a", to: "ARC", label: "Arc" },
          { from: "b", to: "ARC", label: "Arc" },
        ],
        note: "clone 不复制字符串，只把 strong 从 1→2。两个变量共享同一块堆。",
        mechanism: "最后一个 Arc drop 时 count→0，才真正释放堆数据。",
      },
      {
        line: 6,
        phase: "run",
        phaseLabel: "打印",
        stdout: "cfg cfg count=2\n",
        stack: [
          { name: "a", kind: "owner", detail: "Arc", heapId: "ARC" },
          { name: "b", kind: "owner", detail: "Arc", heapId: "ARC" },
        ],
        heap: [{ id: "ARC", value: 'strong=2 · "cfg"', owner: "a,b" }],
        refs: [
          { from: "a", to: "ARC", label: "Arc" },
          { from: "b", to: "ARC", label: "Arc" },
        ],
        note: "两者都能读。若要可变共享，再包 Mutex → Arc<Mutex<T>>。",
        mechanism: "企业 Web 服务：AppState 常用 Arc 分发给每个请求 handler。",
      },
      {
        line: 7,
        phase: "drop",
        phaseLabel: "依次 drop",
        stdout: "cfg cfg count=2\n",
        stack: [],
        heap: [],
        refs: [],
        note: "b drop → count=1；a drop → count=0 → 释放。",
        mechanism: "共享所有权是「规则化的例外」，优先单所有权，必要时再 Arc。",
      },
    ],
  },
};

/** Playground 完整代码 / 正确版 / 本机验证命令 */
window.RUST_DEMO_META = {
  hello: {
    localCmd: `cargo new hello && cd hello
# 编辑 src/main.rs 后：
cargo run`,
  },
  "ownership-move": {
    localCmd: `cargo new own_move && cd own_move
# 粘贴代码后 cargo run`,
    fixCode: `fn main() {
    let s1 = String::from("hello");
    let s2 = s1; // move
    println!("{s2}");
}`,
    fixLabel: "正确版（只用 s2）",
  },
  "borrow-shared": {
    localCmd: `cargo new borrow_ok && cd borrow_ok && cargo run`,
  },
  "borrow-conflict": {
    localCmd: `cargo new borrow_bad && cd borrow_bad
# 此代码应编译失败；正确版见「一键正确版」`,
    fixCode: `fn main() {
    let mut s = String::from("hi");
    {
        let r1 = &s;
        println!("{r1}");
    } // r1 结束
    let r2 = &mut s;
    println!("{r2}");
}`,
    fixLabel: "一键正确版（缩短借用区间）",
  },
  "lifetime-ok": {
    localCmd: `cargo new life_ok && cd life_ok && cargo run`,
  },
  "lifetime-bad": {
    localCmd: `# 此代码应编译失败`,
    fixCode: `fn main() {
    let x = 5;
    let r = &x;
    println!("{r}");
}`,
    fixLabel: "一键正确版（数据活得更久）",
  },
  "result-try": {
    localCmd: `cargo new res_try && cd res_try && cargo run`,
  },
  "async-await": {
    playCode: `// 简化可运行版（无需 reqwest）
async fn fetch(_url: &str) -> String {
    "ok".into()
}

#[tokio::main]
async fn main() {
    println!("A start");
    let body = fetch("url").await;
    println!("A got {body}");
}
// Playground 需在左侧把 crate 换成「可用的」或本地加 tokio 依赖。
// 本地：tokio = { version = "1", features = ["full"] }`,
    localCmd: `# Cargo.toml 加：
# tokio = { version = "1", features = ["rt-multi-thread", "macros"] }
cargo run`,
  },
  "arc-share": {
    localCmd: `cargo new arc_demo && cd arc_demo && cargo run`,
  },
};

