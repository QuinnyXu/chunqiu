/* 经纬春秋 · r52 走查门：role-chip 溢出件（裁五甲＋丙、裁六②）
 *
 * 本门要回答四个问题，一个都不许用「截图看着不挤了」来答：
 *   ① **甲之改对任意长度成立**——全库最长之值（`E295`／`P_CHUWU`，486 字）在 1440／375 两宽下
 *      不溢出其容器；且不止此一值，**38 主角全部时间线卡之 role-chip 逐卡实测**，
 *      判据取 `getBoundingClientRect()` 之右缘与 `scrollWidth <= clientWidth`，**不以截图目测代之**。
 *   ② **叔向零影响**——站长所举之正例，改前改后 DOM 逐位相同、1440px 下盒矩形逐位相同。
 *      此条不与「我觉得没动它」对读，而是**真把 r52 改动前那一版的 app.js/styles.css 另起一个源端跑起来**两版对读。
 *   ③ **不吞字**——`role_in_event` 之 `**` 往返还原逐字全等（照 `vision_r51.js` §二之式），
 *      且胶囊之首句须是原值之真前缀、卡内之全文须是原值本身，一字不增不减。
 *   ④ **断言咬得住**——同一套实测施于**旧版**须当场**红**（旧版确实溢出）。
 *      没有这一条，§三跑绿只能证明「脚本会打印 ✓」，不能证明「脚本测的是溢出」（§7.2 按类反证）。
 *
 * ★ 旧版源端锚定固定哈希 `OLD_REF`（见下），**不取 `HEAD`**——照 r51 裁二十六之例：
 *   本件合入之后 `HEAD` 之 app.js 即含 `roleParts`，「旧版」会等于新版，两版对读之前提当场消失、
 *   §四必红而 §三之反证必绿（两头都错），且是**静默**的错。故钉死哈希，并于起手处打印
 *   「旧版 app.js 内 roleParts 出现 0 次／旧版 styles.css 之 role-chip 仍是 nowrap」之**正面证据**；
 *   锚定若失效，当场抛错停门，不许带病往下跑。
 *
 * ★ 本门**不动仓库任何文件**：旧版取自 `git show <OLD_REF>:site/...`（只读），不切分支、不 stash。
 * ★ `E295`／`P_CHUWU` 之所以要用 `state.person` 直驱 `renderTimeline()`：`P_CHUWU`（楚武王）
 *   `is_protagonist = 0`，`parseHash()` 只认 `PROTAGONISTS` 之 id，故 `#/p/P_CHUWU/timeline`
 *   今日**走不进去**——全库最长之值在公开页面上尚无落点。既然任务书口径六①点名要测它，
 *   就得把它**真渲进可见之时间线容器**里量，而不是量一个离屏的克隆。所用者仍是生产渲染函数本身。
 *
 * 用法：node tools/qa/vision_r52.js
 *   〔r63 门之修二〕环境变量 `R52_SITE`（可无）：令「今版」之 site/ 改指他目（如暂存之副本，以验「施某笔后」之态）。
 *   不设则照旧取仓内 site/，行为一字不变；设之则起手处印其路。旧版源端（OLD_REF）与诸提交之断仍取自本仓 git，不随之移。
 */
/* 【退出码】（r61-T 补书，旧书裁二百〇五 三②、裁二百二十七 三3；照 prod_freshness.js 门头之式）
 *   0 ＝ 全过；1 ＝ 判红（任一 ✗）；2 ＝ 本门自身出错（锚定失效之 throw、页面驱动抛错，`.catch` 出）。★ r61-T 改：`.catch` 原以 1 退，与判红混同——今改 2。
 */
"use strict";
const http = require("http"), fs = require("fs"), path = require("path");
const { execFileSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..", "..");
const SITE = process.env.R52_SITE ? path.resolve(process.env.R52_SITE) : path.join(ROOT, "site");   // 默认仓内 site/；R52_SITE 见门头「用法」

let fails = 0, checks = 0;
function ok(cond, label, detail) {
  checks++; if (!cond) fails++;
  console.log("  " + (cond ? "✓" : "✗") + " " + label + (detail ? "  —— " + detail : ""));
}

/* ---------- 双源端静态服务器（同 r51 之式）----------
 * override 里的路径从内存（锚定之旧版）供出，其余一律落回真实 site/——
 * 故「旧版」页面用的是同一份 site/data/，两版之差只剩 app.js 与 styles.css 本身。 */
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon" };
function srv(root, override) {
  return new Promise((res, rej) => {
    const s = http.createServer((rq, rs) => {
      let u = decodeURIComponent(rq.url.split("?")[0].split("#")[0]);
      if (u === "/") u = "/index.html";
      const ct = MIME[path.extname(u).toLowerCase()] || "application/octet-stream";
      if (override && Object.prototype.hasOwnProperty.call(override, u)) {
        rs.writeHead(200, { "Content-Type": ct }); rs.end(override[u]); return;
      }
      const fp = path.join(root, u);
      if (!fp.startsWith(root)) { rs.writeHead(403); rs.end(); return; }
      fs.readFile(fp, (e, d) => { if (e) { rs.writeHead(404); rs.end(); return; } rs.writeHead(200, { "Content-Type": ct }); rs.end(d); });
    });
    s.on("error", rej); s.listen(0, "127.0.0.1", () => res(s));
  });
}
/* 旧版源端之锚：`ae3e800` 系 r51 收官之 `main`，即**本件改动之前一版**。
 * 【不得改回 HEAD】理由见门头。 */
const OLD_REF = "ae3e800";
const gitShow = (p) => execFileSync("git", ["show", OLD_REF + ":" + p], { cwd: ROOT, maxBuffer: 64 * 1024 * 1024 });

/* ---- r61-Q 校基线（裁二百二十五 ③，2026-10-13）：『旧版连其当日数据一并取』 ----
 *   原『旧版源端』＝旧码（app.js／styles.css）＋**今日**之 site/data/——故凡『旧版某数』（如孔子 25 行溢出其 N）
 *   随数据之增而漂（实测：1440px 18→19、375px 24→25），**漂的是数据，不是旧码之病变了**。
 *   治：另起一个『旧版整站』源端，由 `git show OLD_REF:site/<路径>` **逐请求现取**（同一提交之 site/ 全取，码与数据同源，
 *   不落盘、不用 worktree／junction），其数即定于当日、永不漂。凡『旧版有病』之数断言一律改用它。
 *   而『新旧同一份数据逐位对读』（叔向 DOM 零影响）仍须同一份数据，故仍用上面的『旧码＋今数据』源端——二者各有其用，不混。 */
const GIT_MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon" };
function srvGit(ref) {
  const cache = new Map();
  return new Promise((res, rej) => {
    const s = http.createServer((rq, rs) => {
      let u = decodeURIComponent(rq.url.split("?")[0].split("#")[0]);
      if (u === "/") u = "/index.html";
      const ct = GIT_MIME[path.extname(u).toLowerCase()] || "application/octet-stream";
      let buf = cache.get(u);
      if (buf === undefined) {
        try { buf = execFileSync("git", ["show", ref + ":site" + u], { cwd: ROOT, maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] }); } catch (e) { buf = null; }
        cache.set(u, buf);
      }
      if (buf === null) { rs.writeHead(404); rs.end(); return; }
      rs.writeHead(200, { "Content-Type": ct }); rs.end(buf);
    });
    s.on("error", rej); s.listen(0, "127.0.0.1", () => res(s));
  });
}
/* ---- r61-Q 校基线：规模之数一律取自 site/data/*.json，不写死（裁二百二十五 ②㈠）；期望另路读文件，不取自被测页 ---- */
const readJSON = (n) => JSON.parse(fs.readFileSync(path.join(SITE, "data", n + ".json"), "utf8"));
const EP = readJSON("event_people"), EVS = readJSON("events"), PASS = readJSON("passages"), PEOPLE = readJSON("people");
const ROLE_ROWS = EP.filter(l => l.role_in_event);
/* ---- r61-T 校基线（裁二百二十七 三3、裁二百二十五 ②㈠）：暂绿之写死数改另路之期 ----
 *   旧：「含成对 `**` 者 51 行 118 处」「E295／P_CHUWU 486 字（全库最长）」「叔向 9 卡」——俱 r52 当日之数，至今恰等故绿。
 *   新：俱自 site/data/event_people.json 另路算（Node 端，不取被测页）：
 *     · 星号成对之口径照 conventions §7 ⚑H ⑤款（只计长度恰为 2 之游程，顺序两两成对）——同 vision_r51 之 starScan；
 *     · 「全库最长」改为可证之断：其值之长＝json 中 role_in_event 最长者之长，且最长者恰为 E295／P_CHUWU；
 *       〔r62-L 再改（裁二百三十九 二2）〕「最长者恰为 E295／P_CHUWU」亦是写死之样本——今最长者**由 event_people.json 求之**
 *       （`ROLE_SCAN.longest`，非空为底，空即 exit 2），于其卡断原有之版式诸项（渲入可见容器、不溢出、全文落卡内逐字还原、
 *       <code> 枚数＝值内反引号对数、还原之反证）；页内 DATA 之最长另算一遍与 json 对（二路互证），注入一行更长者须当场红。
 *       ★ 史断：55aabe9 时最长者 E295／P_CHUWU（486 字）；81d3d53 时 E302／P_KONGZI（653 字，r62-F 改其 role）——本门之计法
 *       （`role_in_event` 之 JS 字符串长度）施于二提交之 event_people.json 实得之数，与裁文所记相合。
 *     · 叔向之卡数＝json 中 P_SHUXIANG 之挂链行数。
 *   ★ 测具互验：同一算法施于 r52 提交 3b5f38a 当日之 event_people.json，须复现 51／118、486、9（对该提交之断言，不漂）。 */
const starPairsH = (s) => Math.floor([...(s || "").matchAll(/\*+/g)].filter(m => m[0].length === 2).length / 2);
function roleScan(ep) {
  let starRows = 0, starPairs = 0, longest = null;
  for (const l of ep) {
    const v = l.role_in_event || ""; if (!v) continue;
    const n = starPairsH(v); if (n) { starRows++; starPairs += n; }
    if (!longest || v.length > longest.len) longest = { len: v.length, eid: l.event_id, pid: l.person_id };
  }
  return { starRows, starPairs, longest, sx: ep.filter(l => l.person_id === "P_SHUXIANG").length };
}
const ROLE_SCAN = roleScan(EP);
const ROLE_R52_REF = "3b5f38a";
const ROLE_R52 = roleScan(JSON.parse(execFileSync("git", ["show", ROLE_R52_REF + ":site/data/event_people.json"], { cwd: ROOT, maxBuffer: 64 * 1024 * 1024 }).toString("utf8")));
const SX_N = ROLE_SCAN.sx, CHUWU_LEN = ROLE_SCAN.longest ? ROLE_SCAN.longest.len : null;
const ROLE_GATE = 60;   // 胶囊门槛（§一 CASES 以 60 字不分、61 字分钉住其界，故『分否』可自长度另路推出）
const BT_PAIR = /`[^`]+`/g, STAR_PAIR = /\*\*[^*]+\*\*/g;
/* ---- r63 门之修（team/round61_prompts.md §二百十二 一3，2026-12-13）：§四 剔出零影响对读之集＝「对照版与今版 role 不同之行」 ----
 *   对照版数据之所自：本门之「旧版整站」源端即 `OLD_REF`（ae3e800）之 site/ 全取，其 event_people 于 §三之二 已钉 694 行——
 *   故对照版之 role 取 `git show OLD_REF:site/data/event_people.json`，今版取 site/data/event_people.json，二版俱 Node 端读文件、不取被测页。
 *   〔原断照录〕083a27a（Skipper，r63 合入改写）：
 *     const SX_LONG = new Set(EP.filter(l => l.person_id === "P_SHUXIANG" && (l.role_in_event || "").length > ROLE_GATE).map(l => l.event_id));
 *   其弊：集随「凡逾 60 字」而扩——日后他行逾门槛（无论其由）即默然出对读之范围。今集只随「二版 role 不同」而定，逐行印名与二版之长；
 *   Skipper 之「断其确逾」照留：剔出之行今版 role 须确逾门槛、且新版确出卡内一节（不同而未逾者当场红，不默然剔）。
 *   今版有而对照版无之行（新增之挂链）不在「不同」之列——无对照之 role 可言，照留对读之内，另印其名。 */
const EP_OLDREF = JSON.parse(gitShow("site/data/event_people.json").toString("utf8"));
function roleDiffRows(oldEp, curEp, pid) {
  const om = new Map(oldEp.filter(l => l.person_id === pid).map(l => [l.event_id, l.role_in_event || ""]));
  const diff = [], added = [];
  for (const l of curEp) {
    if (l.person_id !== pid) continue;
    const cur = l.role_in_event || "";
    if (!om.has(l.event_id)) added.push(l.event_id);
    else if (om.get(l.event_id) !== cur) diff.push({ eid: l.event_id, oldLen: om.get(l.event_id).length, curLen: cur.length });
  }
  return { diff, added };
}
/* 〔r63-E 门之修②（裁二百八十 一 Vision 项，2026-12-20）〕此处原立 `const SX_ROLE = roleDiffRows(EP_OLDREF, EP, "P_SHUXIANG");`，
 *   自门之修二（裁二百七十四）以 sxPartition（下）代之后，全门无一处读之（下注所录 a7c4138 之原断是注文，非码）——去之。 */
/* ---- r63 门之修二（team/round61_prompts.md §二百二十 裁二百七十四 一，2026-12-13）：立经裁之单列；单列之行断其新形 ----
 *   其由（裁文）：前裁「变而未逾照今红」立时只虑「改而逾门槛、出对读」一途；第一批第三笔去 E271 叔向之修订说明句，其 role 72→56 字，
 *   不复逾 ROLE_GATE——改而未逾，二版卡体之文不同（对照版 41 字），复入对读必红；「零影响」之前提（数据未改）于此行不成。
 *   〔原断照录〕a7c4138（§二百十二 一3 之修）于 §四 每宽断：
 *     const sxOut = SX_ROLE.diff.map(d => ({ eid: d.eid, onPage: aAll.some(x => x.eid === d.eid), over: d.curLen > ROLE_GATE, note: (bAll.find(x => x.eid === d.eid) || {}).hasNote === true }));
 *     ok(SX_DIFF.size === aAll.length - a.length && sxOut.every(r => r.onPage && r.over && r.note), …「皆在页上、今版确逾门槛（＞60 字）、新版确出卡内一节」…)
 *   即「剔出之行今版 role 须确逾门槛」。今改（裁二百七十四 一）：
 *     1. 出对读之许不复随「二版不同」自得，须经裁入单列 SX_DIFF_EXEMPT（式照 vision_r62x3.js FIN_EXEMPT；比事之 id，不比长短）。
 *        单列以外，凡二版 role 不同之叔向行**俱红**、印其名，且**不剔**——仍留对读之内。单列之行二版实无不同者只印「单列未用」，亦留对读之内。
 *     2. 单列之行（二版确不同者）出对读，而改以今版数据另路断其新形：role ≤ROLE_GATE 字 → 不分钉、胶囊之文与今版 role 逐字同、不出卡内一节；
 *        ＞ROLE_GATE → 分钉（胶囊＝首句＋「…」，卡内「所任之役」一节载全文逐字）。期望俱由 event_people.json 于 Node 端求（expectRoleForm），
 *        不读 DOM、不调页内 roleParts；DOM 只作被验者（judgeSxForm）。
 *   非放宽：单列之行仍有断（断其新形），单列以外之变俱红。 */
const SX_PID = "P_SHUXIANG";
const SX_DIFF_EXEMPT = { E271: "裁二百七十四" };
function sxPartition(oldEp, curEp, exempt) {
  const r = roleDiffRows(oldEp, curEp, SX_PID), ids = new Set(r.diff.map(d => d.eid));
  const inList = (eid) => Object.prototype.hasOwnProperty.call(exempt, eid);
  return {
    diff: r.diff, added: r.added,
    used: r.diff.filter(d => inList(d.eid)),          // 单列之行而二版确不同：出对读，断其新形
    unlisted: r.diff.filter(d => !inList(d.eid)),     // 单列以外而二版不同：红，不剔
    unused: Object.keys(exempt).filter(e => !ids.has(e)),   // 单列未用：只印
  };
}
const SX_PART = sxPartition(EP_OLDREF, EP, SX_DIFF_EXEMPT);
const SX_OLD_N = EP_OLDREF.filter(l => l.person_id === SX_PID).length;   // 对照版叔向之行数（旧版整站诸标签所用）
/* 新形之期（Node 端，自 json 之行求；另路书之，不取 app.js 之 roleParts）：
 *   句读只认「。；！？」，取门槛之内、不在首位之第一个为截点，无则硬截至门槛；去尾之标点空白，加「…」。
 *   胶囊之尾：presence 非「亲至」（空视同亲至）者接「 · 」与其值。
 *   ★ 所未及：截点之前有星号或反引号者（页内截点须避记法之区间）——unsupported＝true，门不代为臆断而自报出错（exit 2），届时补此另路。 */
function expectRoleForm(row) {
  const s = row.role_in_event || "";
  const tail = (row.presence && row.presence !== "亲至") ? " · " + row.presence : "";
  if (s.length <= ROLE_GATE) return { len: s.length, clipped: false, chip: s + tail, note: null, unsupported: false };
  let cut = ROLE_GATE;
  for (let i = 1; i < ROLE_GATE; i++) if ("。；！？".indexOf(s[i]) >= 0) { cut = i; break; }
  const head = s.slice(0, cut).replace(/[\s。，、；：—…·]+$/, "");
  return { len: s.length, clipped: true, chip: (head || s.slice(0, ROLE_GATE)) + "…" + tail, note: s, unsupported: /[*`]/.test(s.slice(0, cut)) };
}
/* 新形之判：exp 自 json，got 自页（GRAB_FORM）。返回不合之由（空＝合）。 */
function judgeSxForm(exp, got) {
  if (!got) return ["不在页上"];
  const bad = [];
  if (got.clipped !== exp.clipped) bad.push("分否不合（期 " + (exp.clipped ? "分钉" : "不分钉") + "，页上 " + (got.clipped ? "分钉" : "不分钉") + "）");
  if (got.chipBack !== exp.chip) bad.push("胶囊之文不合（期「" + exp.chip + "」，页上「" + got.chipBack + "」）");
  if (exp.clipped) {
    if (!got.hasNote) bad.push("当出卡内一节而未出");
    else {
      if (got.noteLabel !== "所任之役") bad.push("卡内一节之标不合（「" + got.noteLabel + "」）");
      if (got.noteBack !== exp.note) bad.push("卡内全文不合（页上「" + got.noteBack + "」）");
    }
  } else if (got.hasNote) bad.push("不分钉而出卡内一节");
  return bad;
}
/* 页内取一卡之形（只取，不判）：胶囊与卡内一节各逐节点还原（STRONG→**、code.md-name→反引号，余者记「?」） */
const GRAB_FORM = `(eid) => {
  const d = [...document.querySelectorAll("details.event")].find(x => x.dataset.eid === eid);
  if (!d) return null;
  const restore = (nt) => [...nt.childNodes].filter(n => !(n.nodeType === 1 && n.classList && n.classList.contains("evt-role-label")))
    .map(n => n.nodeType === 3 ? n.textContent
      : (n.nodeName === "STRONG" ? "**" + restore(n) + "**"
        : (n.nodeName === "CODE" && n.classList.contains("md-name") ? "\`" + n.textContent + "\`" : "?"))).join("");
  const chip = d.querySelector(".role-chip"), note = d.querySelector(".evt-role-note"), lab = note && note.querySelector(".evt-role-label");
  return { hasChip: !!chip, clipped: !!chip && chip.classList.contains("is-clipped"), chipBack: chip ? restore(chip) : null,
    hasNote: !!note, noteLabel: lab ? lab.textContent : null, noteBack: note ? restore(note) : null };
}`;
const SET_ROLE = `(arg) => { const l = DATA.event_people.find(x => x.person_id === "P_SHUXIANG" && x.event_id === arg.eid); const keep = l.role_in_event; l.role_in_event = arg.v == null ? "长".repeat(arg.n) : arg.v; renderTimeline(); return keep; }`;

/* ---------- 页面内：全库 694 行逐行经生产之 roleParts()／mdBoldFrag() 渲出 ----------
 * 不靠逐人逐卡展开——那既慢又必漏；直调生产函数覆盖面反而是全的。 */
const SWEEP = `() => {
  const restore = (el) => [...el.childNodes].map(n => n.nodeType === 3 ? n.textContent
      : (n.nodeName === "STRONG" ? "**" + n.textContent + "**" : "?" + n.textContent)).join("");
  const out = { n: 0, kept: 0, clipped: 0, starRows: 0, starPairs: 0, bad: [], heads: [] };
  for (const l of DATA.event_people) {
    const raw = l.role_in_event;
    if (!raw) continue;
    out.n++;
    const rp = roleParts(raw);
    const pairs = mdBoldMarks(raw).length / 2;
    if (pairs) { out.starRows++; out.starPairs += pairs; }
    const key = l.event_id + "/" + l.person_id;
    // 胶囊
    const chip = document.createElement("span");
    chip.appendChild(mdBoldFrag(rp.head));
    const headBack = restore(chip);
    // 卡内全文（只分者出）
    let fullBack = null;
    if (rp.clipped) {
      const note = document.createElement("p");
      note.appendChild(mdBoldFrag(rp.full));
      fullBack = restore(note);
    }
    if (rp.clipped) {
      out.clipped++;
      if (fullBack !== raw) out.bad.push({ key, why: "卡内全文往返不等", got: String(fullBack).slice(0, 60) });
      const bare = rp.head.slice(0, -1);                 // 去尾之「…」
      if (headBack !== rp.head) out.bad.push({ key, why: "胶囊往返不等", got: headBack.slice(0, 60) });
      if (raw.indexOf(bare) !== 0) out.bad.push({ key, why: "首句非原值之前缀", got: bare.slice(0, 60) });
      if (!bare.length) out.bad.push({ key, why: "首句为空" });
      if (chip.textContent.indexOf("*") >= 0) out.bad.push({ key, why: "胶囊内残留裸星号", got: chip.textContent.slice(0, 60) });
      if (rp.head.length > 62) out.bad.push({ key, why: "胶囊逾限", got: String(rp.head.length) });
      out.heads.push(rp.head.length);
    } else {
      out.kept++;
      if (rp.head !== raw || rp.full !== raw) out.bad.push({ key, why: "不分者之值被动过" });
      if (headBack !== raw) out.bad.push({ key, why: "不分者往返不等", got: headBack.slice(0, 60) });
      // 零影响之机械之证：不含成对星号者，胶囊须是**恰好一个文本节点**（与旧版 textContent 全等）
      if (!mdBoldMarks(raw).length && !(chip.childNodes.length === 1 && chip.firstChild.nodeType === 3)) {
        out.bad.push({ key, why: "无星号之值未落成单一文本节点", got: String(chip.childNodes.length) });
      }
    }
  }
  out.heads.sort((a, b) => a - b);
  return out;
}`;

/* 量一页时间线之全部 role-chip：右缘越卡即溢出；summary 之 scrollWidth>clientWidth 亦是溢出 */
const MEASURE = `() => {
  const out = [];
  for (const d of document.querySelectorAll("details.event")) {
    const chip = d.querySelector(".role-chip");
    if (!chip) continue;
    const sm = d.querySelector("summary");
    const cb = chip.getBoundingClientRect(), db = d.getBoundingClientRect();
    out.push({
      eid: d.dataset.eid,
      text: chip.textContent,
      chipW: +cb.width.toFixed(2), chipH: +cb.height.toFixed(2),
      dx: +(cb.left - db.left).toFixed(2), dy: +(cb.top - db.top).toFixed(2),
      over: +(cb.right - db.right).toFixed(2),
      smOver: sm.scrollWidth - sm.clientWidth,
      docOver: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      chipHTML: chip.outerHTML,
    });
  }
  return out;
}`;

/* P_CHUWU（非主角，`#/p/P_CHUWU/timeline` 走不进去）：以生产之 renderTimeline() 直驱，渲进可见容器 */
const DRIVE_CHUWU = `(pid) => { state.person = pid; renderTimeline(); return true; }`;   // r62-L：直驱之人由数据求之（最长者之 pid）

(async () => {
  const pw = require("playwright");
  console.log("=== r52 走查门：role-chip 溢出件（裁五甲＋丙、裁六②）===\n");
  if (process.env.R52_SITE) console.log("★ R52_SITE 在设：「今版」之 site/ 取 " + SITE + "（非仓内 site/；旧版源端与诸提交之断仍取自本仓 git）\n");

  /* ================= §〇 锚定与前提 ================= */
  console.log("【〇】旧版源端之锚与对读之前提");
  const oldApp = gitShow("site/app.js"), oldCss = gitShow("site/styles.css");
  const OLD_REF_FULL = execFileSync("git", ["rev-parse", OLD_REF], { cwd: ROOT }).toString().trim();
  const oldRoleParts = (String(oldApp).match(/roleParts/g) || []).length;
  const oldNowrap = /\.event \.role-chip \{[^}]*white-space: nowrap/.test(String(oldCss));
  const oldMaxW = /\.event \.role-chip \{[^}]*max-width/.test(String(oldCss));
  console.log("  旧版源端锚定 " + OLD_REF + "（" + OLD_REF_FULL + "）");
  console.log("    · 其 app.js 内 roleParts 出现 " + oldRoleParts + " 次");
  console.log("    · 其 styles.css 之 .event .role-chip " + (oldNowrap ? "仍是 white-space: nowrap" : "已非 nowrap") + "、" + (oldMaxW ? "已有 max-width" : "无 max-width"));
  if (oldRoleParts !== 0 || !oldNowrap || oldMaxW) {
    throw new Error("锚定失效：旧版源端 " + OLD_REF + " 已含本件之改（roleParts " + oldRoleParts
      + " 处／nowrap " + oldNowrap + "／max-width " + oldMaxW + "），「旧版」等于新版，两版对读与§三反证俱无意义"
      + "——请核 OLD_REF（应为 r52 改动前之 main）。");
  }
  console.log("  → 对读之前提成立\n");

  const sNew = await srv(SITE, null);
  const sOld = await srv(SITE, { "/app.js": oldApp, "/styles.css": oldCss });
  const NEW = "http://127.0.0.1:" + sNew.address().port;
  const OLD = "http://127.0.0.1:" + sOld.address().port;

  const browser = await pw.chromium.launch();
  const errs = [];
  const mkPage = async (base, width) => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    await ctx.addInitScript(() => { try { localStorage.setItem("chunqiu_tour_v1", "1"); } catch (e) { } });
    const p = await ctx.newPage();
    p.on("pageerror", e => errs.push((base === NEW ? "新版" : "旧版") + "@" + width + ":" + e.message));
    await p.goto(base + "/#/p/P_KONGZI/timeline", { waitUntil: "load" });
    await p.waitForTimeout(1200);
    return { ctx, p };
  };
  const goPerson = async (p, base, pid) => {
    await p.goto(base + "/#/p/" + pid + "/timeline", { waitUntil: "load" });
    await p.waitForTimeout(700);
  };

  const n1440 = await mkPage(NEW, 1440);
  const n375 = await mkPage(NEW, 375);

  /* ================= §一 roleParts 纯函数断言 ================= */
  console.log("【一】roleParts() 切分断言（判据＝首句，门槛 60 字，与裁六③所命编者当写者同一条）");
  const A = "甲".repeat(70), B = "乙".repeat(70);
  const CASES = [
    // [入串, 期望 head, 期望 clipped]
    ["", "", false],
    [null, "", false],
    ["谋主", "谋主", false],
    ["甲".repeat(60), "甲".repeat(60), false],                       // 恰在门槛上：不分
    ["甲".repeat(61), "甲".repeat(60) + "…", true],                  // 逾门槛一字：分，无句读即硬截
    ["所葬者。" + A, "所葬者…", true],                                // 首句三字，短语入胶囊
    ["所葬者；" + A, "所葬者…", true],                                // 「；」亦算句读
    ["问曰：何如？" + A, "问曰：何如…", true],                        // 「？」亦算；尾标点去之
    ["。" + A, ("。" + A).slice(0, 60) + "…", true],                  // 句读在首位：不取（否则空胶囊），退回硬截
    [A + "。乙", "甲".repeat(60) + "…", true],                        // 首句逾门槛：硬截至门槛
    ["逗，顿、之属不算句" + A, ("逗，顿、之属不算句" + A).slice(0, 60) + "…", true],   // 逗顿不算句读，故硬截
    ["前**粗体**后。" + A, "前**粗体**后…", true],                     // 成对星号完整落在首句内：照出
    ["**" + A + "**。乙", "…", true],                                 // 退化之防：见下条另断
  ];
  const r1 = await n1440.p.evaluate((cases) => cases.map(([inp]) => {
    const rp = roleParts(inp);
    return { head: rp.head, clipped: rp.clipped, full: rp.full };
  }), CASES.map(c => [c[0]]));
  CASES.forEach(([inp, head, clipped], i) => {
    const g = r1[i];
    const lab = "「" + (inp === null ? "null" : (String(inp).length > 24 ? String(inp).slice(0, 18) + "…（" + String(inp).length + "字）" : inp)) + "」";
    if (i === CASES.length - 1) return;   // 末条另断
    ok(g.head === head, lab + " 首句", JSON.stringify(g.head.length > 30 ? g.head.slice(0, 26) + "…" : g.head));
    ok(g.clipped === clipped, lab + " 分否", String(g.clipped));
  });
  const deg = r1[CASES.length - 1];
  ok(deg.clipped === true && deg.head.length > 1 && deg.head.indexOf("…") === deg.head.length - 1,
    "退化之防：整串首即逾限之粗体时不出空胶囊", "head 长 " + deg.head.length);
  const rFull = await n1440.p.evaluate(() => {
    const s = "所葬者。" + "甲".repeat(70);
    const rp = roleParts(s);
    return { same: rp.full === s, headIsPrefix: s.indexOf(rp.head.slice(0, -1)) === 0 };
  });
  ok(rFull.same, "`full` 一字不动，即原值本身（卡内所载者是全文，不是余段）");
  ok(rFull.headIsPrefix, "`head` 去尾「…」后是原值之真前缀（不改字、不补字）");

  /* ================= §二 全库 694 行复扫 ================= */
  console.log("\n【二】全库 `event_people.role_in_event` 逐行复扫（往返还原、前缀、裸星号、零影响）");
  const sw = await n1440.p.evaluate(eval("(" + SWEEP + ")"));
  ok(sw.bad.length === 0, "逐行断言零不符（往返还原逐字全等／首句为真前缀／无裸星号／不分者单一文本节点）",
    sw.bad.length ? JSON.stringify(sw.bad.slice(0, 4)) : "零不符（" + sw.n + " 行）");
  ok(sw.n === ROLE_ROWS.length, "`role_in_event` 非空行数＝event_people.json 中该栏非空行数（旧写死 694〔对任务书 §五实读值〕，r61-Q 同步；期望另路读文件）", sw.n + " ／ " + ROLE_ROWS.length);
  const wantClip = ROLE_ROWS.filter(l => l.role_in_event.length > ROLE_GATE).length;
  ok(sw.kept === ROLE_ROWS.length - wantClip && sw.clipped === wantClip, "不分 " + (ROLE_ROWS.length - wantClip) + " 行（DOM 与旧版全等）／分 " + wantClip + " 行（期望＝以 " + ROLE_GATE + " 字门槛自 json 另路切出；旧写死 591／103，r61-Q 同步）", sw.kept + " / " + sw.clipped);
  ok(ROLE_R52.starRows === 51 && ROLE_R52.starPairs === 118 && ROLE_R52.longest.len === 486 && ROLE_R52.longest.eid === "E295" &&
     ROLE_R52.longest.pid === "P_CHUWU" && ROLE_R52.sx === 9,
     "〔测具互验〕另路之 roleScan 施于 r52 提交 " + ROLE_R52_REF + " 当日之 event_people.json，复现 r52 所立之 51／118、E295／P_CHUWU 486 字、叔向 9 行",
     JSON.stringify(ROLE_R52));
  ok(sw.starRows === ROLE_SCAN.starRows && sw.starPairs === ROLE_SCAN.starPairs, "含成对 `**` 者 " + ROLE_SCAN.starRows + " 行 " + ROLE_SCAN.starPairs + " 处（期望另路自 event_people.json 算；旧写死 51／118，r52 当日之数）",
    sw.starRows + " 行 " + sw.starPairs + " 处");
  console.log("    首句长 最短 " + sw.heads[0] + " / 中位 " + sw.heads[sw.heads.length >> 1] + " / 最长 " + sw.heads[sw.heads.length - 1] + " 字（含尾「…」）");

  /* ================= §三 溢出实测（口径六①）================= */
  console.log("\n【三】溢出实测：1440／375 两宽，38 主角逐卡量（getBoundingClientRect ＋ scrollWidth，不以截图代之）");
  const PROTOS = await n1440.p.evaluate(() => PROTAGONISTS.map(p => p.id));
  const PROTO_N = PEOPLE.filter(p => Number(p.is_protagonist) === 1).length;
  ok(PROTOS.length === PROTO_N, "主角 " + PROTO_N + " 人＝people.json 中 is_protagonist=1 之数（全数逐页量，不抽样；旧写死 38，r61-Q 改取 json）", PROTOS.length + " ／ " + PROTO_N);

  const scan = async (p, base, width) => {
    const bad = [], stat = { chips: 0, pages: 0 };
    for (const pid of PROTOS) {
      await goPerson(p, base, pid);
      const rows = await p.evaluate(eval("(" + MEASURE + ")"));
      stat.pages++; stat.chips += rows.length;
      for (const r of rows) {
        if (r.over > 0.5 || r.smOver > 0 || r.docOver > 0) bad.push({ pid, eid: r.eid, over: r.over, smOver: r.smOver, docOver: r.docOver, len: r.text.length });
      }
    }
    return { bad, stat };
  };
  for (const [p, W] of [[n1440.p, 1440], [n375.p, 375]]) {
    const { bad, stat } = await scan(p, NEW, W);
    ok(bad.length === 0, W + "px：38 页 " + stat.chips + " 枚 role-chip 无一溢出（卡右缘／summary.scrollWidth／页面横向三处俱不越）",
      bad.length ? JSON.stringify(bad.slice(0, 5)) : "零溢出");
  }

  /* 口径六①点名之最长值——r62-L 起由 event_people.json 求之（见门头）。其人若非主角，公开页走不进去，故以生产 renderTimeline() 直驱 */
  const LONG = ROLE_SCAN.longest;
  if (!LONG) { console.log("  ⚠ 〔门自检〕role_in_event 最长者之集为空——本门自身出错（exit 2）"); process.exitCode = 2; }
  const pageLong = (await n1440.p.evaluate((L) => {
    const row = DATA.event_people.find(l => l.event_id === L.eid && l.person_id === L.pid);
    const max = Math.max(...DATA.event_people.map(l => (l.role_in_event || "").length));
    return { len: row ? row.role_in_event.length : null, max };
  }, LONG));
  const judgeLong = (pl, L) => pl.len === L.len && pl.max === L.len;
  ok(judgeLong(pageLong, LONG),
     "`" + LONG.eid + "`／`" + LONG.pid + "` 之 `role_in_event` 实测 " + pageLong.len + " 字，且为全库最长（最长者另路自 event_people.json 求之，页内 DATA 之最长另算一遍互证；旧写死 E295／P_CHUWU 486）",
     "json 最长者 " + JSON.stringify(LONG) + "；页内最长 " + pageLong.max);
  { // 〔反证〕页内注入一行更长之 role，同一判须红在其因上（最长者已非所求）
    const injected = await n1440.p.evaluate((L) => {
      const other = DATA.event_people.find(l => !(l.event_id === L.eid && l.person_id === L.pid) && l.role_in_event);
      const keep = other.role_in_event; other.role_in_event = "长".repeat(L.len + 1);
      const max = Math.max(...DATA.event_people.map(l => (l.role_in_event || "").length));
      other.role_in_event = keep;
      const row = DATA.event_people.find(l => l.event_id === L.eid && l.person_id === L.pid);
      return { len: row.role_in_event.length, max };
    }, LONG);
    const red = !judgeLong(injected, LONG);
    console.log("    " + (red ? "✓" : "⚠") + " 〔反证〕页内注入一行 " + (LONG.len + 1) + " 字之 role → 「最长」之判" + (red ? "当场红（页内最长 " + injected.max + " ≠ " + LONG.len + "）" : "★ 不红：门自身出错"));
    if (!red) process.exitCode = 2;
  }
  for (const [p, W] of [[n1440.p, 1440], [n375.p, 375]]) {
    await goPerson(p, NEW, "P_KONGZI");
    await p.evaluate(eval("(" + DRIVE_CHUWU + ")"), LONG.pid);
    await p.waitForTimeout(300);
    const rows = await p.evaluate(eval("(" + MEASURE + ")"));
    const r = rows.find(x => x.eid === LONG.eid);
    ok(!!r, W + "px：`" + LONG.eid + "` 卡已渲入可见时间线容器（生产 renderTimeline 直驱）", r ? "胶囊 " + r.chipW + "×" + r.chipH : "未渲出");
    ok(r && r.over <= 0.5 && r.smOver <= 0 && r.docOver <= 0,
      W + "px：" + CHUWU_LEN + " 字之值**不溢出其容器**（越卡右缘 " + (r ? r.over : "?") + "px，summary 溢出 " + (r ? r.smOver : "?") + "，页面横向溢出 " + (r ? r.docOver : "?") + "）",
      r ? "胶囊实载 " + r.text.length + " 字" : "");
    // 同一页上，最长之值之全文须在卡内可见（不是丢了）
    const inCard = await p.evaluate((L) => {
      const d = [...document.querySelectorAll("details.event")].find(x => x.dataset.eid === L.eid);
      if (!d) return null;
      d.open = true;
      const note = d.querySelector(".evt-role-note");
      const raw = DATA.event_people.find(l => l.event_id === L.eid && l.person_id === L.pid).role_in_event;
      /* ★ r61-Q 补测具（裁二百二十五，2026-10-13；非放判据）：往返还原原只认文本与 STRONG，余者记「?」。
       *   r53（27717c3，2026-09-26，后于本门立于 09-20）起，反引号记法渲为 <code class="md-name">——
       *   486 字之值内有反引号 8 对，故今卡内有 8 枚 <code>，旧还原法遇之记「?」而红。
       *   辨：此是**测具未随 r53 之记法**，非站之退（卡内全文逐字俱在，只是反引号二字变成了 <code> 的包裹）。
       *   治：还原法增认 `CODE.md-name` → 反引号包裹，**其余一概仍记「?」**——故仍是逐字全等之断，一字不松；
       *   且下以〔反证〕注入二病（<code> 换成别的元素／少一字），各须使还原不等。 */
      /* r62-L 补测具（非放判据）：最长者改由数据求之后，今之最长值（E302／P_KONGZI）有「粗体内夹反引号」之形
       *   （如 `**`presence` 从严标…**`），站渲为 <strong> 内嵌 <code.md-name>；旧还原法于 STRONG 只取 textContent，
       *   丢其内之反引号而不等——是测具未及此形，非站之退（卡内逐字俱在）。今 STRONG 之内递归还原，其余一概仍记「?」，
       *   仍是逐字全等之断；下之二反证（<code> 换元素、少一字）照旧须红。 */
      const restore = (nt) => [...nt.childNodes].filter(n => !(n.nodeType === 1 && n.classList && n.classList.contains("evt-role-label")))
        .map(n => n.nodeType === 3 ? n.textContent
          : (n.nodeName === "STRONG" ? "**" + restore(n) + "**"
            : (n.nodeName === "CODE" && n.classList.contains("md-name") ? "`" + n.textContent + "`" : "?"))).join("");
      const back = note ? restore(note) : null;
      let proofSwap = null, proofDrop = null, codeN = 0;
      if (note) {
        codeN = note.querySelectorAll("code.md-name").length;
        const c1 = note.cloneNode(true), cd = c1.querySelector("code.md-name");
        if (cd) { const sp = document.createElement("span"); sp.textContent = cd.textContent; cd.replaceWith(sp); proofSwap = restore(c1) === raw; }
        const c2 = note.cloneNode(true), tn = [...c2.childNodes].find(n => n.nodeType === 3 && n.textContent.length > 3);
        if (tn) { tn.textContent = tn.textContent.slice(0, -1); proofDrop = restore(c2) === raw; }
      }
      return { has: !!note, label: note ? note.querySelector(".evt-role-label").textContent : "", same: back === raw, visible: note ? note.getBoundingClientRect().width > 0 : false, codeN, proofSwap, proofDrop, rawPairs: (raw.match(/`[^`]+`/g) || []).length };
    }, LONG);
    ok(inCard && inCard.has && inCard.same && inCard.visible,
      W + "px：" + CHUWU_LEN + " 字之全文落卡内「" + (inCard ? inCard.label : "") + "」一节，往返还原逐字全等且可见（还原法已认 <code.md-name>，见上注）", inCard ? "卡内 <code> " + inCard.codeN + " 枚／值内反引号 " + inCard.rawPairs + " 对" : "未见该节");
    ok(inCard && inCard.codeN === inCard.rawPairs && inCard.codeN > 0, W + "px：" + CHUWU_LEN + " 字之值内反引号对数（" + (inCard && inCard.rawPairs) + "，自 DATA 值数）＝卡内 <code.md-name> 枚数——不多不少", inCard ? String(inCard.codeN) : "");
    ok(inCard && inCard.proofSwap === false && inCard.proofDrop === false, W + "px：〔反证〕<code> 换成 <span> 或卡内少一字，还原须不等（测具仍咬得住）", inCard ? "换元素→" + inCard.proofSwap + "；少一字→" + inCard.proofDrop + "（false＝已红）" : "");
  }

  /* ★ 按类反证：同一套量法施于**旧版**须当场红——否则跑绿只证明脚本会打印 ✓ */
  console.log("\n【三之二】按类反证：同一量法施于旧版（" + OLD_REF + "）须测出溢出，否则本门测的不是溢出");
  const o1440 = await mkPage(OLD, 1440);
  const o375 = await mkPage(OLD, 375);
  /* r61-Q：『旧版有病』之数断言改取旧版整站（旧码＋其当日数据，同一提交 ae3e800 之 site/ 全取），数即定于当日、不随今日之库漂。
   *   旧：旧码配今数据，1440px 得 19、375px 得 25（库增而漂）；新：旧版整站，复得 2026-09-20 实读之 18／24。 */
  const sOldD = await srvGit(OLD_REF);
  const OLDD = "http://127.0.0.1:" + sOldD.address().port;
  const oD1440 = await mkPage(OLDD, 1440);
  const oD375 = await mkPage(OLDD, 375);
  const dOld = await oD1440.p.evaluate(() => ({ ep: DATA.event_people.length, ev: DATA.events.length, ps: DATA.passages.length }));
  console.log("  · 旧版整站（" + OLD_REF + " 之 site/ 全取）自带之数据：event_people " + dOld.ep + "／events " + dOld.ev + "／passages " + dOld.ps + "（即 r52 当日之 694／265／509）");
  ok(dOld.ep === 694 && dOld.ev === 265 && dOld.ps === 509, "旧版整站之数据＝r52 当日基线 694／265／509（钉住旧版数据；此三数是对该提交的断言，不随今日之库漂）", dOld.ep + "／" + dOld.ev + "／" + dOld.ps);
  for (const [p, W, wantKz, wantSx] of [[oD1440.p, 1440, 18, 0], [oD375.p, 375, 24, 8]]) {
    const res = {};
    for (const pid of ["P_KONGZI", "P_SHUXIANG"]) {
      await goPerson(p, OLDD, pid);
      const rows = await p.evaluate(eval("(" + MEASURE + ")"));
      res[pid] = rows.filter(r => r.over > 0.5).length;
    }
    ok(res.P_KONGZI === wantKz, "旧版（旧码＋其当日数据）" + W + "px 孔子 25 行溢出其 " + wantKz + "（2026-09-20 实读基线；r61-Q 改取旧版整站，旧版连其当日数据一并取）", String(res.P_KONGZI));
    ok(res.P_SHUXIANG === wantSx, "旧版 " + W + "px 叔向 " + SX_OLD_N + " 行（对照版 json 之数）溢出其 " + wantSx
      + (wantSx ? "（★ 正例自身亦是甲之受害者，故『逐像素相同』一语在 375px 下不成立，见交付文档验收偏差上报）" : "（1440px 下本不溢出）"),
      String(res.P_SHUXIANG));
  }

  /* ================= §四 叔向零影响（新旧两版对读）================= */
  console.log("\n【四】叔向零影响之证（新旧两源端对读，同一份 site/data/）");
  const grab = `() => {
    const out = [];
    for (const d of document.querySelectorAll("details.event")) {
      const chip = d.querySelector(".role-chip");
      const body = d.querySelector(".event-body");
      const db = d.getBoundingClientRect();
      const cb = chip ? chip.getBoundingClientRect() : null;
      out.push({
        eid: d.dataset.eid,
        chipHTML: chip ? chip.outerHTML : null,
        bodyHTML: body ? body.outerHTML : null,
        hasNote: !!d.querySelector(".evt-role-note"),
        sum: (() => { const sp = d.querySelector(".event-body > p"); return sp ? sp.outerHTML : null; })(),
        rect: cb ? [+(cb.left - db.left).toFixed(2), +(cb.top - db.top).toFixed(2), +cb.width.toFixed(2), +cb.height.toFixed(2)] : null,
      });
    }
    return out;
  }`;
  const fmtD = (ds) => ds.map(d => d.eid + "（" + d.oldLen + "→" + d.curLen + " 字）").join("、") || "无";
  const SX_OUT = new Set(SX_PART.used.map(d => d.eid));   // 出对读之集：单列之行而二版确不同者（旧名 SX_DIFF＝凡二版不同者，今不复以之剔）
  console.log("  · 叔向今版 " + SX_N + " 行、对照版（" + OLD_REF + "）" + SX_OLD_N + " 行；二版 role 不同之行（二版 json 另路求之）：" + fmtD(SX_PART.diff)
    + "；今版新增而对照版无者：" + (SX_PART.added.length ? SX_PART.added.join("、") + "（留对读之内）" : "无"));
  console.log("  · 经裁之单列 SX_DIFF_EXEMPT：" + (Object.keys(SX_DIFF_EXEMPT).map(e => e + "（" + SX_DIFF_EXEMPT[e] + "）").join("、") || "空")
    + "；所用（出对读、断其新形）：" + fmtD(SX_PART.used) + "；对读 " + (SX_N - SX_OUT.size) + " 行");
  for (const e of SX_PART.unused) console.log("    ★ 单列未用：" + e + "（" + SX_DIFF_EXEMPT[e] + "）——今版与对照版 role 实无不同" + (EP.some(l => l.person_id === SX_PID && l.event_id === e) ? "" : "（今版无此行）") + "，留对读之内");
  ok(SX_PART.unlisted.length === 0, "单列以外，对照版（" + OLD_REF + "）与今版 role 不同之叔向行：须无（有则红而不剔，仍留对读；欲出对读须经裁入单列——裁二百七十四 一1）",
    SX_PART.unlisted.length ? "★ 不同而不在单列：" + fmtD(SX_PART.unlisted) : "无");
  let SX_PROBE = null;   // 反证所用之行：role 二版未变而本短者
  { /* 〔反证〕俱以假 json 或假单列施于同一 sxPartition（门之所用者），不如期即 exit 2。
     *   (a) 去单列 → 所用之行俱落「单列以外」而红（单列未用则无可红，不判——照 FIN_EXEMPT 之式）。
     *   (i) 令一 role 未变之行于二版同作逾门槛之长文（未变而逾）→ 分划不动（不红、不出对读）；原法（083a27a，凡逾 ROLE_GATE 即剔）会剔之。照旧，只易其辞。
     *   (b) 单列外令一行二版 role 不同 → 须红而不剔。二式：(b1) 今版多一字而仍短（变而未逾）；(b2) 今版独作逾门槛之长文（变而逾）。
     *       〔原反证 ii 改写〕原断「变而未逾 → 新集须剔之（集随『不同』而定）」——其时凡不同即剔；今判据下不同而不在单列者**不剔而红**，
     *       原断之期（须剔）与新判据相反，故改为 (b1)，并增 (b2)（前件验收偏差 1 所报「变而逾门槛之新行不红而出对读」之隙，今须红）。 */
    const probe = EP.find(l => l.person_id === SX_PID && !SX_PART.diff.some(d => d.eid === l.event_id) && !SX_PART.added.includes(l.event_id) && !Object.prototype.hasOwnProperty.call(SX_DIFF_EXEMPT, l.event_id) && (l.role_in_event || "").length > 0 && (l.role_in_event || "").length < ROLE_GATE);
    if (!probe) { console.log("  ⚠ 〔门自检〕叔向无「role 未变而本短、不在单列」之行可作反证之样——本门自身出错（exit 2）"); process.exitCode = 2; }
    else {
      SX_PROBE = probe.event_id;
      const longV = "长".repeat(ROLE_GATE + 1);
      const swap = (ep, v) => ep.map(l => (l.person_id === SX_PID && l.event_id === probe.event_id) ? Object.assign({}, l, { role_in_event: v }) : l);
      const ids = (ds) => ds.map(d => d.eid).join(",");
      if (SX_PART.used.length) {
        const pa = sxPartition(EP_OLDREF, EP, {});
        const ra = pa.used.length === 0 && SX_PART.used.every(d => pa.unlisted.some(u => u.eid === d.eid));
        ok(ra, "〔反证 a〕去单列（SX_DIFF_EXEMPT＝{}）→ 原所用之行俱落「单列以外」，上条须红；且无一行出对读", "单列以外［" + ids(pa.unlisted) + "］（非空＝已红）／出对读［" + ids(pa.used) + "］");
        if (!ra) process.exitCode = 2;
      } else console.log("    〔反证 a〕单列未用，去之无可红，不判");
      const pi = sxPartition(swap(EP_OLDREF, longV), swap(EP, longV), SX_DIFF_EXEMPT);
      const setLegacy = new Set(swap(EP, longV).filter(l => l.person_id === SX_PID && (l.role_in_event || "").length > ROLE_GATE).map(l => l.event_id));
      const p1 = ids(pi.unlisted) === ids(SX_PART.unlisted) && ids(pi.used) === ids(SX_PART.used) && setLegacy.has(probe.event_id);
      ok(p1, "〔反证 i〕假令 " + probe.event_id + " 之 role 二版同作 " + (ROLE_GATE + 1) + " 字（未变而逾门槛）→ 分划不动：不红、不出对读（仍受对读之断，见反证 iii）；原法（凡逾 " + ROLE_GATE + " 字）则剔之",
        "单列以外［" + ids(pi.unlisted) + "］／出对读［" + ids(pi.used) + "］／原法之集［" + [...setLegacy].join(",") + "］");
      const v1 = probe.role_in_event + "字";
      const pb1 = sxPartition(EP_OLDREF, swap(EP, v1), SX_DIFF_EXEMPT), pb2 = sxPartition(EP_OLDREF, swap(EP, longV), SX_DIFF_EXEMPT);
      const hit = (p) => p.unlisted.some(u => u.eid === probe.event_id) && !p.used.some(u => u.eid === probe.event_id) && ids(p.used) === ids(SX_PART.used);
      const rb1 = v1.length <= ROLE_GATE && hit(pb1), rb2 = hit(pb2);
      ok(rb1, "〔反证 b1〕（原 ii 改写）假令单列外之 " + probe.event_id + " 今版多一字而仍不逾门槛（变而未逾）→ 上条须红，且不剔（仍留对读）", "单列以外［" + ids(pb1.unlisted) + "］（非空＝已红）／出对读［" + ids(pb1.used) + "］");
      ok(rb2, "〔反证 b2〕假令单列外之 " + probe.event_id + " 今版独作 " + (ROLE_GATE + 1) + " 字（变而逾门槛）→ 上条须红，且不剔（不复默然出对读）", "单列以外［" + ids(pb2.unlisted) + "］（非空＝已红）／出对读［" + ids(pb2.used) + "］");
      if (!p1 || !rb1 || !rb2) process.exitCode = 2;
    }
  }
  for (const [np, op, W] of [[n1440.p, o1440.p, 1440], [n375.p, o375.p, 375]]) {
    await goPerson(np, NEW, "P_SHUXIANG"); await goPerson(op, OLD, "P_SHUXIANG");
    const aAll = await op.evaluate(eval("(" + grab + ")"));
    const bAll = await np.evaluate(eval("(" + grab + ")"));
    /* 〔r63 合入改写·三法之「另路求之」〕（Skipper，083a27a）叔向「零影响」之前提是其 role 皆不逾胶囊门槛（本短）。r63-C 修正备料给 E271 叔向 role 首句加可独立之短语
     *   （裁二百七十 三7／§二百零八 四6，C 出界四行准），其 role 由 <60 字增至 99 字，逾 ROLE_GATE=60，新版依本件（r52）之治合当分（roleParts）——此非回归而是本件之治所及。
     *   原按九行之断照录于上。
     * 〔r63 门之修〕（§二百十二 一3）剔出之集改取「对照版与今版 role 不同之行」（SX_DIFF，见门头 roleDiffRows），不取「凡逾 60 字」；
     *   并断：集中之行皆在页上、今版 role 确逾门槛、新版确出卡内「所任之役」一节（即其出对读之由确是本件之治所及）。
     * 〔r63 门之修二〕（§二百二十 裁二百七十四 一）上条之「今版 role 确逾门槛」撤（原断照录于门头，改由亦书于彼）：
     *   出对读之集改取 SX_OUT（单列之行而二版确不同者）；其行不问逾否，俱以今版 json 另路断其新形（expectRoleForm → judgeSxForm）。 */
    const a = aAll.filter(x => !SX_OUT.has(x.eid)), b = bAll.filter(x => !SX_OUT.has(x.eid));
    const N_CMP = a.length;   // 对读之行数（实求）
    ok(aAll.length === SX_N && bAll.length === SX_N, W + "px：叔向两版各 " + SX_N + " 卡（期望另路自 event_people.json；旧写死 9）", aAll.length + " / " + bAll.length);
    ok(SX_OUT.size === aAll.length - a.length && SX_OUT.size === bAll.length - b.length && N_CMP === SX_N - SX_OUT.size,
      W + "px：出对读之集＝单列之行而二版 role 确不同者，计 " + SX_OUT.size + " 行（" + fmtD(SX_PART.used) + "），二版俱在页上；余 " + (SX_N - SX_OUT.size) + " 行入零影响对读",
      "叔向总 " + SX_N + " 行／对读 " + a.length + "（旧）、" + b.length + "（新）行");
    for (const d of SX_PART.used) { /* 单列之行：断其新形。期望自今版 json（Node 端），页只作被验者 */
      const row = EP.find(l => l.person_id === SX_PID && l.event_id === d.eid), exp = expectRoleForm(row);
      if (exp.unsupported) { console.log("  ⚠ 〔门自检〕" + d.eid + " 之 role 截点之前有星号或反引号——另路之期未及此形，本门自身出错（exit 2），须补 expectRoleForm"); process.exitCode = 2; continue; }
      const got = await np.evaluate(eval("(" + GRAB_FORM + ")"), d.eid);
      const bad = judgeSxForm(exp, got);
      ok(bad.length === 0, W + "px：〔单列·" + SX_DIFF_EXEMPT[d.eid] + "〕" + d.eid + " 今版 role " + exp.len + " 字（" + (exp.clipped ? "＞" : "≤") + ROLE_GATE + "）→ "
        + (exp.clipped ? "分钉：胶囊＝首句＋「…」，卡内「所任之役」一节载全文逐字" : "不分钉：胶囊之文与今版 role 逐字同，不出卡内一节") + "（期望自 json 另路求，不读 DOM）",
        bad.length ? "★ " + bad.join("；") : "胶囊「" + (got.chipBack.length > 30 ? got.chipBack.slice(0, 28) + "…（" + got.chipBack.length + " 字）" : got.chipBack) + "」" + (exp.clipped ? "；卡内全文 " + got.noteBack.length + " 字" : ""));
      if (got) { /* 〔反证 c〕新形之断咬得住——页上二式（页内 DATA 改其值、生产 renderTimeline 重渲；期望仍取 json，故页与期相左须红），假 got 三式（各只翻一位）。
         *   c1 页上差一字（等长，易第二字）→ 「胶囊之文」须红；
         *   c2 页上越门槛之反向（期≤门槛者令页上作 门槛+1 字而分钉；期＞门槛者令页上截至门槛而不分）→ 「分否」须红；
         *   c3 假 got：只翻分钉之位／只翻卡内一节之有无／（分钉者）卡内全文少一字 → 各须红。事毕复原，复原后之形须与前逐位同。 */
        const s0 = row.role_in_event, alt = s0[1] === "异" ? "同" : "异";
        const vC1 = s0[0] + alt + s0.slice(2);
        const vC2 = exp.clipped ? s0.slice(0, ROLE_GATE) : s0 + "长".repeat(ROLE_GATE + 1 - s0.length);
        const inject = async (v) => { await np.evaluate(eval("(" + SET_ROLE + ")"), { eid: d.eid, v, n: 0 }); await np.waitForTimeout(200); return np.evaluate(eval("(" + GRAB_FORM + ")"), d.eid); };
        const g1 = await inject(vC1), g2 = await inject(vC2), g0 = await inject(s0);
        const b1 = judgeSxForm(exp, g1), b2 = judgeSxForm(exp, g2);
        const rc1 = vC1.length === s0.length && vC1 !== s0 && b1.some(x => x.indexOf("胶囊之文不合") === 0);
        const rc2 = b2.some(x => x.indexOf("分否不合") === 0);
        const f1 = judgeSxForm(exp, Object.assign({}, got, { clipped: !got.clipped }));
        const f2 = judgeSxForm(exp, Object.assign({}, got, exp.clipped ? { hasNote: false } : { hasNote: true, noteLabel: "所任之役", noteBack: s0 }));
        const f3 = exp.clipped ? judgeSxForm(exp, Object.assign({}, got, { noteBack: got.noteBack.slice(0, -1) })) : null;
        const rc3 = f1.length === 1 && f2.length === 1 && (f3 === null || f3.length === 1);
        const restored = JSON.stringify(g0) === JSON.stringify(got) && judgeSxForm(exp, g0).length === 0;
        ok(rc1 && rc2 && rc3 && restored, W + "px：〔反证 c〕" + d.eid + " 新形之断：c1 页上差一字 → 胶囊之文红；c2 页上" + (exp.clipped ? "截至 " + ROLE_GATE + " 字而不分钉" : "作 " + (ROLE_GATE + 1) + " 字而分钉（期 ≤" + ROLE_GATE + " 不分）") + " → 分否红；c3 假 got 只翻分钉位／卡内一节之有无" + (exp.clipped ? "／卡内全文少一字" : "") + " → 各红；复原后逐位同",
          "c1→" + (rc1 ? "红" : "★ 未红") + "；c2→" + (rc2 ? "红" : "★ 未红") + "；c3→" + [f1, f2, f3].filter(x => x !== null).map(x => x.length ? "红" : "★ 未红").join("／") + "；复原 " + restored);
        if (!(rc1 && rc2 && rc3 && restored)) process.exitCode = 2;
      }
    }
    /* ★ r61-Q 校基线·二项期望差异（裁二百二十五 ①，2026-10-13；先查明差在何处，不放判据）
     *   本条原断言『叔向 9 行胶囊与卡体 outerHTML 逐位相同』。今实测 9 卡中 4 卡（E206／E210／E221／E271）卡体不同，
     *   逐处剖开，差异**恰为 r53（27717c3，2026-09-26「⚑H 扩施七栏＋反引号一路」）所致二项、别无他项**：
     *   ① 反引号记法：旧版 `X` 为纯文字；今版 `<code class="md-name">X</code>`。
     *      旧版 X；今版 Y；其由 r53。E206 卡体之反引号**不在其摘要里**（摘要 0 对），而在其所挂引文之 modern_note 注文中（6 对）——
     *      故『E206 无反引号』仅指摘要，卡体内有；E271＝摘要 5 对＋引文注 8 对；E221＝20 对。
     *   ② 事件摘要之成对星号：旧版摘要里 `**x**` 为裸星号；今版 `<strong>x</strong>`（⚑H 扩施至 events.summary）。
     *      旧版 X；今版 Y；其由 r53。惟 E210 摘要含一对（`**本条为晏婴、叔向共用事件**`）。
     *   期望之数皆另路自 events.json／passages.json 数出（不读 DOM）：每卡 <code> 枚数＝摘要与其引文注文之反引号对数之和；
     *   摘要 <strong> 枚数＝摘要内成对星号数。
     *   对读之法：把今版卡体**逆施**此二项（<code>→反引号；仅摘要段内 <strong>→**），须与旧版**逐位全等**；逆施之外一字之差俱红。
     *   〔胶囊（.role-chip）不在差异之列〕仍断逐位相同。 */
    const sxExpect = (eid) => {
      const e = EVS.find(x => x.id === eid);
      const codeN = (e.summary.match(BT_PAIR) || []).length + PASS.filter(q => q.event_id === eid).reduce((n, q) => n + ((q.modern_note || "").match(BT_PAIR) || []).length, 0);
      return { codeN, sumStrong: (e.summary.match(STAR_PAIR) || []).length };
    };
    const sxInverse = (html) => {
      if (html == null) return html;
      let h = html.replace(/<code class="md-name">([\s\S]*?)<\/code>/g, (_, x) => "`" + x + "`");
      const i = h.indexOf('<p style="margin: 0px;">'), j = i < 0 ? -1 : h.indexOf("</p>", i);
      if (i >= 0 && j > i) h = h.slice(0, i) + h.slice(i, j).replace(/<strong>/g, "**").replace(/<\/strong>/g, "**") + h.slice(j);
      return h;
    };
    const domDiff = b.filter((x, i) => x.chipHTML !== a[i].chipHTML || sxInverse(x.bodyHTML) !== a[i].bodyHTML || x.eid !== a[i].eid);
    ok(domDiff.length === 0, W + "px：叔向对读 " + N_CMP + " 行（总 " + SX_N + " 行）胶囊 outerHTML 逐位相同；卡体逆施『①<code>→反引号、②摘要内 <strong>→**』二项期望差异后与旧版逐位全等（DOM 零影响之证；逆施之外零差异）",
      domDiff.length ? JSON.stringify(domDiff.slice(0, 2).map(x => x.eid)) : "零差异");
    const nDiffCards = b.filter((x, i) => x.bodyHTML !== a[i].bodyHTML).map(x => x.eid);
    const sxBad = b.filter(x => {
      const ex = sxExpect(x.eid);
      const codeN = (x.bodyHTML.match(/<code class="md-name">/g) || []).length;
      const sumStrong = ((x.sum || "").match(/<strong>/g) || []).length;
      return codeN !== ex.codeN || sumStrong !== ex.sumStrong;
    }).map(x => x.eid);
    ok(sxBad.length === 0, W + "px：期望之核——每卡 <code.md-name> 枚数＝摘要＋引文注文之反引号对数（自 json 另路数）、摘要 <strong> 枚数＝摘要成对星号数",
      sxBad.length ? JSON.stringify(sxBad) : N_CMP + " 卡俱合；有差之卡 " + nDiffCards.join("、"));
    { /* 〔反证〕r56 款：对今版之真卡注入同型之病，逆施后对读须红 */
      const k = b.findIndex(x => /<code class="md-name">/.test(x.bodyHTML)), k2 = b.findIndex(x => /<strong>/.test(x.sum || ""));
      const r1 = sxInverse(b[k].bodyHTML.replace('<code class="md-name">', '<code class="md-nam">')) !== a[k].bodyHTML;
      const r2 = sxInverse(b[k].bodyHTML.replace("</p>", "X</p>")) !== a[k].bodyHTML;
      const r3 = sxInverse(b[k2].bodyHTML.replace("<strong>", "<strong>Y")) !== a[k2].bodyHTML;
      ok(r1 && r2 && r3, W + "px：〔反证〕<code> 类名改一字／卡体多一字／摘要粗体内多一字——逆施后对读须各自当场红（r56 款）", "类名→" + r1 + "；多字→" + r2 + "；粗体内→" + r3 + "（true＝已红）");
    }
    ok(b.every(x => !x.hasNote), W + "px：叔向对读 " + N_CMP + " 行一律不出卡内「所任之役」一节（其值本短，不当受任何影响）");
    const rectDiff = b.filter((x, i) => JSON.stringify(x.rect) !== JSON.stringify(a[i].rect));
    if (W === 1440) {
      ok(rectDiff.length === 0, "1440px：叔向对读 " + N_CMP + " 行胶囊盒矩形（相对卡之 x/y/宽/高）**逐位相同**（像素零影响之证）",
        rectDiff.length ? JSON.stringify(rectDiff.slice(0, 3).map(x => [x.eid, x.rect, a.find(y => y.eid === x.eid).rect])) : "零差异");
    } else {
      /* ★ 375px 下两版盒矩形**本就不可能相同**，且不同正是本件之目的——
       *   旧版此宽下叔向 9 行溢出其 8（§三之二实测），新版不溢出。
       *   故此处不断「相同」，改断「新版不溢出且文字一字未少」，并把差异逐行打印留痕。 */
      console.log("    375px 叔向盒矩形两版之差（旧→新，x/y/宽/高）：");
      for (const x of b) {
        const y = a.find(z => z.eid === x.eid);
        console.log("      " + x.eid + "  " + JSON.stringify(y.rect) + " → " + JSON.stringify(x.rect));
      }
      /* ★ r61-X 替代之断（裁二百三十一 二3）。旧断言原文：
       *     ok(rectDiff.length === 8 || rectDiff.length === 9,
       *       "375px：叔向盒矩形两版有差 " + rectDiff.length + " 行 —— **此差即甲之治**（旧版此宽下 9 行溢出其 8），不是回归；…")
       *   其由：「8 或 9」是范围之断，且系于叔向之行数（同数据对读不能钉于当日数据，r61-T 呈）——叔向增事即漂。
       *   今断：「两版盒矩形有差之行之集 ＝ 旧版此宽溢出之行之集」——二集俱于**同一跑、同一份数据**量得
       *   （一为新旧二页盒矩形之比，一为旧版页上 MEASURE 之溢出量），异路而互证；不系叔向之行数，且比「8 或 9」更严
       *   （差须恰落溢出之行，不多不少）。并断旧版溢出之集非空（否则二空集相等即空转）。 */
      const oldOverIds = (await op.evaluate(eval("(" + MEASURE + ")"))).filter(r => r.over > 0.5 && !SX_OUT.has(r.eid)).map(r => r.eid).sort(); /* r63：出对读之行（SX_OUT）亦自溢出之集同剔，二集同范围 */
      const diffIds = rectDiff.map(x => x.eid).sort();
      ok(oldOverIds.length > 0 && JSON.stringify(diffIds) === JSON.stringify(oldOverIds),
        "375px：叔向两版盒矩形有差之行之集＝旧版此宽溢出之行之集（同一跑量得；此差即甲之治，不是回归；DOM 仍逐位相同，上条已断）",
        "有差 " + diffIds.length + " 行［" + diffIds.join(",") + "］／旧版溢出 " + oldOverIds.length + " 行［" + oldOverIds.join(",") + "］");
    }
    if (SX_PROBE) { /* 〔反证 iii·页上〕假令 SX_PROBE 之 role 逾门槛而二版未变（页内 DATA 改其值、生产 renderTimeline 重渲；事毕复原再渲）：
       *   其行不在 SX_OUT（出对读须经单列，不随长度），仍在对读之内——上文「一律不出卡内一节」之判须当场红。证逾门槛之行不复默然出范围。
       *   〔r63 门之修二〕判据未易，照旧；只 SX_DIFF 易名 SX_OUT、setRole 提至门头（SET_ROLE，与反证 c 共用）。 */
      const keep = await np.evaluate(eval("(" + SET_ROLE + ")"), { eid: SX_PROBE, v: null, n: ROLE_GATE + 1 });
      await np.waitForTimeout(200);
      const bFake = (await np.evaluate(eval("(" + grab + ")"))).filter(x => !SX_OUT.has(x.eid));
      await np.evaluate(eval("(" + SET_ROLE + ")"), { eid: SX_PROBE, v: keep, n: 0 });
      await np.waitForTimeout(200);
      const bBack = (await np.evaluate(eval("(" + grab + ")"))).filter(x => !SX_OUT.has(x.eid));
      const red = bFake.some(x => x.eid === SX_PROBE) && !bFake.every(x => !x.hasNote) && bFake.filter(x => x.hasNote).every(x => x.eid === SX_PROBE);
      const restored = JSON.stringify(bBack.map(x => [x.eid, x.chipHTML, x.hasNote])) === JSON.stringify(b.map(x => [x.eid, x.chipHTML, x.hasNote]));
      ok(red && restored, W + "px：〔反证 iii〕页内令 " + SX_PROBE + " 之 role 作 " + (ROLE_GATE + 1) + " 字（未变而逾门槛）→ 其行仍在对读之内，「不出卡内一节」之判当场红；复原后与前逐位同",
        "对读内出卡内一节者［" + bFake.filter(x => x.hasNote).map(x => x.eid).join(",") + "］（非空＝已红）；复原 " + restored);
      if (!red || !restored) process.exitCode = 2;
    }
  }

  /* ================= §五 未越界之证 ================= */
  console.log("\n【五】未越界之证");
  const untouched = await n1440.p.evaluate(() => {
    const evt = DATA.events.find(e => e.id === "E146");
    const host = document.createElement("div"); host.appendChild(eventQuotesFrag(evt));
    const bq = host.querySelector('blockquote.quote[data-qid="Q442"]');
    return { text: bq.querySelector("p.q-text").outerHTML, swap: !!bq.querySelector(".q-diplo-toggle") };
  });
  const untouchedOld = await o1440.p.evaluate(() => {
    const evt = DATA.events.find(e => e.id === "E146");
    const host = document.createElement("div"); host.appendChild(eventQuotesFrag(evt));
    const bq = host.querySelector('blockquote.quote[data-qid="Q442"]');
    return { text: bq.querySelector("p.q-text").outerHTML, swap: !!bq.querySelector(".q-diplo-toggle") };
  });
  ok(untouched.text === untouchedOld.text, "`quote_original` 一路一字未碰：Q442 引文正文两版 outerHTML 全等（r44d 之训）", untouched.text.length + " 字符");
  ok(untouched.swap && untouchedOld.swap, "释文原貌切换钮两版俱在");
  /* ★ r61-Q 校基线·类㈡『历史断言』（裁二百二十五 ②㈡，2026-10-13）：
   *   原：以今日 DATA 之行数断『数据一字未动：694／265／509』。此是**对 r52 那一笔提交（3b5f38a）之断言**，在今 HEAD 上本就不该成立
   *   （库已增至 871／314／628）；若改成今数即成『r52 之后数据未动』，假。
   *   新：不改其数，改书为对其提交之断言——① 该提交自身未动 data/ 与 site/data/（git diff --name-only 3b5f38a^ 3b5f38a）；
   *        ② 该提交时点之 site/data 行数仍是 694／265／509（git show 3b5f38a:site/data/…）。
   *   其义（『r52 件一字未动数据』）不变，其数不漂。 */
  const R52 = "3b5f38a";
  const touched = execFileSync("git", ["diff", "--name-only", R52 + "^", R52, "--", "data", "site/data"], { cwd: ROOT }).toString().trim();
  ok(touched === "", "数据一字未动（对 r52 提交 " + R52 + " 之断言）：该提交未触 data/ 与 site/data/（裁六①）", touched ? "触及：" + touched : "git diff --name-only 无输出");
  const cnt52 = ["event_people", "events", "passages"].map(n => JSON.parse(execFileSync("git", ["show", R52 + ":site/data/" + n + ".json"], { cwd: ROOT, maxBuffer: 64 * 1024 * 1024 }).toString()).length);
  ok(cnt52[0] === 694 && cnt52[1] === 265 && cnt52[2] === 509, "该提交时点 site/data 行数：event_people 694／events 265／passages 509（裁六①；此三数是对该提交的断言，不随今日之库漂）", cnt52.join(" / "));
  { /* 〔反证〕r56 款：本断言咬得住——换一个确实动过 site/data 的提交，同法须得非空 */
    const other = execFileSync("git", ["log", "-1", "--format=%h", "--", "site/data/passages.json"], { cwd: ROOT }).toString().trim();
    const t2 = execFileSync("git", ["diff", "--name-only", other + "^", other, "--", "data", "site/data"], { cwd: ROOT }).toString().trim();
    ok(t2 !== "", "〔反证〕换用动过 site/data 之提交 " + other + "，同一断言法须得非空（即会红）", t2.split("\n")[0] || "★ 空：量具作假");
  }
  ok(errs.length === 0, "两版四页零 pageerror", errs.slice(0, 3).join(" | ") || "零");

  for (const c of [n1440, n375, o1440, o375, oD1440, oD375]) await c.ctx.close();
  await browser.close(); sNew.close(); sOld.close(); sOldD.close();

  console.log("\n=== 合计 " + checks + " 项，FAIL " + fails + " ===");
  process.exit(process.exitCode === 2 ? 2 : fails ? 1 : 0);   // r62-L：门自检出错（集空、反证不红）压过判红
})().catch(e => { console.error(e); process.exit(2); });
