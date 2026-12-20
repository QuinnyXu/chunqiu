/* 经纬春秋 · 四屏原型（原生 JS，无外部依赖）
 * 史料文本一律来自 site/data/*.json；本文件只含界面文案与设计配置。 */
"use strict";

/* ===== 底图之契（site/assets/map/base_map.svg ↔ 本文件）与载时自验（裁九十九②③④、裁一百〇五①） =====
 *
 * 【何以写在此】`base_map.svg` **不入资产指纹之戳**（裁九十九①：`tools/stamp_assets.py` 之德在「无名单」，
 * 而此图 `index.html` 内 0 处、本文件内 1 处；欲戳之则二途俱坏——或在 JS 内写死其名而废其无名单之德，
 * 或令戳去解析 `fetch` 字面而漏掉 `assets/icons/<name>.svg` 以变量拼成之 52 物且报绿。裁一百〇五①
 * 据此实测再定「不建二阶之戳」）。**所当治者不是缓存，是「坏而不声」**：旧图若无所需之 id，
 * 注入后 `querySelector` 得 null，其后 append 抛错，图即不出——而读者不知何故。
 * 故改以**载时自验**守之，并先把契写下来：**契写下来，方能验其变；写不全者，其所漏之一项即是日后静默之坏。**
 *
 * 【契之清册】本文件今日所依赖之底图结构，逐一列明（括号内书其依赖之处）：
 *  ① **外层 `<svg>`**（三处注入点皆以 `querySelector("svg")` 取之）：
 *     `buildHomeMap()`（首页地图）、`renderMap()`（人物地图）、`cmpBuildMap()`（并观地图），
 *     三处各以 `innerHTML = baseMapText` 注入同一份底图文本（见 `baseMapText` 之 fetch）。
 *  ② **`#layer-anchors`**（**二处**：`renderMap()`、`cmpBuildMap()`）：空组一枚，
 *     轨迹 polyline、锚点、交会环、行进标记皆 append 其内。其不在则图不出——载时自验所守之第一物。
 *  ③ **海报化所改之节点**（**`buildHomeMap()` 一处所独用**；人物地图与并观地图用原参数，三处共用同一文件）：
 *     ·`#layer-states`／`#layer-states-west`／`#layer-states-southeast` **三组本身** —— 改其 `fill-opacity` 为 0.5；
 *     ·`#layer-labels text[data-state]` —— **国名文本**，改其 `font-size` 为 26、`fill` 为 `#4E4338`；
 *     ·上三组内之 `ellipse[data-state]` —— **每国热区所据之色块**：`ellipseFinalGeom()` 读其
 *       `cx`／`cy`／`rx`／`ry` **属性**（非 getBBox），并读 `el.parentNode.transform.baseVal` 之合并变换
 *       （故椭圆须为该图层组之**直接子节点**；东部三组带仿射矩阵、西部无变换即单位阵）；
 *       其 `data-state` 之值即分区之键（`homeGroups`／`HOME_BADGE_POS`）。
 *  ④ **`#layer-labels` 之子组须带 `font-size` 属性**（`renderMap()`／`cmpBuildMap()` 之缩放补偿
 *     取 `g.getAttribute("font-size")` 写入 `dataset.fs`；缺则回退 "14"，字号遂与底图不符而不报）。
 *  ⑤ **外层 `<svg>` 之 `viewBox` 须为 `0 0 1200 700`**，与本文件 `MAP_W`／`MAP_H` 及 `project()` 之
 *     投影常数同源（见 `base_map.svg` 之 `<desc>` 与 docs/conventions.md 之投影式）；
 *     不符则一切落点整体偏移**而无一处报错**。
 *  ⑥ **不系于结构者（不入自验）**：`path, polyline, line, circle, ellipse` 之全量 `vector-effect`、
 *     `[data-r]`／`[data-fs]` 之缩放补偿——皆按形取之，底图增删节点不致其坏。
 *
 * 【一约】（裁九十九④；**同文另书于 `site/assets/map/base_map.svg` 头，二处俱在**）
 *  一、**凡动 `base_map.svg` 之结构者，同件须复读本清册**——改其 id、改其嵌套、去其 `data-state`、
 *      移其 `transform`、换其 `viewBox`，皆在此列。
 *  二、**凡本文件新依赖一个 id 者，同件须确认该 id 已在今日生产所服之图内**——否则缓存之窗
 *      （实测 `Cache-Control: max-age=14400`）即令**新 `app.js` 配旧图**，**四小时内图不出**。
 *      新依赖之 id 并须**同件**落入下方 `BASE_MAP_NEEDS`，方得载时自验之护。
 */
/* 载时自验所验者（写作 CSS 选择器，一式兼验其 id 与其属性之形）。
 * 所缺者**原文照报**，故其告自带所缺之 id——无须另备一份 id 清单与之同步。 */
const BASE_MAP_NEEDS = {
  home: ["#layer-states ellipse[data-state]", "#layer-states-west ellipse[data-state]",
         "#layer-states-southeast ellipse[data-state]", "#layer-labels text[data-state]"],
  single: ["#layer-anchors", "#layer-labels g[font-size]"],
  dual:   ["#layer-anchors", "#layer-labels g[font-size]"],
};
/* 注入底图后自验其契：俱在则返回外层 `<svg>`；缺一即**显式报出**（一行可见之告落在图框之内，
 * 并 console.error 记所缺之选择器）而返回 null，调用方据此停手。
 * ★ 旧式 `if (!svg) return;` 正是**静默之形**——图不出而读者不知何故；
 *   **一个静默的 return，与一个没有门的不变量是同一回事：其坏时无人知，而无人知即无人治。**
 *   故此处之告**须有声**，且其声须在读者那一侧（不止于控制台）。 */
function mountBaseMap(box, where, needs) {
  const svg = box.querySelector("svg");
  const missing = [];
  if (!svg) {
    missing.push("外层 <svg>");
  } else {
    needs.forEach(sel => { if (!svg.querySelector(sel)) missing.push(sel); });
    const vb = (svg.getAttribute("viewBox") || "").trim().split(/[\s,]+/).map(Number);
    if (vb.length !== 4 || vb[0] !== 0 || vb[1] !== 0 || vb[2] !== MAP_W || vb[3] !== MAP_H) {
      missing.push('viewBox="0 0 ' + MAP_W + " " + MAP_H + '"（今为「' + (svg.getAttribute("viewBox") || "无") + '」）');
    }
  }
  if (!missing.length) return svg;
  const msg = "底图未按契载入（" + where + "）：缺 " + missing.join("、")
    + "——多半是浏览器缓存中的旧 assets/map/base_map.svg，请强制刷新（Ctrl/⌘+Shift+R）后重试；"
    + "若刷新无效，是底图与 app.js 之契已变，见二者文件头之「契之清册」。";
  const p = document.createElement("p");
  p.className = "base-map-breach";
  p.setAttribute("role", "alert");
  /* ★★ 下三行之样式**有意内联，不入 `styles.css`**——**非疏懒，勿搬**（裁一百一十八，2026-10-02 EDT）。
   *   r55 曾议搬之、领队亦曾排入次轮，而站长改其向。**其由在判据，不在体例**：
   *   走查门昔只断 `.base-map-breach` **之枚数**，而「**存在而不可见之告**」与「**无告**」
   *   在那个判据之下**输出一模一样**（裁一百一十四 四款：「没有错」与「没有跑到」须可分）。
   *   样式一入 `styles.css`，即落进数百条规则之中，**日后一次重排即可令其静默，而无一门会红**；
   *   内联之 `cssText` 其优先级仅次于 `!important`，**且与造它的这段码同处一文件**。
   *      ★ 〔2026-10-02 勘·裁一百二十②〕**惟其只及所声之属——见下界㈡。**
   *      裁一百一十八① 原书「外头改不动它」，**其不实已勘**（任务书 §十二 该款就地勘注）；
   *      ★ 而其所勘之实，r57-B 已先写于下界㈡，**故此处不另立一段，只指其路**。
   *   并记二事：① 告之形与告之由当同处一处——下一个人改这段自验之码时，**其所见即其所现**；
   *   ② 此系**一个元素、一处所造、一个函数**，移样式出 JS 之常由（复用／换肤／易维护）
   *   **于一个单例之错条上俱不成立**。
   * ★ 其界，当记二条：
   *   ㈠ 下三行所系之三变量（`--cinnabar`／`--silk-panel`／`--serif`）**只管颜色与字体**；
   *      「**可见**」所必需者（`<p>` 之块级默认、`margin`／`padding`／`font-size`／`line-height`）
   *      **一律不写在变量里**——★ **颜色与字体可退，可见不可退**（裁一百一十八②）。
   *      其验在 `tools/qa/vision_r55.js` §四·甲：以一页覆该三变量为 `initial` 喂之，量其框、其字号、其对比度。
   *   ㈡ **内联所护者只及其所声之属**：`display` 不在此 `cssText` 之内，
   *      故外间一条 `.base-map-breach{display:none}` 仍能令其静默（无须 `!important`）。
   *      ★ **故「不搬」不足以自保，须以判据补之**：其门之断已并问
   *      `offsetParent` 非 `null` 与 `display`／`visibility`／`opacity` 俱不隐（裁一百一十八③，门之 §三），
   *      并自带其反证于门之 §四·乙（元素在而 `display:none`，其果须红）。 */
  p.style.cssText = "margin:.6rem 0;padding:.5rem .7rem;border:1px solid var(--cinnabar);"
    + "background:var(--silk-panel);color:var(--cinnabar);font-family:var(--serif);"
    + "font-size:.92rem;line-height:1.55;";
  p.textContent = msg;
  box.appendChild(p);
  console.error("[base_map 契] " + msg);
  return null;
}

/* ---------- 设计配置（见 docs/design/design_notes.md） ---------- */
/* 顺序即选人页分区内顺序；分组按 people.state 首国自动生成，新国加入只增分区。
 * home：分区归属覆盖项（武姜 state「申/郑」，人物线全在郑，归郑分区，卡上仍标流向） */
/* 主题色 color 不在此写死：国色制（r24a 裁定）以 styles.css :root 的 --state-<国> 各变量为单一源，
 * resolveProtoColors() 于启动时按人物所属国读入填充 meta.color
 * （「国色定色、徽记定人、纹理定轨」，见 design_notes v2.0 §2.0）。
 * 个人色 --p-<id> 已于 r24a 全数退役——新增主角不需要取色，只需一枚徽记（badge）。
 * home：分区归属覆盖项（武姜按 state 首国本为「申」，人物线全在郑，归郑分区，卡上仍标流向）。 */
const PROTAGONISTS = [
  /* r62-X2（裁二百五十一 四，站长定）：女性一级之分区取「事迹所系最多、影响最深之国」，所嫁之国是常例、非定则；
   * 文姜为特例归齐（state「齐/鲁」首国即齐，值同首国，站无所变）。照蒯聩「明书 home 免链序之疑」之例明书之，
   * 免后人照「所嫁之国」之例误改为鲁。见 docs/conventions.md §6.7 v1.54 加注。 */
  { id: "P_WENJIANG",    color: "", badge: "badge_wenjiang",    fallback: "文姜", home: "齐" },
  { id: "P_QIXIANG",     color: "", badge: "badge_qixiang",     fallback: "齐襄公" },
  { id: "P_QIHUAN",      color: "", badge: "badge_qihuan",      fallback: "齐桓公" },
  { id: "P_GUANZHONG",   color: "", badge: "badge_guanzhong",   fallback: "管仲" },
  { id: "P_BAOSHUYA",    color: "", badge: "badge_baoshuya",    fallback: "鲍叔牙" },
  /* r62-M（裁二百四十、裁二百四十三）：齐僖公降二级（badge_qixi.svg 留档不删，只解其挂），齐分区一级 7→6。 */
  /* r62-U-乙（裁二百四十九 二；站长示可 §一百十七 二2）：升鲁、齐五人，齐分区一级 6→8、鲁 5→8，全库 44→49。
   * 齐、鲁二组之序：一则贯之——**新人依其徽记所取之事之年插入组内年序之位，旧人相对之序一字不动**；
   *   五人之徽记年序与其库中首见之序（(year_bce, sort_key, id) 之首事）俱同，无二解。
   *   齐：鲍叔牙（庄九）→ 崔杼（襄二十五，前 548；首见前 599）→ 晏婴（襄二十八，前 545；首见前 556）→ 陈恒（哀二十七，前 468；首见前 481）。
   *   鲁：曹刿（庄十）→ 季文子（襄五，前 568；首见前 621）→ 穆姜（襄九，前 564；首见前 608）→ 叔孙豹（昭元，前 541；首见前 575）→ 孔子（哀十一，前 484）。
   * 徽记取材（俱经传与《国语》本文，不取《诗》、不取后出层；画其人之行；出稿与撞形之量见 team/r62VU_yi_drafts/）：
   *   崔杼＝大宫（badge_cuizhu）：Q276「崔杼立而相之……盟國人於大宮」——重檐屋顶、二楹；
   *   陈恒＝鞭（badge_chenheng）：Q720「馬不出者．助之鞭之」——策柄缠束、鞭梢回曲。
   * 二人 state 只「齐」，省 home（同晋组之例）。 */
  { id: "P_CUIZHU",      color: "", badge: "badge_cuizhu",      fallback: "崔杼" },
  { id: "P_YANYING",     color: "", badge: "badge_yanying",     fallback: "晏婴" },
  { id: "P_CHENHENG",    color: "", badge: "badge_chenheng",    fallback: "陈恒" },
  { id: "P_LUYIN",       color: "", badge: "badge_luyin",       fallback: "鲁隐公" },
  { id: "P_LUHUAN",      color: "", badge: "badge_luhuan",      fallback: "鲁桓公" },
  { id: "P_LUZHUANG",    color: "", badge: "badge_luzhuang",    fallback: "鲁庄公" },
  { id: "P_CAOGUI",      color: "", badge: "badge_caogui",      fallback: "曹刿" },
  /* r62-U-丙（裁二百六十三 四、五；站长「照荐」§一百七十六）：升秦、晋、楚、鲁四人，秦 2→3、晋 8→9、楚 4→5、鲁 8→9，全库 49→53。
   * 插序之则（裁二百六十三 五，新定、自此通用）：组内既有之序不动；新人以 people.csv active_years_bce 之**首年**为准，
   *   插于组内首位首年晚于新人者之前，无则殿后。徽记取材俱经传与《国语》本文，画其人之行；出稿与撞形之量见 team/r62U_bing_drafts/。
   * 各人之注随其行。 */
  /* r62-U-丙：哀姜（首年前 670）插于曹刿之后、季文子之前（季文子首年 前 621 为组内首位晚于前 670 者）。
   * 徽记＝柩车（badge_aijiang）：Q750（僖元经）「夫人姜氏薨于夷，齊人以歸……夫人氏之喪至自齊」、Q749（闵二传）「以其尸歸」
   *   ——一柩（首高尾低）置于车上、二轮：「以归」「丧至」之物象。车为示意之器（经只书「以歸」「喪至」，不书车）。
   *   取材照编年著录之调：只取其死后之物象，不画其身、不画杀之状。
   * state「齐/鲁」，首国为齐，照任务书明书 home「鲁」（所嫁之国，其事俱在鲁）。 */
  { id: "P_AIJIANG",     color: "", badge: "badge_aijiang",     fallback: "哀姜", home: "鲁" },
  /* r62-U-乙（同上）：鲁三人续曹刿、在孔子前（序之由见齐组注）。徽记取材：
   *   季文子＝马不食粟（badge_jiwenzi）：Q777（襄五传）「無衣帛之妾．無食粟之馬」、Q778（《国语·鲁语上》）「妾不衣帛，馬不食粟」
   *     ——马首侧影、前一丛刍（画其俭之所见，不画粟）；
   *   穆姜＝艮（badge_mujiang）：Q782（襄九传）「始往而筮之．遇艮之八」——艮之经卦三画（上一阳、下二阴）；
   *     **所画为筮所得之卦，非其「元亨利贞」之论**（四德之论不可画，以其所驳之卦当之）；
   *   叔孙豹＝裂帛（badge_shusunbao）：Q788（昭元传，虢之会）「召使者裂裳帛而與之．曰帶其褊矣」——一条裂端参差之帛带。
   * 穆姜 state「齐/鲁」，首国为齐，照任务书明书 home「鲁」（所嫁之国，其事俱在鲁）；季文子、叔孙豹 state 只「鲁」，省 home。 */
  { id: "P_JIWENZI",     color: "", badge: "badge_jiwenzi",     fallback: "季文子" },
  { id: "P_MUJIANG",     color: "", badge: "badge_mujiang",     fallback: "穆姜", home: "鲁" },
  { id: "P_SHUSUNBAO",   color: "", badge: "badge_shusunbao",   fallback: "叔孙豹" },
  /* 孔子为鲁色家族第 5 位、全库第 34 位主角（r49 裁定三：胡簋定稿过裁，随本件升位）。
   * 其 state 只「鲁」一国，不需 home 覆盖；全景环序由 panoPeople() 的 id 排序自然落 i=8
   * （齐弧 7 人在前，鲁弧内 P_CAOGUI ＜ P_KONGZI ＜ P_LUHUAN），左曹刿、右鲁桓公，
   * 即 r49 任务 1 实测所记之位——不另手排。徽记＝胡簋（badge_kongzi），取《左传·哀公十一年》
   * 「胡簋之事．則嘗學之矣．甲兵之事．未之聞也」，只取簋之通形、不据杜注断瑚琏（design_notes v2.11）。 */
  { id: "P_KONGZI",      color: "", badge: "badge_kongzi",      fallback: "孔子" },
  { id: "P_ZHENGZHUANG", color: "", badge: "badge_zhengzhuang", fallback: "郑庄公" },
  { id: "P_ZHENGZHAO",   color: "", badge: "badge_zhengzhao",   fallback: "郑昭公" },
  { id: "P_WUJIANG",     color: "", badge: "badge_wujiang",     fallback: "武姜", home: "郑" },
  { id: "P_JIZHONG",     color: "", badge: "badge_jizhong",     fallback: "祭仲" },
  { id: "P_ZICHAN",      color: "", badge: "badge_zichan",      fallback: "子产" },
  { id: "P_JINWEN",      color: "", badge: "badge_jinwen",      fallback: "晋文公" },
  { id: "P_QINMU",       color: "", badge: "badge_qinmu",       fallback: "秦穆公" },
  { id: "P_CHUCHENG",    color: "", badge: "badge_chucheng",    fallback: "楚成王" },
  { id: "P_CHUZHUANG",   color: "", badge: "badge_chuzhuang",   fallback: "楚庄王" },
  /* r62-U-丙（插序之则见鲁组哀姜注）：申包胥（首年前 522）插于楚庄王之后、楚昭王（首年前 516）之前。
   * 徽记＝庭墙（badge_shenbaoxu）：Q374（定四传）「立依於庭牆而哭，日夜不絕聲，勺飲不入口七日」——版筑之墙三层、墙下一勺横置。
   * state 只「楚」，省 home。 */
  { id: "P_SHENBAOXU",   color: "", badge: "badge_shenbaoxu",   fallback: "申包胥" },
  /* r62-M（裁二百四十 三1、裁二百四十三 三1 站长择定徽记甲）：楚昭王升一级，楚分区一级 3→4。徽记＝望山（badge_chuzhao）：
   * 取《左传·哀公六年》「三代命祀，祭不越望。江、漢、雎、章，楚之望也……河非所獲罪也」（Q477）——一山二峰、下一水，山川之望。
   * 楚君之序续于庄王之后；state 只「楚」，home 照任务书明书。 */
  { id: "P_CHUZHAO",     color: "", badge: "badge_chuzhao",     fallback: "楚昭王", home: "楚" },
  { id: "P_XIGUI",       color: "", badge: "badge_xigui",       fallback: "息妫", home: "楚" },
  { id: "P_LIJI",        color: "", badge: "badge_liji",        fallback: "骊姬" },
  /* r62-U-丙（插序之则见鲁组哀姜注）：怀嬴（首年前 638）插于骊姬之后、叔向之前（晋组今序本非年序，照则以首年定：
   *   晋文公、骊姬之后首位首年晚于前 638 者为叔向）。徽记＝沃盥（badge_huaiying）：Q648（僖二十三传）「奉匜沃盥，既而揮之」、
   *   Q092（《国语·晋语四》）同事——匜（流在右、鋬在左）倾而水滴下于盘。
   * state 首国为秦，照任务书明书 home「晋」。 */
  { id: "P_HUAIYING",    color: "", badge: "badge_huaiying",    fallback: "怀嬴", home: "晋" },
  { id: "P_SHUXIANG",    color: "", badge: "badge_shuxiang",    fallback: "叔向" },
  /* r61-H（裁二百一十九）：介之推降二级（裁二百一十五 ④；badge_jiezhitui.svg 留档不删，只解其挂），祁奚、韩厥升一级。
   * 晋组续于叔向之后，二人依主事年先后：韩厥（成公二年鞌之战）先、祁奚（襄公三年举贤）后。二人 state 只「晋」，无需 home。 */
  /* r61-M（裁二百二十二，2026-10-12）：赵盾、郤克、栾书升一级，晋分区一级 5→8。三人 state 只「晋」，无需 home。
   * 晋组之序依各人主事年先后，前接叔向、后连韩厥与祁奚（H 已定二人之序，一字不动）：
   * 赵盾（宣公二年，弑灵公·董狐直笔）→ 郤克（成公二年鞌之战，与韩厥同年，郤克为主帅，故先）→ 韩厥（成公二年）
   * → 栾书（成公十六年鄢陵，尾及襄前）→ 祁奚（襄公三年举贤）。 */
  { id: "P_ZHAODUN",     color: "", badge: "badge_zhaodun",     fallback: "赵盾" },
  { id: "P_XIKE",        color: "", badge: "badge_xike",        fallback: "郤克" },
  { id: "P_HANJUE",      color: "", badge: "badge_hanjue",      fallback: "韩厥" },
  { id: "P_LUANSHU",     color: "", badge: "badge_luanshu",     fallback: "栾书" },
  { id: "P_QIXIDAFU",    color: "", badge: "badge_qixidafu",    fallback: "祁奚" },
  { id: "P_MUJI",        color: "", badge: "badge_muji",        fallback: "穆姬", home: "秦" },
  /* r62-U-丙（插序之则见鲁组哀姜注）：蹇叔（首年约前 655）组内无首年晚于之者，殿后——秦穆公、穆姬、蹇叔。
   * 徽记＝二陵（badge_jianshu）：Q646（僖三十二传）「晉人禦師必於殽，殽有二陵焉……必死是間，余收爾骨焉」
   *   ——二丘相对、中一路蜿蜒入其间：其人哭送之时所言之地。state 只「秦」，省 home。 */
  { id: "P_JIANSHU",     color: "", badge: "badge_jianshu",     fallback: "蹇叔" },
  /* r63-U-丁 乙段（§二百十六 站长择「新甲」；裁二百七十七 一2）：孟明视升一级，秦 3→4，全库 53→54。
   * 插序之则（见鲁组哀姜注）：孟明视首年前 628，组内秦穆公、穆姬、蹇叔无首年晚于之者，殿后——秦穆公、穆姬、蹇叔、孟明视。
   * 徽记＝舟中（badge_mengming）：Q876（僖三十三传，挂 E469）「公使陽處父追之，及諸河，則在舟中矣……孟明稽首曰……三年將拜君賜」
   *   ——右一道岸（晋在东）、左一舟已离岸首昂向西（归秦）、舟下一道水；无桅、无旆、不画人。名作「舟中」，
   *   不用「济河」二字（与晋文公「济河之舟」分）。出稿与撞形之量见 team/u_ding_draft/_v2/。state 只「秦」，省 home。 */
  { id: "P_MENGMING",    color: "", badge: "badge_mengming",    fallback: "孟明视" },
  { id: "P_ZHUANGJIANG", color: "", badge: "badge_zhuangjiang", fallback: "庄姜", home: "卫" },
  { id: "P_XUANJIANG",   color: "", badge: "badge_xuanjiang",   fallback: "宣姜", home: "卫" },
  /* r62-U-甲（裁二百四十六；裁二百四十七 站长示可 §一百〇七）：升卫五人，卫分区一级 2→7。
   * 卫组之序：通组依各人徽记所取之事之年先后（亦即各人于库中首见之序）——庄姜、宣姜在前一字不动，五人续之：
   *   甯武子（僖二十八，前 632）→ 孙林父（襄七，前 566）→ 定姜（襄十，前 563）→ 卫献公（襄十四，前 559）→ 蒯聩（哀二，前 493）。
   * 徽记取材（俱经传本文，不取《诗》、不取后出层；画其人之行）：
   *   甯武子＝饘（badge_ningwuzi）：Q838「甯子職納橐饘焉」——三足鬲上三缕热气；
   *   孙林父＝并登（badge_sunlinfu）：Q780「公登亦登」——二阶并行而上；
   *   定姜＝释兆（badge_dingjiang）：Q814「姜氏問繇」而断「禦寇之利」——龟腹甲、中缝一卜坼；
   *   卫献公＝射鸿（badge_weixiangong）：Q815「射鴻於囿」——一鸿展翅、下一矢上射；
   *   蒯聩＝戈（badge_kuaikui）：Q852「大子救之以戈」——援、内、胡、秘、鐏。
   * 定姜 state 只「卫」而照任务书书 home「卫」（所嫁之国）；蒯聩 state「卫/晋/卫」，首国即卫，亦明书 home「卫」免链序之疑；
   * 余三人 state 只「卫」，省 home（同晋组之例）。出稿与撞形之量见 team/r62U_jia_drafts/。 */
  { id: "P_NINGWUZI",    color: "", badge: "badge_ningwuzi",    fallback: "甯武子" },
  { id: "P_SUNLINFU",    color: "", badge: "badge_sunlinfu",    fallback: "孙林父" },
  { id: "P_DINGJIANG",   color: "", badge: "badge_dingjiang",   fallback: "定姜", home: "卫" },
  { id: "P_WEIXIANGONG", color: "", badge: "badge_weixiangong", fallback: "卫献公" },
  { id: "P_KUAIKUI",     color: "", badge: "badge_kuaikui",     fallback: "蒯聩", home: "卫" },
  { id: "P_SONGXIANG",   color: "", badge: "badge_songxiang",   fallback: "宋襄公" },
  { id: "P_XIAJI",       color: "", badge: "badge_xiaji",       fallback: "夏姬", home: "陈" },
  { id: "P_HELU",        color: "", badge: "badge_helu",        fallback: "阖庐" },
  /* 伍员 state「楚/吴」全链，首国为楚；其人物线主要发生国是吴——r27 定 home 时六条挂链中三条落吴都
   * （E243 奔吴、E226 问伐楚之谋、E227 为吴行人），且**全部三处「亲至」落点皆在吴**，
   * 楚（郢／柏举）与秦（雍）三条一律「相关」。故 home 覆盖为「吴」，同息妫（陈女而线在楚）之例；
   * 人物卡上仍以流向 chip 标「楚→吴」，出身不因分区归属而被吞掉。 */
  { id: "P_WUYUAN",      color: "", badge: "badge_wuyuan",      fallback: "伍员", home: "吴" },
  { id: "P_FUCHA",       color: "", badge: "badge_fucha",       fallback: "夫差" },
  /* 勾践为越国第一位、全库第 33 位主角（r28 裁定 1 升格）。其 state 只「越」一国，
   * 不需 home 覆盖；越亦自本轮起成为第 11 个国色家族（--state-yue）。 */
  { id: "P_GOUJIAN",     color: "", badge: "badge_goujian",     fallback: "勾践" },
  /* r62-S（裁二百四十三 三3；站长择定 §九十一）：许穆夫人升一级，许分区首立（第 12 个国色家族 --state-xu）。
   * state「卫/许」，分区取所嫁之国（裁二百四十 三3），故 home 许。徽记＝册（badge_xumu）：取《左传·闵公二年》
   * 「許穆夫人賦載馳」（Q056）——经传书其人之事唯此一「赋」，画作简册：四简高低错落、一道编绳、右端结绳。
   * 不取《诗·载驰》本文为图像之据（Q055 为 P 层诗辞）。 */
  { id: "P_XUMU",        color: "", badge: "badge_xumu",        fallback: "许穆夫人", home: "许" },
];
/* r62-W 留页名单（裁二百四十八 三，§一百十三；站长 2026-10-18：「降级的人物……应该保留时间线、地图、关系模式，
 * 只是首页地图模式不需要他们的图标」）。
 * ★ 其义：**曾为一级而降者，留其人物页三式**（`#/p/<id>/timeline|map|relations`），只去首页之徽——
 *   首页地图不画、首页一级列表不列（renderHome／buildHomeMap 只读 PROTAGONISTS，不读此单）；**并观不及**（并观只一级，
 *   bothProto 只认 PROTAGONISTS，地图页「＋ 添加对照人物」于留页之人藏之）。
 * ★ 其人**仍是二级**：`people.is_protagonist` 不改（＝0），不入 PROTAGONISTS（故 protoRoster 之对账、页脚人数、
 *   全景主角环、资料库「一级」之标、搜索「主角」之标俱不及之）；可显底线不验，不入豁免单。
 * ★ 此单只供三事：parseHash／legacyToNewHash 兼认其人物路由（hasPersonPage）；其页之徽与色（pageMeta）；
 *   资料库人物条、关系侧栏、全站搜索三处入口加「时间线／地图」之链（只及此单中人）。
 * ★ 门：tools/qa/vision_r62w.js——名册三分（一级＝PROTAGONISTS＝is_protagonist=1；留页＝此单，须在库、is_protagonist=0、
 *   徽记文件在；二者不交），比值不比名；反证混一一级入此单、混一不在库之 id，须红。
 * ★ 其后凡降一人，降之件**同笔**入此单（裁二百四十八 三5）；其徽记文件留档不删。
 *   介之推：r61-H 降（裁二百一十九；裁二百一十五 ④），徽「文之渐隐」badge_jiezhitui.svg 留档；
 *   齐僖公：r62-M 降（裁二百四十、裁二百四十三 三2），徽「载书入坎」badge_qixi.svg 留档。
 * 二人 state 只一国（晋、齐），home 照书其国（同 PROTAGONISTS 之 home 义：分区／国色之键）。 */
const RETAINED_PAGES = [
  { id: "P_JIEZHITUI", color: "", badge: "badge_jiezhitui", fallback: "介之推", home: "晋" },
  { id: "P_QIXI",      color: "", badge: "badge_qixi",      fallback: "齐僖公", home: "齐" },
];
/* 有人物页者之配置：一级（PROTAGONISTS）先，留页（RETAINED_PAGES）次；无则 null。
 * 一级之判（isProto）照旧只认 PROTAGONISTS——凡「一级」之义（并观、主角环、主角标、对账）不经此函数。 */
function pageMeta(id) {
  return PROTAGONISTS.find(m => m.id === id) || RETAINED_PAGES.find(m => m.id === id) || null;
}
const isRetained = (id) => !PROTAGONISTS.some(m => m.id === id) && RETAINED_PAGES.some(m => m.id === id);
/* 其人有人物页（一级或留页）且在库 */
const hasPersonPage = (id) => !!pageMeta(id) && !!(typeof PEOPLE !== "undefined" && PEOPLE && PEOPLE[id]);
/* 留页之链（r62-W 入口）：「时间线」「地图」二链，真 <a href>（可新开、可复制），址照 buildHash 之人物式。
 * 资料库人物条、关系侧栏（内嵌右卡与全屏抽屉）同用此一函数；beforeNav 只抽屉一路传入（先退全屏再跳）。 */
function pageLinksNode(pid, cls, beforeNav) {
  const box = document.createElement("p");
  box.className = "page-links " + (cls || "");
  box.dataset.pid = pid;
  const lab = document.createElement("span");
  lab.className = "page-links-lab";
  lab.textContent = "留页";
  lab.title = "其人旧为一级，降二级后留其人物页（时间线、地图、关系）";
  box.appendChild(lab);
  const nm = PEOPLE[pid] ? PEOPLE[pid].name : pid;
  [["timeline", "时间线"], ["map", "地图"]].forEach(([v, t], i) => {
    if (i) { const sep = document.createElement("span"); sep.className = "page-links-sep"; sep.setAttribute("aria-hidden", "true"); sep.textContent = "／"; box.appendChild(sep); }
    const a = document.createElement("a");
    a.href = buildHash(pid, v);
    a.dataset.pview = v;
    a.textContent = t;
    a.setAttribute("aria-label", nm + "之" + t);
    if (beforeNav) a.addEventListener("click", (ev) => {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button === 1) return;
      ev.preventDefault(); beforeNav(); setHash(pid, v);
    });
    box.appendChild(a);
  });
  return box;
}
/* 国色家族（styles.css :root 的单一源）。新增国色家族只改这一处，
 * 首页分区、关系全景阵营底晕、分享卡色带、编年国色签、人物着色五处同步扩展。
 * r27 新立第 10 色「吴」（--state-wu #164F5C，海滨苍青系），判据全矩阵见 design_notes §2.1。
 * r28 新立第 11 色「越」（--state-yue #1F3A1E，会稽山绿系），全矩阵见 §2.1.2。
 * r62-S 新立第 12 色「许」（--state-xu #923A4A，茜绛系；站长择甲，§九十一），全矩阵见 team/r62S_drafts 与 color_matrix_r28 之输出。
 * （STATE_ORDER 本已含「许」，不须改，§八十九 一。） */
const STATE_FAMILY_VAR = { "齐": "--state-qi", "鲁": "--state-lu", "郑": "--state-zheng",
                           "晋": "--state-jin", "秦": "--state-qin", "楚": "--state-chu",
                           "卫": "--state-wei", "宋": "--state-song", "陈": "--state-chen",
                           "吴": "--state-wu", "越": "--state-yue", "许": "--state-xu" };
/* 人物所属国（＝其国色的取值键，亦为关系全景的阵营键）：
 * 主角按「主要发生国」（meta.home 覆盖，否则 state 首国），非主角按 state 首国。
 * 使节点色与其在环上的阵营弧位一致（庄姜/宣姜归卫弧、息妫归楚弧、穆姬归秦弧、
 * 武姜归郑弧、夏姬归陈弧），修正旧「按纯首国排位致色位错置」（如武姜郑色却落申槽）。 */
function panoStateKey(p) {
  const m = PROTAGONISTS.find(x => x.id === p.id);
  if (m && m.home) return m.home;
  return (p.state || "").split("/")[0];
}
/* 国色制（r24a）：各主角色 = 其所属国的国色，不再有个人色。
 * 取键与 panoStateKey 同一函数，故「卡顶条/轨迹/节点的色」与「全景阵营弧位」永远同源，
 * 不会再出现旧制那种「色取 A 国、位落 B 国」的错置。缺失则退暖赭并告警。 */
function resolveProtoColors() {
  const cs = getComputedStyle(document.documentElement);
  // r62-W：留页之人亦取其国色（其人物页之 --theme、轨迹、徽记之色）；键取其 home（同 panoStateKey 之义）
  for (const m of [...PROTAGONISTS, ...RETAINED_PAGES]) {
    const p = (typeof PEOPLE !== "undefined" && PEOPLE[m.id]) || { id: m.id, state: "" };
    const key = m.home || panoStateKey(p);
    const varName = STATE_FAMILY_VAR[key];
    const v = varName ? cs.getPropertyValue(varName).trim() : "";
    if (v) m.color = v;
    else { m.color = "#B4652F"; console.warn("国色变量缺失：" + m.id + " → 国「" + key + "」"); }
  }
}
/* 主角名册对账（r26b 新立）——两份名册必须一字不差。
 * 数据侧的 `people.is_protagonist` 与本文件的 `PROTAGONISTS` 是两份各自维护的名册：
 * 前者定「谁是主角」，后者定「谁进得去」（徽记、分区、时间线/地图/并观/全景皆挂在它上面）。
 * r26 出过一次实账：数据侧 29、前端 27（晏婴、叔向缺席），而页脚人数取的是数据侧，
 * 于是当时站内对读者报「29 条人物线」，其中两条点不进去——**多许的两条，读者是找不到的**。
 * 此后由本函数守住两件事：
 *   ① 页脚人数改取「**实际可进者**」（前端名册 ∩ 数据在库），宁可少报，永不多许；
 *   ② 两侧不一致即 console.warn 报出双向差集，使缺口在开发期就现形，不必等读者发现。
 * 回归门 §17 直接调它对账（见 tools/qa/vision_r24a.js），断言从此是对账式、不是快照式——
 * 写死一个 29 只会在下一次加人时重演本轮：数字对得上，名册却对不上。 */
function protoRoster() {
  const inData = DATA.people.filter(p => p.is_protagonist).map(p => p.id);
  const uiIds = PROTAGONISTS.map(m => m.id);
  const dataSet = new Set(inData);
  const roster = {
    enterable: uiIds.filter(id => PEOPLE[id]),          // 前端有配置且数据在库者＝真能进
    dataOnly: inData.filter(id => !uiIds.includes(id)), // 数据说是主角、前端进不去
    uiOnly: uiIds.filter(id => !dataSet.has(id)),       // 前端列了、数据不认
    inData,
  };
  if (roster.dataOnly.length || roster.uiOnly.length) {
    console.warn("主角名册不一致——数据有而前端无：" + (roster.dataOnly.join("、") || "无") +
                 "；前端有而数据无：" + (roster.uiOnly.join("、") || "无"));
  }
  return roster;
}
function familyColor(stateKey) {
  const v = STATE_FAMILY_VAR[stateKey];
  if (!v) return null;
  return getComputedStyle(document.documentElement).getPropertyValue(v).trim() || null;
}
/* 各国一句话气质注（界面文案，非史料叙述；无注之国只显国名）。
 * r12 起首页地图上无主角之国也点得出此注（＋「整理中」提示），故补齐底图诸国 */
const STATE_EPITHET = {
  "齐": "山海鱼盐之国",
  "鲁": "周公之胤，秉礼之邦",
  "郑": "四战之地，新造之邦",
  "晋": "表里山河之国",
  "周": "天下共主，礼乐所自出",
  "卫": "河淇之间，殷墟故地",
  "宋": "殷商之后，公爵之国",
  "陈": "帝舜之后，妫姓之国",
  "蔡": "汝淮之间，姬姓之国",
  "纪": "海隅姜姓之国",
  "许": "姜姓四岳之后",
  "秦": "据崤函之固，西霸戎狄",
  "楚": "江汉之滨，南土大国",
  "吴": "江海之滨，骤兴之国",
  "越": "会稽山海之间，后起而终吴",
};
/* 首页地图（r12，docs/design/home_map_notes.md）：徽记簇簇心（底图坐标系）。
 * 属美术布局锚点，非史料落点——史料地点一律走 conventions 投影公式。
 * r13 西扩：随东部一并按仿射 x'=0.7058824x+352.9412、y'=0.7222222y 换算至新投影，与色块同步。 */
/* 秦/楚为 r13 西扩新增分区：徽记坐标按新投影 x=(lng-105)/17*1200、y=700-(lat-29.5)/9*700，
 * 落于各自色块（秦≈雍/关中、楚≈郢），与 layer-states-west 色块相称，不与既有徽记簇重叠。 */
/* r21 宋/陈两分区：底图既有色块（layer-states 内，同仿射）换算后——
 * 宋 中心(755.3,317.8) 半径(62.1,41.9)、陈 中心(698.8,380.6) 半径(40.9,30.3)；
 * 两块在 x 693–740 / y 350–360 一带相邻，故徽记分置对角（宋落国名右下、陈落国名右侧），
 * 各自在本块椭圆内（宋 0.34、陈 0.78 归一化半径），两簇心间距 53px＞两徽记直径 27px。 */
/* r27 吴分区：底图新增 layer-states-southeast 的吴色块（中心 1082,540 半径 80,52，按新投影落笔，
 * 覆太湖—江南一带），簇心落其块内偏下、避开「吴」国名（1044,528）与东南海岸线。
 * r27 齐簇改折两行（见下 BADGE_ROW），簇心随之下移 8（168→176），令上行不压放大后的「齐」国名。 */
/* r28 越分区（第 11 分区）：底图新增 layer-states-southeast 的越色块（中心 1094,660 半径 52,30，
 * 覆宁绍平原），簇心落其块内偏右下、避开「越」国名（1050,652）；与吴簇心（1086,556）相距 113px，
 * 远过两簇各自的直径，一南一北分属两块，不相犯。 */
/* r61-M（裁二百二十三 二，站长择定）：晋簇升八枚折两行，簇心 [474,237]→[474,243]（下移 6），免上行压「晋」字下半；只动晋一簇。 */
/* r62-S（站长择定 §九十一，从裁二百四十四 五3）：许分区首立，簇一枚。底图许块（layer-states 内 400,492,40×30，仿射后
 * 中心 635.3,355.3 半径 28.2×21.7）之中右为放大后之「许」字所占、右有「颍水」注，故簇落字之左下 [610,361]：块内归一半径 0.93；
 * 实测 1440 距「许」字 4.4px、「郑」字 8.0px、郑簇 20.4px，375 依次 1.8／3.4／8.2px（team/r62S_drafts/README.md 三）。只立许一簇。 */
/* r62-M（裁二百四十三）：齐簇 7→6。照通则（裁定 7：逾 6 枚方折行）六枚复为单行；单行宽 182 而簇心照旧 [930,176] 则左端压「泰山」之注，
 * 故簇心移 [958,190]（右 28、下 14）：桌面、手机实测不压「泰山」「汶水」「纪」诸注、不压鲁簇。只动齐一簇。 */
/* r62-U-甲（裁二百四十七 二，站长示可 §一百〇七）：卫簇 2→7 枚，照现行 clusterSlots 折 3＋4（上窄下宽），簇心 [692,214]→[631,234]（左 61、下 20）。
 * 旧点本已压放大后之「卫」字（26 号字盒 [684.7,200.2]–[711.1,226.6]，正当簇心），r12 以来之遗，此笔并治。卫块小而字大，
 * 七枚不压字则五枚出块；落字西、上行在块内。实测 1440 距卫字 6.1、周字 15.3、河水 20.9，375 依次 2.6／5.7／7.4，
 * 邻簇郑 9.2、晋 10.9（375，屏 px）（team/r62U_jia_drafts/README.md 二）。只改坐标，不动 clusterSlots；只动卫一簇。 */
/* r62-V（裁二百四十八 四「首页簇之上下则」；裁二百四十九 二、三1；站长示可 §一百十七 二1、二3）：
 * ★ **北国居上、中原南国居下**——簇之锚义自此分二（HOME_BADGE_ANCHOR，见 clusterSlots）：
 *   - 居上（"up"：秦、晋、卫、齐）：坐标＝簇**最下行**之心，簇整在国名之上，加人则向上生长（远离国名）；
 *   - 居下（"down"：鲁、郑、宋、陈、许、楚、吴、越）：坐标＝簇**最上行**之心，簇整在国名之下（郑例外，见下），加人则向下生长；
 *   - ≤6 枚单行时三法同位（坐标即行心），故许、楚、吴、越之今坐标一字不动而义随锚。
 * 诸坐标（底图单位）与其所治：
 *   秦 [152,300]→[121,262] 居上：旧位压「秦」字；居下者满 10 压秦岭山形，居上满 10 不压。
 *   晋 [474,243]→[386,168] 居上（贴国名之左上）：簇与晋块相属；正上之点隔汾水注而远（离名 56），不取。
 *   卫 [631,234]→[697,151] 居上：唯一满 10 不压之上位（近点 [653,179] 满 10 压河水）。
 *   齐 [958,190]→[935,99] 居上：唯一之案；旧位满 10 压泰山。
 *   鲁 [847,256]→[857,264] 居下（站长言「照今位」；照今位今法 8 枚压「鲁」字二处，右 10、下 8 即不压——今位之微移，非改其所）。
 *   郑 [635,306]→[635,278]：**居名之上**（坐标义仍是居下之「最上行心」，今 5 枚单行；郑名之下是许与颍水，无地）——
 *     旧位压「嵩山」注与山形、「郑」字，上移 28 即净。
 *   宋 [770,340]→[761,350]、陈 [732,384]→[705,412]：俱移于其名之下（旧位一枚贴压其名）。
 *   许 [610,361]、楚 [510,610]、吴 [1086,556]、越 [1104,668]：不动。
 * 今数与满 10 之实量见 team/r62VU_yi_drafts/cluster_table.md（出稿）与 team/r62VU_yi_shots/（落笔实看）。
 * ★ 登记（裁二百四十九 三2、3）：中原四国（郑宋陈许）满 10 必互压——块小而相挤，是地图之实；越满 10 第二行出图。
 *   他日中原某国或越之一级逾 5，另议（或缩簇、或改其法），不在本表。 */
const HOME_BADGE_POS = {
  "齐": [935, 99], "鲁": [857, 264], "郑": [635, 278], "晋": [386, 168],
  "秦": [121, 262], "楚": [510, 610], "卫": [697, 151],
  "宋": [761, 350], "陈": [705, 412], "吴": [1086, 556], "越": [1104, 668],
  "许": [610, 361],
};
/* 簇之锚（r62-V，义见上）：不列者照 r27 之上下对称（今无不列者；留此缺省以免新国未列即无位）。 */
const HOME_BADGE_ANCHOR = {
  "秦": "up", "晋": "up", "卫": "up", "齐": "up",
  "鲁": "down", "郑": "down", "宋": "down", "陈": "down", "许": "down",
  "楚": "down", "吴": "down", "越": "down",
};
const HOME_PENDING = "人物线整理中";
/* 轨迹降级（r19b 通用机制）：亲至可落图地点不足两处者，无从连成轨迹，
 * 播放按钮以此静态说明替代（单点定位与事件仍正常显示）。并观配对同句降级。 */
const PLAY_DEGRADE_NOTE = "亲至可考不足两地，暂无轨迹可播——已知地点如图。";
/* 播放按钮文案（r24a 裁定 1b）：单人与并观两模式统一，同一个动作不该有两个名字。 */
const PLAY_LABEL = { idle: "▶ 轨迹按时间播放", pause: "⏸ 暂停", resume: "▶ 继续播放" };
/* 人物卡流向 chip 的语义说明（r21）：chip 列的是人物线所历之国，与「亲至轨迹」是两件事。
 * 措辞守 presence 分寸：「相关」＝史文无其在场明文，不得写成或暗示「其实不在场」。 */
const FLOW_CHIP_NOTE = "人物线所历之国（据 people.state 出身→归宿诸段），非亲至轨迹；" +
                       "何处为亲至、何处史文无在场明文，见其地图与时间线。";
/* 地图状态行补注（r21）：某人若另有「相关」落点，在轨迹句后交代一句，
 * 使「史文所系之地」与「亲至可考之地」在同一行里可分。 */
const RELATED_PLACE_NOTE = (n) => "另有 " + n + " 处相关地点（史文无其在场明文），空心示之、不入轨迹。";
/* 「不在」之地之补注（r61-U）：其人于此地所系之事俱为「不在」（史文正面明书其不在），无一亲至、亦无「相关」。 */
const ABSENT_PLACE_NOTE = (n) => "另有 " + n + " 处史文正面明书其不在之地，空心示之、不入轨迹。";

/* ---------- presence 三值：全站一谓词、一提示表（r61-U；裁二百二十八 二） ----------
 * conventions §6：presence ∈ {亲至, 相关, 不在}，**空视同亲至**。
 * ★ 在场之谓词只此一处：在场＝presence ∈ {亲至, 空}。轨迹、到访（实心锚）、并观交会、签之虚实，一律问它，
 *   **不得再以「非相关」代「在场」**——旧码八处以 `=== "相关"` 二分，致「不在」落入亲至（孔子 E285、赵盾 E322 等），
 *   正与 v1.27 c「前端展示暂同相关」相反。
 * ★ 签之字取数据之值（亲至／相关／不在），不改写；「不在」之样式同「相关」（虚：rel-low／is-related），
 *   照 v1.27 c；其提示之句出此一表（原在 r61-N 抽屉，移为全站共用，不另写）。
 * ★ 措辞分寸（§6／§7）：「相关」＝史文无其在场明文，**不得写成或暗示「不在场」**；「不在」＝史文正面明书其不在。
 * 声明为顶层 function（非 const），门 tools/qa/vision_r61u.js 之按类反证于页内换此谓词以证判据能红。 */
function presenceOf(v) { return v || "亲至"; }
function isPresent(v) { return presenceOf(v) === "亲至"; }
const PRESENCE_TIP = {
  "亲至": "亲至：史文明书其在事发地",
  "相关": "相关：史文无其在场明文",
  "不在": "不在：史文正面明书其不在事发地",
};
/* 地图图例之「相关」「不在」二行（r61-V；裁二百二十九 二③）：二者同为空心之锚，故各附其释语以别之。
 * ★ 恒列二行，不视当图有无「不在」之地而增删——图例不当随数据而对错（今库无纯「不在」之地，他日或有）。
 * ★ 其语只取 PRESENCE_TIP 冒号后之句，不另写：「相关」＝史文无其在场明文（不得读作不在），「不在」＝史文正面明书其不在。
 * 「亲至」一行照旧只书其名（实心锚自明，r21 以来之形不动）。 */
function fillMapLegend() {
  for (const k of ["相关", "不在"]) {
    const s = document.querySelector('#map-legend [data-presence="' + k + '"]');
    if (!s) continue;
    const tip = PRESENCE_TIP[k];
    const gloss = tip.slice(tip.indexOf("：") + 1);
    let g = s.querySelector(".lg-gloss");
    if (!g) { g = document.createElement("span"); g.className = "lg-gloss"; s.appendChild(g); }
    g.textContent = "（" + gloss + "）";
    s.title = tip;
  }
}
/* 设置单人/并观播放控件的降级态：degraded=true 时隐藏播放按钮、改显静态说明，
 * 并令按钮 disabled（全屏浮层控件据此不建，见 mountOverlayControls）。 */
function setPlayDegrade(mode, degraded) {
  const btnSel = mode === "single" ? "#btn-play" : "#cmp-play";
  const noteSel = mode === "single" ? "#play-degrade" : "#cmp-play-degrade";
  const btn = $(btnSel), note = $(noteSel);
  if (btn) { btn.hidden = degraded; btn.disabled = degraded; }
  if (note) { note.hidden = !degraded; if (degraded) note.textContent = PLAY_DEGRADE_NOTE; }
}
/* r27：原句把有主角之国逐一列名（「齐、鲁、郑、晋、秦、楚」），自 r19b 卫、r21 宋陈、r27 吴
 * 陆续上线后它一直在悄悄变旧。改为不点名——文案不再随数据长，也就不会再过时。 */
const HOME_PENDING_HINT = "先看看图上落有徽记的那几处——那里已有人物线可入。";
const CAT_ICON = {
  "即位": "jiwei", "战争": "zhanzheng", "会盟": "huimeng", "相会": "xianghui",
  "婚嫁": "hunjia", "生育": "shengyu", "出奔": "chuben", "弑杀": "shisha",
  "薨卒": "hongzu", "丧葬": "sangzang", "外交": "waijiao", "内乱": "neiluan",
  "灾异": "zaiyi", "礼俗": "lisu", "政制": "zhengzhi", "论对": "lundui", "其他": "qita",
};
const REL_LABEL = { high: "可靠性 高", medium: "可靠性 中", low: "可靠性 低" };
/* 分享卡文案（copy_r8 终审 N2–N5，r11 起用于分享卡生成器与复制链接） */
const SHARE_COPY = {
  invite: "观人物行迹，知天下春秋——处处有据。", // N2 分享图邀请语
  makeCard: "生成分享卡",                        // N3 按钮
  copyLink: "复制链接",                          // N4 按钮
  copied: "链接已复制，去分享给同好",            // N5 toast
};
/* 分享用主站绝对 URL（约定的相对路径例外仅限分享面：协议头与分享功能） */
const SITE_URL = "https://chunqiu.timechorus.com/";
const SITE_DOMAIN = "chunqiu.timechorus.com";
/* 搜索无结果提示：copy_r8 无对应项（交付说明报备），自拟一句合基调 */
const SEARCH_EMPTY = "库中未见此语——换一个词，或减一二字试试。";
const SRC_PREFIX = { Z: "左传", S: "史记", G: "国语", P: "诗经", A: "考古", B: "现代研究",
                     Y: "公羊传", L: "穀梁传", T: "诸子/说部" };
const MAP_W = 1200, MAP_H = 700;

/* ---------- 投影（docs/conventions.md 第4节；v1.8 起东经105–122/北纬29.5–38.5，第13轮第①批西扩） ---------- */
function project(lng, lat) {
  return [(lng - 105.0) / 17.0 * MAP_W, MAP_H - (lat - 29.5) / 9.0 * MAP_H];
}
console.assert(Math.round(project(118.31, 36.83)[0]) === 940 &&
               Math.round(project(118.31, 36.83)[1]) === 130, "投影校验失败：临淄");
console.assert(Math.round(project(112.2, 30.35)[0]) === 508 &&
               Math.round(project(112.2, 30.35)[1]) === 634, "投影校验失败：郢");

/* ---------- 数据与资源 ---------- */
const DATA = {};
const SVG_CACHE = {};
let baseMapText = "";

async function fetchJSON(name) {
  const r = await fetch("data/" + name + ".json");
  if (!r.ok) throw new Error(name + " 加载失败 (" + r.status + ")");
  return r.json();
}
async function fetchSVG(name) {
  if (SVG_CACHE[name]) return SVG_CACHE[name];
  const r = await fetch("assets/icons/" + name + ".svg");
  SVG_CACHE[name] = r.ok ? await r.text() : "";
  return SVG_CACHE[name];
}

/* ---------- 状态（URL hash 即状态） ----------
 * 新结构（r10 导航分层）：
 *   #/                        选人（首页）
 *   #/p/<PID>/timeline|map|relations   人物视图（relations=以其为中心的 ego 图）
 *   #/relations               全景关系图谱（默认主角环，勾「显示全部」回全库）
 *   #/relations?ego=<PID>     关系图以 PID 为中心（任一库中人，一级二级同式；r61-V）
 *   #/chronicle               编年（全库事件大事年表，r25）
 *   #/tenures                 晋中军将历任（office_tenures 之读者页，r60-A）
 *   #/library[/<tab>][?q=…]   资料库
 *   #/about                   关于
 * 旧格式（#person=X&view=…）由 legacyToNewHash 就地改写重定向，外部旧链接不失效。
 * r25 注：任务书写作 `#view=chronicle`，那是 r10 之前的旧 hash 形态；本站自 r10 起
 * 一律 `#/<view>`（见 legacyToNewHash）。故规范形态定为 `#/chronicle`，
 * 同时把 chronicle 并入旧格式白名单——`#view=chronicle` 照旧可用，会被就地改写为 `#/chronicle`，
 * 两种写法都通，站内链接与分享一律用规范形态。 */
const PERSON_VIEWS = ["timeline", "map", "relations"];
/* 无人物语境之全局视图（其 hash 一律 `#/<view>`，别无段与参）。
 * ★ r54-7 立此常量之由：此前「relations／about／chronicle」三名在 `legacyToNewHash`／`parseHash`／
 *   `buildHash` 三处各写一遍，添一个视图即须三处同改——漏一处之果是**旧链不通或新链读不回**，
 *   且三处皆不报错，静默失效。今三处同取此一本，新增视图只入一次。 */
const GLOBAL_VIEWS = ["relations", "about", "chronicle", "tenures"];
/* r61-N：增「people」一签（裁二百二十二 ①-2：站长所命「资料库显示二级」即此）。
 * 置于末位：默认签仍是 background（buildHash 省其段），旧链 `#/library`、`#/library/sources` 一字不变。 */
const LIB_TABS = ["background", "archaeology", "sources", "people"];

function legacyToNewHash(h) {
  const o = {};
  for (const kv of h.split("&")) {
    const [k, v] = kv.split("=");
    if (k && v !== undefined) o[k] = v;
  }
  const person = pageMeta(o.person) ? o.person : null;   // r62-W：留页之人兼认
  let view = ["home", "timeline", "map", "library", "relations", "about", "chronicle", "tenures"].includes(o.view) ? o.view : null;
  if (person && (!view || view === "home")) view = "timeline"; // 旧 #person=X 落其时间线
  if (person && PERSON_VIEWS.includes(view)) return buildHash(person, view);
  // 库/关于/全景等全局视图：旧链接中的 person 语境不再入 hash
  if (view === "library") {
    let q = "";
    if (o.q) { try { q = decodeURIComponent(o.q); } catch { q = o.q; } }
    return buildHash(null, "library", LIB_TABS.includes(o.tab) ? o.tab : "background", q);
  }
  if (GLOBAL_VIEWS.includes(view)) return buildHash(null, view);
  return "#/";
}

function parseHash() {
  let raw = location.hash.replace(/^#/, "");
  // 并观（compare）：hash 形如 #compare=P_A,P_B（r16）。须在旧格式重定向之前拦截，
  // 否则会被 legacyToNewHash 当作 #person=… 旧链接误改写。
  if (raw.startsWith("compare=")) {
    let body = raw.slice("compare=".length);
    try { body = decodeURIComponent(body); } catch { /* 原样 */ }
    const ids = body.split(",").map(s => s.trim());
    const a = ids[0], b = ids[1];
    const st = { view: "home", person: null, tab: "background", q: "", home: "map", pair: null };
    if (a && b && a !== b &&
        PROTAGONISTS.some(p => p.id === a) && PROTAGONISTS.some(p => p.id === b)) {
      st.view = "compare";
      st.pair = [a, b];
    }
    return st;
  }
  if (raw && !raw.startsWith("/") && raw.includes("=")) {
    const next = legacyToNewHash(raw);
    history.replaceState(null, "", next); // 就地改写，不增历史条目
    raw = next.replace(/^#/, "");
  }
  const st = { view: "home", person: null, tab: "background", q: "", home: "map" };
  const [pathPart, queryPart] = raw.split("?");
  const segs = pathPart.split("/").filter(Boolean);
  const params = {};
  for (const kv of (queryPart || "").split("&")) {
    const [k, v] = kv.split("=");
    if (k && v !== undefined) params[k] = v;
  }
  if (!segs.length) {
    // 首页模式记忆走 hash 参数（不用 Web Storage）：#/ = 地图，#/?home=list = 列表
    if (params.home === "list") st.home = "list";
    return st;
  }
  if (segs[0] === "p") {
    // r62-W：一级与留页名单中人俱有人物页（pageMeta）；余者照旧落首页
    if (pageMeta(segs[1])) {
      st.person = segs[1];
      st.view = PERSON_VIEWS.includes(segs[2]) ? segs[2] : "timeline";
    }
    return st;
  }
  if (GLOBAL_VIEWS.includes(segs[0])) {
    st.view = segs[0];
    // r61-V：关系页之中心人记于 `?ego=`（裁二百二十八 三）。只认库中之人；不识者不设 ego（落全景，
    // renderRelations 就地改写其址为 `#/relations`，不留一个说是某人而所示是全景之址）。
    if (segs[0] === "relations" && params.ego) {
      let id = params.ego;
      try { id = decodeURIComponent(id); } catch { /* 原样 */ }
      if (PEOPLE && PEOPLE[id]) st.ego = id;
    }
    return st;
  }
  if (segs[0] === "library") {
    st.view = "library";
    if (LIB_TABS.includes(segs[1])) st.tab = segs[1];
    if (params.q) { try { st.q = decodeURIComponent(params.q); } catch { st.q = params.q; } }
  }
  return st;
}
/* 首页模式（map|list）：内存值随 hash 同步，回首页时沿用（选择记忆即 hash 本身） */
let homeMode = "map";
/* r61-V：第五参 ego 只为关系页用——无人物段时 `#/relations?ego=<PID>`；有人物段者（`#/p/<一级>/relations`）一字不变。 */
function buildHash(person, view, tab, q, ego) {
  if (person && PERSON_VIEWS.includes(view)) return "#/p/" + person + "/" + view;
  if (view === "relations" && ego) return "#/relations?ego=" + encodeURIComponent(ego);
  if (GLOBAL_VIEWS.includes(view)) return "#/" + view;
  if (view === "library") {
    let h = "#/library";
    if (tab && tab !== "background") h += "/" + tab;
    if (q) h += "?q=" + encodeURIComponent(q);
    return h;
  }
  return homeMode === "list" ? "#/?home=list" : "#/";
}
function setHash(person, view, tab, q, ego) {
  const next = buildHash(person, view, tab, q, ego);
  if (next === location.hash || (next === "#/" && !location.hash)) render();
  else location.hash = next;
}

/* ---------- 数据检索 ---------- */
const byId = (rows) => Object.fromEntries(rows.map(r => [r.id, r]));
let PEOPLE, PLACES, SOURCES, EVENTS;

// 统一排序：(year_bce, sort_key, id)
function evtCompare(a, b) {
  return (a.year_bce - b.year_bce) ||
         ((a.sort_key ?? 9999) - (b.sort_key ?? 9999)) ||
         a.id.localeCompare(b.id);
}
function personEvents(pid) {
  const roles = {};
  for (const l of DATA.event_people) {
    if (l.person_id === pid) roles[l.event_id] = l;
  }
  return DATA.events
    .filter(e => roles[e.id])
    .map(e => ({
      ...e,
      role: roles[e.id].role_in_event,
      directness: roles[e.id].directness,
      presence: roles[e.id].presence || "亲至",
    }))
    .sort(evtCompare);
}
const yearLabel = (y) => (y == null ? "—" : "前" + (-y));

/* ---------- 姓名行拼装（docs/display_rules_naming.md）----------
 * 姓/氏/名/字任一可空（空＝无考，直接省略该段）；「X姓Y氏」黏排，再以「，」连「名…」「字…」。 */
function nameLineText(p, full) {
  if (!p) return "";
  const X = p.xing || "", S = p.shi || "", M = p.ming || "", Z = p.zi || "";
  const seg = X && S ? X + "姓" + S + "氏" : (X ? X + "姓" : (S ? S + "氏" : ""));
  const parts = [];
  if (seg) parts.push(seg);
  if (M) parts.push("名" + M);
  if (Z) parts.push("字" + Z);
  if (!parts.length) return full ? "姓名无考" : "";
  let line = parts.join("，");
  // 「（名无考）」括注仅用于名、字皆缺者（如文姜），且只在完整形式（详情/时间线头部）显示
  if (full && seg && !M && !Z) line += "（名无考）";
  return line;
}
/* 「姓氏有别」一句科普（文案取自 docs/display_rules_naming.md 的核心区分） */
const XSNOTE = "先秦「姓」与「氏」有别：姓别婚姻，故女子系姓（文姜之「姜」即姓）；氏别贵贱，故男子称氏不称姓。空缺处即史无可考，从省不显。";
let xsSeq = 0;
function xsInfoNode() {
  const wrap = document.createElement("span");
  wrap.className = "xs-wrap";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "xs-info";
  btn.textContent = "姓氏有别？";
  btn.title = XSNOTE;
  btn.setAttribute("aria-expanded", "false");
  const note = document.createElement("span");
  note.className = "xs-note";
  note.id = "xs-note-" + (++xsSeq);
  note.hidden = true;
  note.textContent = XSNOTE;
  btn.setAttribute("aria-controls", note.id);
  btn.addEventListener("click", () => {
    note.hidden = !note.hidden;
    btn.setAttribute("aria-expanded", String(!note.hidden));
  });
  wrap.appendChild(btn);
  wrap.appendChild(note);
  return wrap;
}
function nameLineNode(p, cls) {
  const t = nameLineText(p, true);
  if (!t) return null;
  const el = document.createElement("p");
  el.className = "person-nameline" + (cls ? " " + cls : "");
  el.appendChild(document.createTextNode(t));
  el.appendChild(xsInfoNode());
  return el;
}

/* ---------- 渲染骨架 ---------- */
const $ = (sel) => document.querySelector(sel);
let state = { view: "home", person: null, tab: "background", q: "" };
/* 人物语境：进过人物视图后记住，逛资料库/关于时子导航仍在，可一键回其时间线；
 * 「✕ 换人」清除。全局视图的 hash 不含人物（分享库/关于链接不携带人物语境）。 */
let personCtx = null;
/* 搜索直达的落点动作：点结果后设置，目标视图渲染完毕即消费（视图不符则作废） */
let pendingSpot = null; // { view, type: "event"|"quote"|"place"|"ego", ... }

/* 滚动复位（r14，Xiangtao 反馈 2）：Chrome 的自动 scroll restoration 会在 hash 导航后异步
 * 把旧滚动位置补回来（即「切视图仍停在原滚动处」的 bug）。故改 history.scrollRestoration='manual'
 * 自管：前向导航回顶、后退/前进按 scrollMem 恢复（等效浏览器自然恢复，用户可见结果一致）。 */
let navByPop = false;          // 由 popstate 置位（先于 hashchange）
const scrollMem = new Map();   // hash → 离开该视图时的滚动位置
let prevHash = null;

function render() {
  // 记下离开当前视图时的滚动位置（供其被 back/forward 回访时恢复）
  if (prevHash !== null) scrollMem.set(prevHash, window.scrollY);
  state = parseHash();
  if (state.view === "home") homeMode = state.home;
  if (state.person) personCtx = state.person;
  if (pendingSpot && pendingSpot.view !== state.view) pendingSpot = null;
  const spotForThisView = !!pendingSpot; // 搜索直达本视图：自有定位，回顶让路
  closeOverlay();
  closeDrawer();
  hideCardPop();
  const ctxMeta = pageMeta(personCtx);   // r62-W：留页之人用其留档之徽与国色
  document.documentElement.style.setProperty("--theme", ctxMeta ? ctxMeta.color : "#B4652F");

  renderPersonNav(ctxMeta);
  // 主导航高亮：人物视图（时间线/地图）由子导航高亮，主导航不标当前；
  // 关系视图无论 ego/全景皆归「关系」。
  const navCur = state.person && state.view !== "relations" ? null : state.view;
  document.querySelectorAll(".main-nav button").forEach(btn => {
    btn.setAttribute("aria-current", String(btn.dataset.view === navCur));
  });
  for (const v of ["home", "timeline", "map", "library", "relations", "about", "compare", "chronicle", "tenures"]) {
    $("#view-" + v).hidden = (state.view !== v);
  }
  $("#timeline-relations-entry").hidden = !state.person;
  if (state.view !== "compare") {
    document.body.classList.remove("cmp-sheet-open");
    const st = $("#cmp-sheet-toggle"); if (st) st.hidden = true;
  }
  playerStop(); // 统一引擎：无论单轨/双轨，导航切换一律停播并清理（承接旧 stopPlayback+cmpStop）
  if (state.view === "home") renderHome();
  if (state.view === "timeline") renderTimeline();
  if (state.view === "map") renderMap();
  if (state.view === "library") renderLibrary();
  if (state.view === "relations") renderRelations();
  if (state.view === "compare") renderCompare();
  if (state.view === "chronicle") renderChronicle();
  if (state.view === "tenures") renderTenures();

  // 滚动复位（r14，Xiangtao 反馈 2）：凡前向导航（点卡/切人/切视图/关于页内链/搜索直达）一律回顶，
  // 时间线从最早一张卡开始；唯浏览器前进/后退（popstate 先于 hashchange 置位 navByPop）不干预，
  // 交 history 自然恢复。搜索直达的事件定位在 consume* 里经 rAF 于此之后执行，不受影响。
  // 后退/前进：恢复该历史项滚动位（等效浏览器自然恢复）；前向导航：回顶（时间线从最早卡起）；
  // 搜索直达本视图不动，交 consume* 的 scrollIntoView 定位。rAF 兜一帧，防被当帧布局变化覆盖。
  if (navByPop) {
    navByPop = false;
    const y = scrollMem.get(location.hash) || 0;
    scrollToY(y);
    requestAnimationFrame(() => scrollToY(y));
  } else if (!spotForThisView) {
    scrollToY(0);
    requestAnimationFrame(() => scrollToY(0));
  }
  prevHash = location.hash;
}
/* 即时滚动到 y：临时关平滑，强制回流保证新视图布局已生效 */
function scrollToY(y) {
  const html = document.documentElement;
  const prev = html.style.scrollBehavior;
  html.style.scrollBehavior = "auto";
  void html.offsetHeight;
  window.scrollTo(0, y);
  html.style.scrollBehavior = prev;
}

/* 人物子导航（次级条）：〔人物名〕· 时间线 | 地图 | 关系 | ✕ 换人 */
function renderPersonNav(ctxMeta) {
  const nav = $("#person-nav");
  const person = personCtx ? PEOPLE[personCtx] : null;
  nav.hidden = !person;
  if (!person) return;
  $("#pn-name").textContent = person.name;
  const badge = $("#pn-badge");
  if (badge.dataset.for !== personCtx && ctxMeta) {
    badge.dataset.for = personCtx;
    fetchSVG(ctxMeta.badge).then(t => { badge.innerHTML = t; });
  }
  nav.querySelectorAll("button[data-pview]").forEach(btn => {
    btn.setAttribute("aria-current", String(!!state.person && btn.dataset.pview === state.view));
  });
}

/* ---------- 屏1 选人：地图导航（r12 默认）＋分组列表（列表模式/窄屏下方） ---------- */
let homeGroupEls = new Map(); // 分区 state → section 元素（首页地图点国滚动定位用）
let homeGroups = new Map();   // 分区 state → metas

function renderHome() {
  const view = $("#view-home");
  const mapMode = state.home !== "list";
  view.classList.toggle("home-map-mode", mapMode);
  const toggle = $("#home-mode-toggle");
  toggle.textContent = mapMode ? "☷ 列表模式" : "◎ 地图模式";
  toggle.setAttribute("aria-pressed", String(!mapMode));

  const tabsBox = $("#state-tabs");
  const groupsBox = $("#person-groups");
  tabsBox.textContent = "";
  groupsBox.textContent = "";

  // 分组：按 people.state 首国（跨国者归首国，卡上另标流向；meta.home 可覆盖，如武姜归郑）；
  // 组序随 PROTAGONISTS 配置
  const groups = [];
  const byState = new Map();
  homeGroups = new Map();
  homeGroupEls = new Map();
  for (const meta of PROTAGONISTS) {
    const person = PEOPLE[meta.id];
    const st = meta.home || ((person && person.state) || "").split("/")[0] || "其他";
    if (!byState.has(st)) {
      const g = { state: st, metas: [] };
      byState.set(st, g);
      groups.push(g);
    }
    byState.get(st).metas.push(meta);
  }
  for (const g of groups) homeGroups.set(g.state, g.metas);

  const setActive = (label) => {
    tabsBox.querySelectorAll("button").forEach(b =>
      b.setAttribute("aria-current", String(b.dataset.state === label)));
  };
  const mkTab = (label, onGo) => {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.state = label;
    b.textContent = label;
    b.setAttribute("aria-current", "false");
    b.addEventListener("click", () => { setActive(label); onGo(); });
    tabsBox.appendChild(b);
    return b;
  };
  mkTab("全部", () => $("#home-title").scrollIntoView({ block: "start" }))
    .setAttribute("aria-current", "true");

  groups.forEach((g, i) => {
    const sec = document.createElement("section");
    sec.className = "state-group";
    sec.id = "state-group-" + i;
    sec.setAttribute("aria-label", g.state + " 国人物");
    const head = document.createElement("h3");
    head.className = "state-head";
    const nm = document.createElement("span");
    nm.className = "state-name";
    nm.textContent = g.state;
    head.appendChild(nm);
    if (STATE_EPITHET[g.state]) {
      const note = document.createElement("span");
      note.className = "state-note";
      note.textContent = STATE_EPITHET[g.state];
      head.appendChild(note);
    }
    sec.appendChild(head);
    const ul = document.createElement("ul");
    ul.className = "person-grid";
    for (const meta of g.metas) ul.appendChild(personCardLi(meta));
    sec.appendChild(ul);
    groupsBox.appendChild(sec);
    homeGroupEls.set(g.state, sec);
    mkTab(g.state, () => sec.scrollIntoView({ block: "start" }));
  });

  if (mapMode) buildHomeMap();
}

/* ----- 首页地图导航（r12，docs/design/home_map_notes.md）：
 * 底图海报化（色块饱和提档、国名放大），每国一个键盘可达热区；
 * 有主角之国落主题色徽记簇，无主角之国点出一句气质注＋「整理中」。 ----- */
/* 取椭圆在最终 viewBox 坐标系下的中心与半径：读其父组的合并变换（东部 layer-states 有仿射矩阵、
 * 西部 layer-states-west 无变换即单位阵），故东西两套色块统一换算，热区与色块严丝合缝。 */
function ellipseFinalGeom(el) {
  const cx = parseFloat(el.getAttribute("cx")), cy = parseFloat(el.getAttribute("cy"));
  const rx = parseFloat(el.getAttribute("rx")), ry = parseFloat(el.getAttribute("ry"));
  const list = el.parentNode.transform.baseVal;
  const m = list.numberOfItems ? list.consolidate().matrix : null;
  if (!m) return { cx, cy, rx, ry };
  return {
    cx: m.a * cx + m.c * cy + m.e,
    cy: m.b * cx + m.d * cy + m.f,
    rx: rx * Math.hypot(m.a, m.b),
    ry: ry * Math.hypot(m.c, m.d),
  };
}
/* 徽记簇排布（r27 立「超 6 枚折两行」，design_notes §5.8 v2.3 所记「候后议」项，裁定 7）。
 *
 * 何以要折：簇是「单行、间距 gap、居簇心」，行宽 ＝ gap×(n−1)+2R，随主角数线性增长——
 * 齐组 7 枚时行宽 186px 已越出齐色块在该行的可用宽度（约 167px），最左一枚落到块外海面上；
 * 8 枚时将达 217px。折两行把增长从「线性」压成「每两人加一格」，是换掉增长源、不是挪一挪位置。
 *
 * 两条取舍写明，免得后人当成随手之作：
 *  ① **阈值取 6**（≤6 仍单行）：r27 定阈时除齐外最多者为郑组 5 枚（行宽 151），折之无益反而多占一行高；
 *     6 枚行宽 182 尚在多数色块的可用宽度边缘，故门槛定在「超 6」，即第 7 枚起折。
 *  ② **上行取 floor(n/2)、下行取 ceil(n/2)**——即较宽的一行在下。国名标注一律在簇之上
 *     （首页地图国名放大至 26px），把窄行放在上方可少压字；两行各自居中于簇心 x。
 * 行距 rowGap 须 ≥ 2R（27）方不相压，取 29 留 2px。
 *
 * r62-V 加第六参 anchor（裁二百四十八 四「首页簇之上下则」；折行之数不改：仍逾 fold 枚折二行）：
 *  - "up"（居上之国）：pos ＝ **最下行**之心，第二行在其上 rowGap；行序「上宽下窄」（ceil 在上、floor 在下）——
 *    簇在国名之上，窄行贴名少压字，同 ② 之理而方向反之；
 *  - "down"（居下之国）：pos ＝ **最上行**之心，第二行在其下 rowGap；行序「上窄下宽」（同 ②，窄行贴名）；
 *  - 不传：r27 之法一字不变（pos ＝ 二行之中，上窄下宽）。
 *  单行（≤ fold）时三法同位：cy ＝ pos[1]。 */
function clusterSlots(metas, pos, gap, rowGap, fold, anchor) {
  const n = metas.length;
  const fl = Math.floor(n / 2), ce = Math.ceil(n / 2);
  const rows = n <= fold ? [metas]
             : anchor === "up" ? [metas.slice(0, ce), metas.slice(ce)]
             : [metas.slice(0, fl), metas.slice(fl)];
  const out = [];
  rows.forEach((row, ri) => {
    const cy = anchor === "up" ? pos[1] - (rows.length - 1 - ri) * rowGap
             : anchor === "down" ? pos[1] + ri * rowGap
             : pos[1] + (rows.length === 1 ? 0 : (ri - (rows.length - 1) / 2) * rowGap);
    const x0 = pos[0] - ((row.length - 1) * gap) / 2;
    row.forEach((meta, i) => out.push({ meta, cx: x0 + i * gap, cy }));
  });
  return out;
}
function buildHomeMap() {
  const box = $("#home-map");
  box.innerHTML = baseMapText;
  // 注入后自验其契（裁九十九②）：缺者显式报出，不复静默 return——旧式 `if (!svg) return;` 图不出而读者不知何故
  const svg = mountBaseMap(box, "首页地图", BASE_MAP_NEEDS.home);
  if (!svg) return;
  const NS = "http://www.w3.org/2000/svg";
  svg.setAttribute("aria-label", "春秋列国示意图：点国入其人物线");

  // 海报化：色块饱和提一档、国名放大加深（人物地图用原参数，两处共用同一底图文件）
  // r13 西扩：东部与西部色块（layer-states / layer-states-west）一并提档；r27 东南（吴）同办
  svg.querySelectorAll("#layer-states, #layer-states-west, #layer-states-southeast")
     .forEach(g => g.setAttribute("fill-opacity", "0.5"));
  svg.querySelectorAll("#layer-labels text[data-state]").forEach(t => {
    t.setAttribute("font-size", "26");
    t.setAttribute("fill", "#4E4338");
  });

  // 每国热区：色块椭圆外扩 18；hover/focus/选中显暖赭虚线环；Tab 可达、Enter/空格触发。
  // r13 西扩：东部色块在仿射变换组内、西部在根坐标系，故按各自「父组变换」换算到最终 viewBox 坐标，
  // 落于无变换的 hotLayer，两者热区皆与色块对齐（秦/楚亦成键盘可达热区，无主角→「整理中」）。
  const hotLayer = document.createElementNS(NS, "g");
  svg.appendChild(hotLayer);
  svg.querySelectorAll("#layer-states ellipse[data-state], #layer-states-west ellipse[data-state], #layer-states-southeast ellipse[data-state]").forEach(el => {
    const st = el.dataset.state;
    const metas = homeGroups.get(st);
    const g = document.createElementNS(NS, "g");
    g.setAttribute("class", "home-state");
    g.dataset.state = st;
    g.setAttribute("tabindex", "0");
    g.setAttribute("role", "button");
    g.setAttribute("aria-label", st + "：" + (metas
      ? metas.map(m => (PEOPLE[m.id] ? PEOPLE[m.id].name : m.fallback)).join("、")
      : HOME_PENDING));
    const gm = ellipseFinalGeom(el);
    const mk = (cls, dr) => {
      const e = document.createElementNS(NS, "ellipse");
      e.setAttribute("class", cls);
      e.setAttribute("cx", gm.cx); e.setAttribute("cy", gm.cy);
      e.setAttribute("rx", gm.rx + dr);
      e.setAttribute("ry", gm.ry + dr);
      g.appendChild(e);
      return e;
    };
    mk("hs-ring", 6);
    mk("hs-hit", 18);
    g.addEventListener("click", () => pickHomeState(st));
    g.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pickHomeState(st); }
    });
    hotLayer.appendChild(g);
  });

  // 主角徽记簇：主题色圆底＋白线徽记，排布于簇心（HOME_BADGE_POS，美术布局锚点）
  const BADGE_R = 13.5, BADGE_GAP = 31, BADGE_ROW = 29, BADGE_FOLD = 6;
  const clusterLayer = document.createElementNS(NS, "g");
  clusterLayer.setAttribute("aria-hidden", "true"); // 与热区同义，读屏只走热区
  svg.appendChild(clusterLayer);
  for (const [st, metas] of homeGroups) {
    const pos = HOME_BADGE_POS[st];
    if (!pos) continue;
    const cl = document.createElementNS(NS, "g");
    cl.setAttribute("class", "home-cluster");
    cl.dataset.state = st;               // r62-V：簇之所属国（门据之求其锚，aria-hidden 之层，不入读屏）
    cl.dataset.anchor = HOME_BADGE_ANCHOR[st] || "";
    for (const { meta, cx, cy } of clusterSlots(metas, pos, BADGE_GAP, BADGE_ROW, BADGE_FOLD, HOME_BADGE_ANCHOR[st])) {
      const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", cx); c.setAttribute("cy", cy); c.setAttribute("r", BADGE_R);
      c.setAttribute("fill", meta.color);
      c.setAttribute("stroke", "#F4EDDF");
      c.setAttribute("stroke-width", "1.6");
      const tip = document.createElementNS(NS, "title");
      tip.textContent = PEOPLE[meta.id] ? PEOPLE[meta.id].name : meta.fallback;
      c.appendChild(tip);
      cl.appendChild(c);
      fetchSVG(meta.badge).then(t => {
        if (!t) return;
        const doc = new DOMParser().parseFromString(t, "image/svg+xml");
        const b = document.importNode(doc.documentElement, true);
        b.setAttribute("x", cx - 9); b.setAttribute("y", cy - 9);
        b.setAttribute("width", 18); b.setAttribute("height", 18);
        b.style.color = "#FBF7EC";
        b.style.pointerEvents = "none";
        cl.appendChild(b);
      });
    }
    cl.addEventListener("click", () => pickHomeState(st));
    clusterLayer.appendChild(cl);
  }

  resetHomePanel();
  $("#home-map-status").textContent = "点地图上的国名或色块，入其人物线；列国色块皆示意，非考据疆界。";
}

function pickHomeState(st) {
  const svg = $("#home-map").querySelector("svg");
  if (svg) svg.querySelectorAll(".home-state").forEach(g =>
    g.classList.toggle("selected", g.dataset.state === st));
  const metas = homeGroups.get(st) || null;
  // 窄屏：面板隐藏，分组列表就在图下——有主角滚到分组，无主角状态行给一句提示
  if (window.matchMedia("(max-width: 680px)").matches) {
    if (metas && homeGroupEls.has(st)) {
      homeGroupEls.get(st).scrollIntoView({ block: "start", behavior: "smooth" });
    } else {
      $("#home-map-status").textContent =
        st + (STATE_EPITHET[st] ? " · " + STATE_EPITHET[st] : "") + "——" + HOME_PENDING + "。";
    }
    return;
  }
  const panel = $("#home-state-panel");
  panel.textContent = "";
  const h3 = document.createElement("h3");
  h3.textContent = st;
  panel.appendChild(h3);
  if (STATE_EPITHET[st]) {
    const note = document.createElement("p");
    note.className = "state-note";
    note.textContent = STATE_EPITHET[st];
    panel.appendChild(note);
  }
  if (metas) {
    const ul = document.createElement("ul");
    ul.className = "person-grid";
    for (const meta of metas) ul.appendChild(personCardLi(meta));
    panel.appendChild(ul);
  } else {
    const p = document.createElement("p");
    p.className = "home-pending";
    p.textContent = HOME_PENDING + "——" + HOME_PENDING_HINT;
    panel.appendChild(p);
  }
}
function resetHomePanel() {
  const panel = $("#home-state-panel");
  panel.textContent = "";
  const h3 = document.createElement("h3");
  h3.textContent = "列国人物";
  panel.appendChild(h3);
  const p = document.createElement("p");
  p.className = "map-status";
  p.textContent = "点左侧地图上任一国。";
  panel.appendChild(p);
}

function personCardLi(meta) {
  const person = PEOPLE[meta.id];
  const ready = !!person;
  const li = document.createElement("li");
  const card = document.createElement("button");
  card.type = "button";
  card.className = "person-card";
  card.style.setProperty("--card-color", meta.color);
  card.disabled = !ready;

  const badge = document.createElement("span");
  badge.className = "badge";
  badge.setAttribute("aria-hidden", "true");
  fetchSVG(meta.badge).then(t => { badge.innerHTML = t; });
  card.appendChild(badge);

  const info = document.createElement("span");
  info.className = "card-info"; // 统一卡式（r12）：信息列 min-width:0，各行单行截断
  const h3 = document.createElement("h3");
  h3.textContent = ready ? person.name : meta.fallback;
  /* 跨国人物标注流向：列 people.state 全链（conventions §6.6「出身→归宿」诸段）。
   * r21 由 r19b 的「只取首末国」升级为全链——夏姬 state「郑/陈/楚/晋」按旧规则显作「郑→晋」，
   * 恰好吞掉陈、楚两段，而这两段正是其人物线之主体；息妫随之由「陈→楚」改「陈→息→楚」。
   * 语义须与地图轨迹分清：本 chip 是「人物线所历之国」（据 state），不是亲至轨迹——
   * 亲至与否一律以地图实心/空心与时间线 presence 标签为准，故加 title 明说。 */
  if (ready && (person.state || "").includes("/")) {
    const segs = person.state.split("/").filter(Boolean);
    const flow = document.createElement("span");
    flow.className = "flow-chip";
    flow.textContent = segs.join("→");
    flow.title = FLOW_CHIP_NOTE;
    h3.appendChild(flow);
  }
  info.appendChild(h3);
  // 姓名行小字（压缩形式：无考段直接省略，不加括注；科普全文见时间线头部）
  if (ready) {
    const nl = nameLineText(person, false);
    if (nl) {
      const d = document.createElement("div");
      d.className = "name-line";
      d.textContent = nl;
      d.title = XSNOTE;
      info.appendChild(d);
    }
  }
  const yrs = document.createElement("div");
  yrs.className = "years";
  if (ready) {
    const b = person.birth_year_bce, d = person.death_year_bce;
    yrs.textContent = (b ? yearLabel(b) : "生年不详") + " — " + (d ? yearLabel(d) : "卒年不详") +
      (person.active_years_bce ? " · " + person.active_years_bce : "");
  } else {
    yrs.textContent = "——";
  }
  info.appendChild(yrs);
  const p = document.createElement("p");
  if (ready && person.short_bio) p.textContent = person.short_bio;
  /* r53 ⚑H 扩施 `people.notes`（②款七栏之一，290 对星号／497 对反引号）：
   * 此处是本栏**唯一之实渲落点**——且只在 `short_bio` 阙如时出（有小传者不渲注文）。
   * `short_bio` 一路**一字不碰**：该栏二记法俱零处（2026-09-25 全库实测），
   * 走 markdown 一路只会凭空给它开一条解析之门，无所治而有所险。 */
  else if (ready) p.appendChild(mdInlineFrag(person.notes || ""));
  else {
    const s = document.createElement("span");
    s.className = "pending";
    s.textContent = "资料整理中";
    p.appendChild(s);
  }
  info.appendChild(p);
  card.appendChild(info);

  if (ready) {
    card.setAttribute("aria-label", person.name + "：进入时间线");
    card.addEventListener("click", () => setHash(meta.id, "timeline"));
    // 桌面简介截两行后仍溢出者，hover/focus 出全文浮层（手机端简介不截断→不触发）
    if (person.short_bio) {
      const show = () => showCardPop(card, p, person.short_bio, meta.color);
      card.addEventListener("mouseenter", show);
      card.addEventListener("focus", show);
      card.addEventListener("mouseleave", hideCardPop);
      card.addEventListener("blur", hideCardPop);
    }
  }
  li.appendChild(card);
  return li;
}
/* 人物卡简介全文浮层：仅当简介被截断（scrollHeight>clientHeight）才显示，故手机端完整显示时自动不弹 */
function showCardPop(card, bioEl, text, color) {
  if (bioEl.scrollHeight <= bioEl.clientHeight + 1) return;
  const pop = $("#card-pop");
  pop.textContent = text;
  if (color) pop.style.setProperty("--card-pop-color", color);
  pop.hidden = false;
  pop.setAttribute("aria-hidden", "false");
  const r = card.getBoundingClientRect();
  pop.style.width = Math.round(r.width) + "px";
  pop.style.left = Math.round(Math.max(6, Math.min(r.left, window.innerWidth - r.width - 6))) + "px";
  const ph = pop.offsetHeight;
  let top = r.bottom + 6;
  if (top + ph > window.innerHeight - 6) top = Math.max(6, r.top - ph - 6);
  pop.style.top = Math.round(top) + "px";
}
function hideCardPop() {
  const pop = $("#card-pop");
  pop.hidden = true;
  pop.setAttribute("aria-hidden", "true");
}

/* 引文分层徽标类映射（r13）：quote_type → CSS 档。原文无徽标（经传骨架基准）。
 * 经义异闻＝公羊/穀梁传注异说层，专属紫徽标，与后出叙事（灰）、诗歌（菉色 --poem）并列、风格一致。
 * r32 补第 6 档「出土文献」（J 前缀，清华简《系年》等），专属窖土褐 --excav——
 * 未补此键之前，该 quote_type 落在下方 `|| ""` 的空串回退上，与「原文」同呈现（朱线朱底），
 * 新开一层却与骨架层撞色。回退分支本身不动：未知层仍是不加徽标、不报错。 */
const QLAYER_CLASS = {
  "言论": "layer-yanlun",
  "评论": "layer-pinglun",
  "后出叙事": "layer-houchu",
  "诗歌": "layer-shige",
  "经义异闻": "layer-jingyi",
  "出土文献": "layer-chutu",
};
/* 编者层标（r21）：史料研究员在 modern_note 开头以【…】标出的本库分层处置说明，
 * 如【归罪话术层·非事实判断】（巫臣两谏、叔向之母之评）、【P 层舆论材料·不作史实用】（《陈风·株林》）。
 * 旧渲染把整条 modern_note 拼进 footer 小字，层标遂夹在长今译中间、位于原文之下——
 * 归罪话术以正文体量呈现、免责标注以脚注体量呈现，主次恰好倒置。此处改为提到引文之前独立成条。
 * 视觉上用暖赭（界面/编者语态），与史料层色（朱=经传、菉=诗歌、紫=经义异闻、灰=后出叙事、
 * 窖土褐=出土文献）区分——Q442（清华简《系年》）正是同卡并置层徽标与编者层标的实例，
 * 二者 ΔE76 30.51，编者的话与史料本身一眼可分：
 * 层徽标答「这段引文属哪一层」，编者层标答「本库对该层如何处置」。文字一字不改，只挪位置、去外层【】。 */
const CAVEAT_RE = /^【([^】]+)】\s*/;
function splitCaveat(note) {
  const m = CAVEAT_RE.exec(note || "");
  return m ? { caveat: m[1], rest: note.slice(m[0].length) } : { caveat: "", rest: note || "" };
}

/* ---------- 注文之 markdown 粗体（r51 ⚑H 丙案，站长裁二／领队裁五）----------
 * 病症：`passages.modern_note` 里编者所写的强调一律是 markdown 的 `**…**`——
 * 那是团队读 CSV、读归档件时的记法。页面拿 textContent 原样吐出，读者遂见满屏裸星号。
 * 三条路里取「显示层担之」：**数据一字不动**（那 2798 处星号里有 1234 处落在根本不实渲的栏
 * ——`places`/`sources`/`event_people`——删之即损编者原意之强调，见裁六），
 * 页面只在**渲染的一刻**把成对星号读成粗体。
 *
 * ★ 零 XSS 面是本法之要，故记其所以：
 *   本函数**从不拼 HTML 字符串、从不碰 innerHTML/insertAdjacentHTML/outerHTML**。
 *   数据里的每一个字符都只经两条道出场——`document.createTextNode(s)` 与
 *   `strong.textContent = s`——这两者按 DOM 规范都是**不解析标记**的：喂进去
 *   `<script>alert(1)</script>` 或 `" onerror="x`，出来的仍是这些字面字符。
 *   本函数所造之元素只有一种、且写死在代码里：`document.createElement("strong")`，
 *   不设任何属性、不由数据决定标签名。故**数据无论写成什么样都不可能成为标记**，
 *   注入面为零——这一条比「粗体好看」重要得多，是取本法而不取 innerHTML＋正则的唯一理由。
 *   （同族之训见 r44d：`quote_original` 之赋值不经 innerHTML、不经正则；本件一字不改其道。）
 *   亦不引第三方 markdown 库——红线六：站点零运行时依赖。
 *
 * ★ 只认「恰好两个星号」的极大游程，别的星号一律原样照出：
 *   判据不取「找到下一个 `**`」，而取**星号游程之长度**——长度恰为 2 者才算分隔符，
 *   1 个（`{{*|…}}` 之类，现库 Q504 即此例）、3 个（`***`）、4 个（`****`）一律是普通文字。
 *   若不这样，`***abc***` 会被读成「粗体 `*abc`」——吃掉两个星号、吞进一个，
 *   而编者写 `***` 时十之八九不是要粗体。落单的那一个 `**`（分隔符总数为奇数时的末一个）
 *   也退回文字。**不吞字、不吃星号**：全库复扫以「把 `<strong>` 两侧的 `**` 补回去
 *   必须逐字还原成原串」为断言（tools/qa/vision_r51.js §二），这是本条的护栏。
 *
 * ★ 纯函数、无副作用：只读入一个字符串，返回一个新的 DocumentFragment，不读 DATA、不写 DOM。
 *   无分隔符时返回的是**恰好一个文本节点**，与旧版 `el.textContent = s` 的 DOM 全等
 *   ——全库 1000 余行无星号之注文，改动对其为零影响（同上脚本 §三以新旧两版逐卡对读为证）。
 *
 * 本轮施于 `passages.modern_note` 两个落点（层标 `p.q-caveat` 与页脚 `ft` 之 rest 段，同卡两半，
 * 故必须同施，否则一张卡上半截粗体下半截裸星号）。`events.summary`／`people.notes`
 * 本轮一字不动，登记 r51 §七：函数已定，日后扩施只加调用点。 */
const MD_STAR_RUN = /\*+/g;
/* 成对分隔符之下标（必为偶数个）；落单者不入，留在文本里原样照出 */
function mdBoldMarks(s) {
  const marks = [];
  MD_STAR_RUN.lastIndex = 0;   // 正则带 g 且为模块级常量，每次入口先归零，免跨调用串台
  let m;
  while ((m = MD_STAR_RUN.exec(s))) if (m[0].length === 2) marks.push(m.index);
  if (marks.length % 2) marks.pop();
  return marks;
}
function mdBoldFrag(text) {
  const s = text == null ? "" : String(text);
  const frag = document.createDocumentFragment();
  const marks = mdBoldMarks(s);
  let cur = 0;
  for (let k = 0; k < marks.length; k += 2) {
    const open = marks[k], close = marks[k + 1];
    if (open > cur) frag.appendChild(document.createTextNode(s.slice(cur, open)));
    const strong = document.createElement("strong");
    strong.textContent = s.slice(open + 2, close);   // 只装文本，永不装标记
    frag.appendChild(strong);
    cur = close + 2;
  }
  if (cur < s.length) frag.appendChild(document.createTextNode(s.slice(cur)));
  return frag;
}

/* ---------- 注文之 markdown 二记法：粗体 ＋ code span（r53 ⚑H 扩施，裁四十一／裁四十八）----------
 * 病症之另一半：本库注文栏之 markdown 记法**不止星号一种**。2026-09-25 自 `data/csv/*.csv`
 * 全表全栏实测（口径同 conventions §7 ⚑H ⑤款：成对计、去重行）：
 *   星号 `**…**` —— 十栏 **3045 对／406 行次**；反引号 `` `…` `` —— **同一个十栏 2602 对／352 行次**。
 * ★ 「同一个十栏」非约数而是实测：「有星而无反引号之栏」零个、「有反引号而无星之栏」零个
 *   （裁四十一），二者同栏、同成因——编者以 markdown 记法读写 CSV。故治其一不治其二，
 *   只会把「满屏裸星号」换成「满屏裸反引号」，读者所见一分未改善。
 *
 * ★ 本库反引号所包者**多是库内之名**（`Q516`／`P_KONGZI`／`CHANGES.md` 之属）：
 *   2602 对内容长度中位 **5 字**、最长 39 字（`data/incoming/round49_kongzi/CHANGES.md`）。
 *   故其渲法不宜只去其符而已——去符之后 `Q516` 混入正文，读者无从知其为库内之编号（裁四十八④）。
 *   渲为何物（`<code>` 之类名与样式）系设计之决，本轮拟二案上报、候裁；**此处只管建节点**。
 *
 * ★ 二记法相遇之读法：**照 CommonMark，反引号优先**（裁四十八①）。
 *   即 code span 之内之星号**不解析、原样照出**。实测全库相遇 243 处：粗体内含 code span 242 处、
 *   code span 内含粗体 **1 处**（`people.notes` 之 `` `is_protagonist=**0**` ``，
 *   其所展示者正是字段之值，字面照出才合其意）、**交叉 0 处**。
 *   ★ 交叉 0 是「顺序扫描之纯函数足用、不必引第三方 markdown 库」之依据（红线六）——
 *     若有交叉，顺序扫描之解析器即不能用，那是另一件事。本函数并以构造保证交叉不可能出现：
 *     落于 code span 之内之星号游程一律不作分隔符，故粗体区间与 code span 区间只能嵌套或相离。
 *
 * ★ 零 XSS 面之律一字不改（同 `mdBoldFrag`）：从不拼 HTML 字符串、从不碰
 *   `innerHTML`／`insertAdjacentHTML`／`outerHTML`；数据之每一字符只经 `createTextNode(s)`
 *   与 `el.textContent = s` 两条道出场，二者按 DOM 规范皆不解析标记；所造之元素只有两种、
 *   且写死在代码里（`createElement("strong")`／`createElement("code")`，标签名不由数据决定，
 *   `code` 之 `className` 亦是写死之常量）。故数据无论写成什么样都不可能成为标记。
 *
 * ★ 纯函数、无副作用：只读入一个字符串，返回一个新的 `DocumentFragment`，不读 `DATA`、不写 DOM。
 *   **无任一记法时返回恰好一个文本节点**，与旧版 `el.textContent = s` 之 DOM 全等；空串返回空片段，
 *   亦与 `el.textContent = ""` 全等——这是「零影响」之机械保证，不是「我觉得没动它」。
 *
 * ★ `mdBoldMarks`／`mdBoldFrag` 二者**一字未动**：前者仍是星号之判据（`roleParts` 与两门共用），
 *   后者生产落点已不再调用，然 `tools/qa/vision_r51.js`／`vision_r52.js` 以之为**单元判据**直调，
 *   删之即令二门崩而非红——崩与红之别，是「测不出」与「测出来了」之别。本轮不动 `tools/qa/` 他本，
 *   故留之，并于此记其何以留。 */
const MD_CODE_MARK = "`";
/* 类名写死为常量，不由数据决定（零 XSS 面之一环）；样式候裁，见 styles.css 同名一条。 */
const MD_CODE_CLASS = "md-name";
/* 反引号之成对下标（顺序两两成对，照裁四十八之求法）；落单者不入，留在文本里原样照出。
 * ★ 不作游程配对（CommonMark 之 N 枚开 N 枚闭）之由：2026-09-25 全库实测反引号游程长度
 *   **一律为 1**（5204 枚尽是单枚，无一处 `` `` `` 之属），故顺序成对与 CommonMark 在本库逐处等价；
 *   且本库反引号之用途是包库内之名，不存在「内容里要带反引号」之需。若他日实到游程 ≥2，
 *   此处须改判据——故把这一条实测写在此，不留与后人再猜一遍。 */
function mdCodeMarks(s) {
  const marks = [];
  for (let i = 0; i < s.length; i++) if (s[i] === MD_CODE_MARK) marks.push(i);
  if (marks.length % 2) marks.pop();
  return marks;
}
/* 二记法之分隔符下标，一并求之。**反引号先求、星号后求**，正是「反引号优先」之落点：
 * 落于某 code span 区间之内之星号游程，不入 `stars`。 */
function mdInlineMarks(s) {
  const code = mdCodeMarks(s);
  const inCode = (i) => {
    for (let k = 0; k < code.length; k += 2) if (i > code[k] && i < code[k + 1]) return true;
    return false;
  };
  const stars = [];
  MD_STAR_RUN.lastIndex = 0;   // 正则带 g 且为模块级常量，每次入口先归零，免跨调用串台
  let m;
  while ((m = MD_STAR_RUN.exec(s))) if (m[0].length === 2 && !inCode(m.index)) stars.push(m.index);
  if (stars.length % 2) stars.pop();
  return { stars, code };
}
/* 把 s 之 [from, to) 一段按 code span 切出节点挂上 target；span 之外一律文本节点。
 * 只取**整个落在该段之内**之 span——跨段者不可能有：段界取自粗体分隔符，而落于 span 之内之星号
 * 已不作分隔符（反引号优先），故段界切不进 span。 */
function mdEmitCode(target, s, from, to, code) {
  let cur = from;
  for (let k = 0; k < code.length; k += 2) {
    const open = code[k], close = code[k + 1];
    if (open < cur || close >= to) continue;
    if (open > cur) target.appendChild(document.createTextNode(s.slice(cur, open)));
    const el = document.createElement("code");
    el.className = MD_CODE_CLASS;
    el.textContent = s.slice(open + 1, close);   // 只装文本，永不装标记
    target.appendChild(el);
    cur = close + 1;
  }
  if (cur < to) target.appendChild(document.createTextNode(s.slice(cur, to)));
}
function mdInlineFrag(text) {
  const s = text == null ? "" : String(text);
  const frag = document.createDocumentFragment();
  const { stars, code } = mdInlineMarks(s);
  let cur = 0;
  for (let k = 0; k < stars.length; k += 2) {
    const open = stars[k], close = stars[k + 1];
    if (open > cur) mdEmitCode(frag, s, cur, open, code);
    const strong = document.createElement("strong");
    mdEmitCode(strong, s, open + 2, close, code);    // 粗体之内仍可含 code span（实测 242 处）
    frag.appendChild(strong);
    cur = close + 2;
  }
  if (cur < s.length) mdEmitCode(frag, s, cur, s.length, code);
  return frag;
}

/* ---------- 役签之分：短语入胶囊、论证入卡内（r52 裁五甲／裁六②）----------
 * 病症（站长 2026-09-20 报，孔子页）：时间线卡右上之 `.role-chip` 横向撑出容器。
 * 实读之后是三样东西叠在一起，故此处只治其二，另一样是数据体例、不归前端：
 *
 *   甲·**CSS 无溢出处置**——`.event .role-chip` 自立条之日起即 `white-space: nowrap`
 *      且无 `max-width`，那是**为短值而设**的胶囊。此系**潜伏之缺陷、非孔子之值所生**：
 *      2026-09-20 实测 1440px 下叔向（站长所举之正例，9 行、最长 52 字）虽不溢出，
 *      **375px 下 9 行溢出其 8**——即百余字之值亦撑出容器，只是此前无人写到那么长。
 *      故甲之改**不取任何字数上界**（改法见 styles.css `.event .role-chip` 条注）。
 *   乙·**字段用法之漂移**（数据本轮一字不动，裁六①）——`event_people.role_in_event`
 *      全表 694 行**中位 13 字**，而孔子 25 行**中位 168、最长 428**，`E295`／`P_CHUWU` 更达 **486**。
 *      本栏顾名思义答「其人于本事中任何角色」，是**索引性之短语**；而 presence 之判据是**论证**，
 *      二者体量与用途俱不同类，混居一栏遂令短语之容器撑爆。裁六②：**改由显示层分之**。
 *
 * ★ 分之判据取「首句」，**与裁六③所命编者当写者同一条**——
 *   裁六③立此后新写之口径：「其首句须可独立成短语（约四十字内），论证续于其后」。
 *   本函数所取者正是那一句。故**体例与显示是同一条判据**：凡合体例者，其胶囊即全见、一字不裁；
 *   不合者，胶囊见其首句、全文在卡内。二者不会分道，日后也不必再对一次表。
 *
 * ★ 门槛 60 字之所以是 60：须**高于叔向之最长值 52**。叔向是站长所举之正例、亦是本件验收之标尺
 *   （口径三「改后叔向诸行须与今日逐像素相同」）——门槛若低于 52，叔向即被分，零影响之证当场失守。
 *   60 是高于 52 之整数中最近者。现库实测：694 行中 **591 行不分**（其值原样入胶囊，
 *   DOM 与旧版**逐位全等**）、**103 行分**。
 *
 * ★ 分者之**全文落卡内**，不作首尾拼接：胶囊是「摘」，卡内是「全文」——
 *   若卡内只放余段，读者要自己把两截缝起来才能读通一句话，那是把排版之便转嫁给读者。
 *   故卡内一节（`p.evt-role-note`，`eventBodyNode` 内，只人物视图出）载**整串原值**，一字不少。
 *
 * ★ 截点不得落在成对星号之内（丙之扩施随本函数同施，见下）：
 *   若截在 `**…**` 当中，`mdBoldFrag()` 会把那个落单的 `**` 原样照出，读者遂见裸星号——
 *   正是本轮要治的那个病。故截点若落在某对星号之内，退至该对之起始星号之前。
 *   现库实测：103 个头一处裸星号也无。
 *
 * ★ 丙·⚑H 扩施（conventions v1.44 §7 ⚑H 止血条③款所登记之八栏之一，
 *   `event_people.role_in_event` **51 行 118 处**）：胶囊与卡内两处**俱经 `mdBoldFrag()`**，
 *   照④款所命「落显示层之栏，其渲染须经 `mdBoldFrag()` 一路，不得各处另写解析」。
 *   无成对星号之值经该函数返回**恰好一个文本节点**，与旧版 `el.textContent = s` 之 DOM 全等。 */
const ROLE_CHIP_MAX = 60;                 // 逾此字数方分；须高于叔向最长值 52，理由见上
const ROLE_SENT_RE = /[。；！？]/g;        // 句读：只认这四个，逗顿不算句
function roleParts(raw) {
  const s = raw == null ? "" : String(raw);
  if (s.length <= ROLE_CHIP_MAX) return { head: s, full: s, clipped: false };
  /* 首句：门槛之内第一个句读之前。门槛之内无句读者（首句本身即逾限）硬截至门槛。 */
  let cut = ROLE_CHIP_MAX;
  ROLE_SENT_RE.lastIndex = 0;             // 正则带 g 且为模块级常量，每次入口先归零
  let m;
  while ((m = ROLE_SENT_RE.exec(s))) {
    if (m.index >= ROLE_CHIP_MAX) break;
    if (m.index > 0) { cut = m.index; break; }
  }
  /* 截点避开成对星号之内（否则落单之 `**` 会被原样照出，即本轮所治之病）。
   * 〔r53 扩：**反引号同理同治**——截点若落进某 code span 之内，其落单之 `` ` `` 同样会被原样照出，
   *   读者遂见裸反引号，与裸星号是同一个病、同一款所禁（conventions §7 ⚑H ④款）。
   *   二类区间可相嵌（实测粗体内含 code span 242 处），故退至稳定点：每退一次 `cut` 必严格减小，
   *   故必终止；上限 64 圈系防御之界，非业务之数。
   *   ★ **今日一行不受其影响**——2026-09-25 实测 103 个分者之截点无一落入 code span 之内
   *     （且旧法首句含奇数反引号者 0 行），故本扩是**为后来所设之闸**，同「退化之防」之例；
   *     `roleParts()` 694 行之出与 r52 逐字全等，见 `tools/qa/vision_r53.js` §四。 */
  const marks = mdInlineMarks(s);
  for (let guard = 0; guard < 64; guard++) {
    let moved = false;
    for (let k = 0; k < marks.stars.length; k += 2) {
      if (marks.stars[k] < cut && cut < marks.stars[k + 1] + 2) { cut = marks.stars[k]; moved = true; break; }
    }
    if (!moved) for (let k = 0; k < marks.code.length; k += 2) {
      if (marks.code[k] < cut && cut <= marks.code[k + 1]) { cut = marks.code[k]; moved = true; break; }
    }
    if (!moved) break;
  }
  const head = s.slice(0, cut).replace(/[\s。，、；：—…·]+$/, "");
  /* 退化之防：截点退到 0（值首即一段逾限之粗体）时不出空胶囊，改载门槛之内之文。
   * 现库无此例，立此为界不为今日。 */
  return { head: (head || s.slice(0, ROLE_CHIP_MAX)) + "…", full: s, clipped: true };
}

/* ---------- 通行字视图（r46，站长「显示分层甲案」）----------
 * 立意：`quote_original` 照录整理本释文之形（含全角括注与重文符「＝」，conventions v1.40 §7），
 * 底账一字不动；可读性由显示层解决——读者默认见通行字（「是息媯」），
 * 释文原貌（「是賽＝爲＝（息媯）」）经悬停或点按随时可见、可选、可复制。
 * 「显示是显示的事，不回头改底账」——本模块只读 quote_original，绝不写回、不改数据。
 *
 * 一、限域判据取**编者层标**（领队 ⚑C 之裁）：层标（modern_note 首段【…】）含
 *     「丙档·照录括注式」者方施转换。不取 `quote_type === "出土文献"`——
 *     那是「材料属哪一层」，不是「本行的括注是不是整理本回改」。二者在现网恰好只差一行，
 *     而那一行正是反例：Q167（S004《史记·晋世家》，quote_type=后出叙事）之
 *     「殺悼子（卓子）」是**本库所加的异名注**，非丙档括注式；规则若按 quote_type 或全库通施，
 *     实测压成「又殺悼卓子」——一处真实的文本损坏。层标判据更准，且随体例自动生效：
 *     此后凡 Sophia 依丙档体例落层标之行，无须改前端即入转换域。
 *
 * 二、转换式取 Sophia fix44d 四条探针**实测可行**之条（见 docs/changes/r45b_q442_zhi1.md §8）。
 *     任务书初拟之「一字＋括注取括号内」于「是賽＝爲＝（息媯）」不成立——该处是
 *     **二隶定字各带一「＝」、共对一个双字括注**（X＝Z＝（YY）），字面之式施之得
 *     「是**賽＝爲＝**息媯」，游离的「＝」留在通行字视图里，比不转换更糟。
 *     故把「隶定字＋＝」当作**可重复之前缀单元**一并吃掉；末尾 `[㐀-鿿]?` 之所以可选，
 *     正为兼容「賽＝（息）」这类**无裸隶定字**之形；若写成必选，会误吃括注前的一个正文字。
 *
 * 三、**裸「＝」（简上有符而整理本未出括注）现网无一例**，本式将原样留下该符——
 *     依 Sophia「不预写规则、待首例实到再定」之议，此处不预设隐去或改样，只在此记其为已知之界。 */
const DIPLO_SCOPE_MARK = "丙档·照录括注式";
const DIPLO_UNIT_RE = /(?:[㐀-鿿]＝)*[㐀-鿿]?（([^）]+)）/g;
/* 切成「素文 / 可换段」之序列：可换段同时持两形，通行字与释文原貌都在 DOM 里，
 * 靠 CSS display 二选一——故切到哪一形，选中复制到的就是哪一形（display:none 不入选区），
 * 原貌不是 title 提示那种「看得见取不到」的东西。 */
function diploParts(text) {
  const parts = [];
  let last = 0, m;
  DIPLO_UNIT_RE.lastIndex = 0;
  while ((m = DIPLO_UNIT_RE.exec(text)) !== null) {
    if (m[0] === "") { DIPLO_UNIT_RE.lastIndex++; continue; }  // 防空匹配空转
    if (m.index > last) parts.push({ plain: text.slice(last, m.index) });
    parts.push({ diplo: m[0], modern: m[1] });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ plain: text.slice(last) });
  return parts;
}
/* 引文正文节点。不在转换域、或在域而无一处可换者，照旧一条纯文本，DOM 与旧版全等。 */
function quoteTextNode(q, caveat) {
  const p = document.createElement("p");
  p.className = "q-text";
  const inScope = caveat.indexOf(DIPLO_SCOPE_MARK) >= 0;
  const parts = inScope ? diploParts(q.quote_original) : null;
  if (!parts || !parts.some(x => x.diplo)) {
    p.textContent = q.quote_original;
    return { p, swappable: false };
  }
  for (const x of parts) {
    if (x.plain !== undefined) { p.appendChild(document.createTextNode(x.plain)); continue; }
    const seg = document.createElement("span");
    seg.className = "q-seg";
    /* 此段只是**视觉与鼠标**的便道：虚点下划线示其经整理本回改，悬停就地见原貌，
     * title 再给一层原生浮字。不给 tabindex、不给 role——
     * 一句引文有四处可换段，若各自占一个 Tab 位，键盘读者要按四次才能越过一句话，
     * 得不偿失。初版曾给它挂 aria-label，后撤掉：ARIA 规范里 aria-label 施于无 role 的
     * 通用元素本就不保证被暴露，而本轮**未实测过读屏器对它的处置**——
     * 一条自己没量过的无障碍承诺，不如不许（走查 §11 量的是切换钮，不是它）。
     * 「原貌始终可达」这条硬承诺由下方切换钮独担——它是真按钮，键盘、触屏、
     * 读屏三路皆通，按下即整段换形且可选可复制。 */
    seg.title = "释文原貌：" + x.diplo;
    const mo = document.createElement("span");
    mo.className = "q-modern";
    mo.textContent = x.modern;
    const di = document.createElement("span");
    di.className = "q-diplo";
    di.textContent = x.diplo;
    seg.appendChild(mo);
    seg.appendChild(di);
    p.appendChild(seg);
  }
  return { p, swappable: true };
}

/* ---------- 事件卡组件（时间线与编年共用，r25 抽出） ----------
 * 同一事件在两处呈现必须完全同形：meta chips、summary、引文（层徽标＋编者层标＋出处脚注）
 * 一律走这三个函数，不得各写一份——两份实现必然分叉，分叉之后「哪个才是规格」就没人答得上来。
 * 视图差异只有两处，由 opts 显式传入，函数内不猜自己身在何视图：
 *   personal —— 人物视图特有的「亲至／相关」chip。presence 是「此人与此事」的关系，
 *               不是事件自身的属性，故编年（无人物语境）不出此 chip，改由挂链人物签逐人标注。
 *   people   —— 编年特有的挂链人物徽记签（见 eventPeopleNode）。 */
function eventChipsNode(evt, opts) {
  const chips = document.createElement("div");
  chips.className = "meta-chips";
  const place = evt.place_id ? PLACES[evt.place_id] : null;
  if (place) addChip(chips, "地点 · " + place.ancient_name, "");
  if (evt.category) addChip(chips, evt.category, "");
  if (evt.reliability) addChip(chips, REL_LABEL[evt.reliability] || evt.reliability, "rel-" + evt.reliability);
  if (evt.importance) addChip(chips, "重要度 " + evt.importance, "");
  // r61-U：字取数据之值；样式问在场之谓词——「不在」同「相关」（虚，rel-low）
  if (opts && opts.personal) addChip(chips, presenceOf(evt.presence), isPresent(evt.presence) ? "rel-high" : "rel-low");
  return chips;
}
/* ---------- 核对状态之记号（r60-B；裁一百九十四一、裁一百九十九、裁二百〇一、裁二百〇二） ----------
 * ★ 记号之主语是「其据」，不是「其人」：只挂在**具体一条引文**（passages，带 event_id）上，
 *   人物卡、事件卡、事件摘要皆不挂；挂不到具体一条出处者不挂（只抽不断，不以上下文推断补齐）。
 * ★ 数据：`verify_marks.json`——顶层数组，一记号一元 `{table,row_id,col,offset,status:[{name,negated}]}`，
 *   由抽取器侧产出（前端不自抽、不改其存储之形）；载入后在此自建 O(1) 索引。
 * ★ 严口径（裁一百九十九）：status.name 为「本轮无从核」「未见」「未核」三档触发；
 *   8 档宽口、已核四档、载体五档、未标核对状态一律不显；negated 为 true 之条一律不触发；
 *   已核者不加记号（记号只标其未定）。三态分书不归并——「本轮无从核」不得读作「查无」。
 * ★ 点开一句话取自读者面三句，**一字不改**；并链到仓库该表 csv（GitHub blob 链接，与 r60-A 同族）。
 * ★ 「无记号不等于已核」：与记号同屏常驻——每个带记号之引文行内一句，另在人物时间线与编年页首各一句
 *   （含账本覆盖之数，跑时自 verify_marks／people／events 数出，不手写）。
 * 类名前缀 `vs-`；与 r60-A 之「职名系推」（`tn-`）二物，不相犯。 */
const VS_REPO_BASE = "https://github.com/QuinnyXu/chunqiu/blob/main/data/csv/";
const VS_SENTENCE = {
  "本轮无从核": "本轮无从核（材料不在手，不等于查无）",
  "未见": "未见（某物未曾目验）",
  "未核": "未核",
};
const VS_ORDER = ["本轮无从核", "未见", "未核"];
const VS_CLASS = { "本轮无从核": "vs-nocheck", "未见": "vs-unseen", "未核": "vs-unchecked" };
const VS_NOT_VERIFIED = "无记号不等于已核";
let VS_IDX = null;   // Map: table + "\u0000" + row_id → 元数组
function vsIndex() {
  if (VS_IDX) return VS_IDX;
  VS_IDX = new Map();
  for (const e of (DATA.verify_marks || [])) {
    const k = e.table + "\u0000" + e.row_id;
    if (!VS_IDX.has(k)) VS_IDX.set(k, []);
    VS_IDX.get(k).push(e);
  }
  return VS_IDX;
}
/* 某一行之触发态：Map<态名, 元[]>，按 VS_ORDER 之序；negated 之条不入 */
function vsStatesOf(table, rowId, col) {
  const out = new Map();
  for (const e of (vsIndex().get(table + "\u0000" + rowId) || [])) {
    if (col && e.col !== col) continue;   // 记号只属其 col 所指之栏（裁二百〇三）
    for (const st of (e.status || [])) {
      if (st.negated || !VS_SENTENCE[st.name]) continue;
      if (!out.has(st.name)) out.set(st.name, []);
      if (!out.get(st.name).includes(e)) out.get(st.name).push(e);
    }
  }
  return new Map(VS_ORDER.filter(n => out.has(n)).map(n => [n, out.get(n)]));
}
/* 一枚记号：原生 details/summary（键盘可达、零脚本），点开一句话＋仓库链接 */
function vsMarkNode(table, rowId, name, entries) {
  const d = document.createElement("details");
  d.className = "vs-mark " + VS_CLASS[name];
  d.dataset.vsState = name;
  const sm = document.createElement("summary");
  sm.textContent = name;
  sm.title = VS_SENTENCE[name];
  d.appendChild(sm);
  const pop = document.createElement("div");
  pop.className = "vs-pop";
  const s = document.createElement("p");
  s.className = "vs-sent";
  s.textContent = VS_SENTENCE[name];
  pop.appendChild(s);
  for (const e of entries) {
    const w = document.createElement("p");
    w.className = "vs-where";
    w.appendChild(document.createTextNode("本条之据：" + e.table + " 表 " + e.row_id + " 行 · " + e.col + " 栏原文第 " + e.offset + " 字处　"));
    const a = document.createElement("a");
    a.href = VS_REPO_BASE + e.table + ".csv";
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = "在仓库中查看 data/csv/" + e.table + ".csv →";
    w.appendChild(a);
    pop.appendChild(w);
  }
  d.appendChild(pop);
  return d;
}
/* 记号行（裁二百〇三）：记号之主语是「那一句」——带 col 与 offset，挂在其 col 所指之文之旁，
 * 不入人卡之头、不入事卡之头。五栏：passages.modern_note／sources.notes／places.coord_basis／
 * events.summary／people.notes。无触发态则返回 null（已核者、negated 者、账本未涉者皆无）。
 * opts.ledger：本屏无页首常驻句者（资料库详情、地点抽屉、并观交会卡），记号行之后另缀账本句。 */
function vsFieldRow(table, rowId, col, opts) {
  const states = vsStatesOf(table, rowId, col);
  if (!states.size) return null;
  const row = document.createElement("div");
  row.className = "vs-row";
  row.dataset.vsTable = table;
  row.dataset.vsRow = rowId;
  row.dataset.vsCol = col;
  if (table === "passages") row.dataset.vsPassage = rowId;
  for (const [name, entries] of states) row.appendChild(vsMarkNode(table, rowId, name, entries));
  const foot = document.createElement("span");
  foot.className = "vs-foot";
  foot.textContent = VS_NOT_VERIFIED + "。";
  row.appendChild(foot);
  if (opts && opts.ledger) {
    const wrap = document.createElement("div");
    wrap.className = "vs-field";
    wrap.appendChild(row);
    const n = document.createElement("p");
    n.className = "vs-ledger-note";
    n.textContent = vsLedgerText();
    wrap.appendChild(n);
    return wrap;
  }
  return row;
}
const vsPassageRow = (q) => vsFieldRow("passages", q.id, "modern_note");
/* 账本覆盖之数：人物＝verify_marks 中 table=people 之不同 row_id；事件＝table=events 之不同 row_id
 * 并 table=passages 之引文所属 event_id（直连，不纳 sources／places）。分母取 people.json／events.json 行数。 */
function vsCoverage() {
  const ppl = new Set(), evs = new Set();
  const evOf = new Map((DATA.passages || []).map(q => [q.id, q.event_id]));
  for (const e of (DATA.verify_marks || [])) {
    if (e.table === "people") ppl.add(e.row_id);
    else if (e.table === "events") evs.add(e.row_id);
    else if (e.table === "passages" && evOf.get(e.row_id)) evs.add(evOf.get(e.row_id));
  }
  const srcs = new Set(), plcs = new Set();
  for (const e of (DATA.verify_marks || [])) {
    if (e.table === "sources") srcs.add(e.row_id);
    else if (e.table === "places") plcs.add(e.row_id);
  }
  return { people: ppl.size, nPeople: DATA.people.length, events: evs.size, nEvents: DATA.events.length,
           sources: srcs.size, nSources: DATA.sources.length, places: plcs.size, nPlaces: DATA.places.length };
}
function vsLedgerText() {
  const c = vsCoverage();
  const day = ((DATA.meta && DATA.meta.generated_at) || "").slice(0, 10);
  /* 人物一面今无记号（裁二百〇四 四③）：其注文（people.notes）只在无小传（short_bio）时才显，
   * 而带记号之人俱有小传。「四」不手写——跑时数带记号之人，并核其是否皆有小传；
   * 若某日有带记号而无小传者，则不书此语（该语将不实），由验（vision_r60b）当场红。 */
  const marked = new Set();
  for (const e of (DATA.verify_marks || [])) {
    if (e.table === "people" && e.status.some(s => !s.negated && VS_SENTENCE[s.name])) marked.add(e.row_id);
  }
  const allBio = [...marked].every(id => PEOPLE[id] && PEOPLE[id].short_bio);
  const pplNote = (marked.size && allBio)
    ? "（人物一面今无记号：其注文只在无小传时才显，而带记号之 " + marked.size + " 人俱有小传；其状见于其事与其引文。）"
    : "";
  return VS_NOT_VERIFIED + "。核对账本现覆盖人物 " + c.people + "／" + c.nPeople + "、事件 " + c.events + "／" + c.nEvents +
    "、来源文献 " + c.sources + "／" + c.nSources + "、地点 " + c.places + "／" + c.nPlaces +
    (day ? "（数据生成于 " + day + "）" : "") + pplNote +
    "；记号只标账本中记为「本轮无从核」「未见」「未核」者，其余——含账本未涉及的——并不因没有记号而即是已核。";
}
function vsFillLedgerNotes() {
  document.querySelectorAll(".vs-ledger-note").forEach(el => { el.textContent = vsLedgerText(); });
}

/* 引文块：分层徽标（r13）＋编者层标（r21）＋出处脚注，一字不改地沿用时间线旧渲染 */
function eventQuotesFrag(evt) {
  const frag = document.createDocumentFragment();
  for (const q of DATA.passages.filter(p => p.event_id === evt.id)) {
    const bq = document.createElement("blockquote");
    // 引文分层徽标（r13）：原文＝经传骨架（无徽标）；其余各层给专属色徽标——
    // 经义异闻（公羊/穀梁传注异说）、后出叙事（史记等晚出戏剧化）、诗歌（诗经舆论层）、
    // 出土文献（J 层，清华简等，r32 新立）、言论、评论。
    const layer = QLAYER_CLASS[q.quote_type] || "";
    const { caveat, rest } = splitCaveat(q.modern_note);
    bq.className = "quote" + (layer ? " " + layer : "") + (caveat ? " has-caveat" : "");
    bq.dataset.qid = q.id;
    if (q.quote_type && q.quote_type !== "原文") {
      const tag = document.createElement("span");
      tag.className = "q-layer";
      tag.textContent = q.quote_type;
      bq.appendChild(tag);
    }
    // 编者层标：置于原文之前（读到话术之前先见其分层处置），文字取自 modern_note 首段【…】
    if (caveat) {
      const cv = document.createElement("p");
      cv.className = "q-caveat";
      cv.setAttribute("role", "note");
      /* r51 ⚑H：注文里的 `**…**` 在此成粗体（mdBoldFrag，不经 innerHTML）。
       * 判域所用的 `caveat` 原串**一字不动**——通行字视图的限域判据
       * （quoteTextNode 内 caveat.indexOf(DIPLO_SCOPE_MARK)）读的仍是它，
       * 本改只改「这串字怎么落到屏上」，不改「这串字是什么」。
       * 〔r53 扩：改走 `mdInlineFrag`，反引号同施（裁四十一②「两种记法一并治」）。
       *   限域判据仍读 `caveat` **原串**，与 r51 之理由同一条，一字未动。〕 */
      cv.appendChild(mdInlineFrag(caveat));
      bq.appendChild(cv);
    }
    /* 引文正文：在转换域者默认呈通行字，可换段带虚点下划线示「此处经整理本回改」；
     * 鼠标悬停单段即就地见其释文原貌（外加一层 title 浮字）；触屏、键盘、读屏三路
     * 一律走整段切换钮——它也是「原貌可选可复制」这条承诺的唯一落点。
     * 不在域者一字不改、DOM 与旧版全等——本改动对全库其余 438 行引文是零影响。 */
    const { p: qp, swappable } = quoteTextNode(q, caveat);
    if (swappable) {
      /* 切换钮置于正文之前、右对齐：控件紧邻其所控之物，读者一眼知这行字有两副面孔。
       * aria-pressed 而非 aria-expanded——这是「换一副面孔」的开关，不是展开更多内容。 */
      const bar = document.createElement("div");
      bar.className = "q-viewbar";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "q-diplo-toggle";
      btn.setAttribute("aria-pressed", "false");
      btn.textContent = "释文原貌";
      /* 可读之名写死在 aria-label 上，不随按钮字面变——按钮字面是「切过去看什么」，
       * 无障碍名要答的却是「这个开关管什么」，二者混用会让读屏者在两个状态里听见
       * 两个像是不同控件的名字。按下与否交给 aria-pressed 报，那才是它的活。 */
      btn.setAttribute("aria-label", "释文原貌视图（整理本括注式，含重文符「＝」）");
      btn.title = "切换释文原貌（整理本括注式，含重文符「＝」）；切到原貌后可直接选中复制";
      btn.addEventListener("click", () => {
        const on = bq.classList.toggle("show-diplo");
        btn.setAttribute("aria-pressed", on ? "true" : "false");
        btn.textContent = on ? "通行字" : "释文原貌";
      });
      bar.appendChild(btn);
      bq.appendChild(bar);
    }
    bq.appendChild(qp);
    const ft = document.createElement("footer");
    const src = SOURCES[q.source_id];
    // 类型已进徽标、层标已前置，脚注不再重复
    /* r51 ⚑H：只有 `rest`（modern_note 去层标之余段）走 mdBoldFrag——
     * 源题与「—— 」「 · 」两个分隔符照旧是写死的文字，不入 markdown 之域：
     * 书名号里若哪天出现星号，那是书名的一部分，不是编者的强调。
     * 无成对星号者走旧路一句赋值，文本节点仍是**一个**，DOM 与旧版全等（零影响之证见 QA §三）。
     * 〔r53 扩：判据由「有成对星号」扩为「**有二记法之任一**」（`mdInlineMarks`），渲走 `mdInlineFrag`。
     *   源题与两个分隔符仍是写死之文字，不入 markdown 之域——反引号亦然：书名号里若哪天出现
     *   反引号，那是书名的一部分。二记法俱无者仍走旧路一句赋值，**文本节点仍是一个**。〕 */
    const head = "—— " + (src ? src.title : q.source_id) + (rest ? " · " : "");
    const restMarks = rest ? mdInlineMarks(rest) : null;
    if (restMarks && (restMarks.stars.length || restMarks.code.length)) {
      ft.appendChild(document.createTextNode(head));
      ft.appendChild(mdInlineFrag(rest));
    } else {
      ft.textContent = head + rest;
    }
    bq.appendChild(ft);
    const vsRow = vsPassageRow(q);   // r60-B：其据之核对状态记号（已核者无）
    if (vsRow) bq.appendChild(vsRow);
    frag.appendChild(bq);
  }
  return frag;
}
function eventBodyNode(evt, opts) {
  const body = document.createElement("div");
  body.className = "event-body";
  body.appendChild(eventChipsNode(evt, opts));
  const sm = document.createElement("p");
  /* r53 ⚑H 扩施 `events.summary`（②款七栏之一，172 对星号／222 对反引号；裁二十九）：
   * 本栏共**三个落点**，此其一（事目卡摘要，人物时间线与编年两视图共用）；
   * 其二其三在 `cmpShowMeetings()`（并观交会弹卡），原走 `innerHTML`，已照 ④款改掉。 */
  sm.appendChild(mdInlineFrag(evt.summary || ""));
  sm.style.margin = "0";
  body.appendChild(sm);
  const vsSum = vsFieldRow("events", evt.id, "summary");   // r60-B 续：摘要一栏之记号，挂在摘要之旁（不入卡头）
  if (vsSum) body.appendChild(vsSum);
  /* 役之全文（r52 裁六②）：胶囊载首句者，其整串原值落此，一字不少。
   * 只人物视图出（`opts.personal`）——编年视图之卡本无 `evt.role`（`personEvents()` 方挂此栏），
   * 且编年已有「所系人物」一路交代事系何人，不在此重出。
   * 位次：事之摘要之后、所系人物之前——先读「此事为何」，再读「其人于此事任何角色、何以如此判」。 */
  if (opts && opts.personal && evt.role) {
    const rp = roleParts(evt.role);
    if (rp.clipped) {
      const rn = document.createElement("p");
      rn.className = "evt-role-note";
      const lab = document.createElement("span");
      lab.className = "evt-role-label";
      lab.textContent = "所任之役";
      rn.appendChild(lab);
      rn.appendChild(mdInlineFrag(rp.full));   /* r53 扩：二记法一并治 */
      body.appendChild(rn);
    }
  }
  if (opts && opts.people) body.appendChild(eventPeopleNode(evt));
  body.appendChild(eventQuotesFrag(evt));
  return body;
}
/* 挂链人物徽记签（r25，编年专用）：编年按年铺开、没有人物语境，故每张卡须自己交代「事系何人」，
 * 并由此把读者送回人物线——这也是编年与人物视图之间的往返通道。
 * 主角带徽记：国色制下徽记是个人身份的唯一色外锚点（design_notes §2.0/§2.5），签色取其国色；
 * 配角无徽记（本库只为主角作徽记），出名字即可，点开落其 ego 关系图。
 * presence 措辞守 §6/§7 从严口径：「相关」＝**史文无其在场明文**，作虚线空心签，
 * 一律不得写成或暗示「其人不在场」。 */
function eventPeopleNode(evt) {
  const wrap = document.createElement("div");
  wrap.className = "evt-people";
  const links = DATA.event_people.filter(l => l.event_id === evt.id && PEOPLE[l.person_id]);
  if (!links.length) return wrap;
  const lab = document.createElement("span");
  lab.className = "evt-people-label";
  lab.textContent = "所系人物";
  wrap.appendChild(lab);
  // 在场（亲至）在前、主角在前，其余按 id——与全站「排序须可复算」的口径一致，不靠数据行序（r61-U：「不在」与「相关」同居后）
  links.sort((a, b) =>
    ((!isPresent(a.presence)) - (!isPresent(b.presence))) ||
    (protoRank(a.person_id) - protoRank(b.person_id)) ||
    a.person_id.localeCompare(b.person_id));
  for (const l of links) {
    const p = PEOPLE[l.person_id];
    const meta = PROTAGONISTS.find(m => m.id === l.person_id);
    const pv = presenceOf(l.presence);
    const related = !isPresent(pv);   // r61-U：「相关」「不在」俱作虚签（v1.27 c 之样式），字各如实书
    const b = document.createElement("button");
    b.type = "button";
    b.className = "evt-person" + (meta ? " is-proto" : "") + (related ? " is-related" : "");
    b.dataset.pid = l.person_id;
    if (meta) {
      b.style.setProperty("--tag", meta.color || "var(--ochre)");
      const bd = document.createElement("span");
      bd.className = "ep-badge";
      bd.setAttribute("aria-hidden", "true");
      fetchSVG(meta.badge).then(t => { bd.innerHTML = t; });
      b.appendChild(bd);
    }
    const nm = document.createElement("span");
    nm.className = "ep-name";
    nm.textContent = p.name;
    b.appendChild(nm);
    const pr = document.createElement("small");
    pr.textContent = pv;
    b.appendChild(pr);
    b.title = p.name + (l.role_in_event ? " · " + l.role_in_event : "") +
      "（" + (PRESENCE_TIP[pv] || pv) + "）" +
      " —— 点开" + (hasPersonPage(l.person_id) ? "其时间线并定位此事" : "其关系图");   // r62-W 续命：留页之人同一级
    b.addEventListener("click", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();   // 勿连带切换所在 <details> 的开合
      goEventPerson(l.person_id, evt.id);
    });
    wrap.appendChild(b);
  }
  return wrap;
}

/* ---------- 屏2 时间线 ---------- */
function renderTimeline() {
  // 头部姓名行：完整形式（姓/氏/名/字可考部分）＋「姓氏有别」科普
  const nlBox = $("#timeline-nameline");
  nlBox.textContent = "";
  nlBox.hidden = true;
  const person = PEOPLE[state.person];
  if (person) {
    const nl = nameLineNode(person);
    if (nl) {
      while (nl.firstChild) nlBox.appendChild(nl.firstChild);
      nlBox.hidden = false;
    }
  }
  const events = personEvents(state.person);
  renderRuler(events);
  const list = $("#timeline-list");
  list.textContent = "";
  for (const evt of events) {
    const li = document.createElement("li");
    const det = document.createElement("details");
    const hasQuote = DATA.passages.some(pp => pp.event_id === evt.id);
    det.className = "event" + (evt.importance === 1 ? " major" : "") + (hasQuote ? " has-quote" : "");
    det.dataset.eid = evt.id;

    const sum = document.createElement("summary");
    const ico = document.createElement("span");
    ico.className = "cat-ico";
    ico.title = evt.category || "其他";
    fetchSVG(CAT_ICON[evt.category] || "qita").then(t => { ico.innerHTML = t; });
    sum.appendChild(ico);

    const when = document.createElement("span");
    when.className = "when";
    when.textContent = yearLabel(evt.year_bce);
    const small = document.createElement("small");
    small.textContent = [evt.lu_reign, evt.season_month].filter(Boolean).join(" · ");
    when.appendChild(small);
    sum.appendChild(when);

    const title = document.createElement("span");
    title.className = "evt-title";
    title.textContent = evt.title;
    sum.appendChild(title);

    if (evt.role) {
      /* r52：胶囊只载首句（逾 60 字者），全文落卡内 `p.evt-role-note`——
       * 判据与切法见 `roleParts()`；`**…**` 于此成粗体（⚑H 扩施，③④款）。
       * 不分者（591/694，含叔向全 9 行）走同一条路而 `clipped === false`，
       * `mdBoldFrag()` 对无星号之串返回**恰好一个文本节点**，DOM 与旧版 `textContent` 全等。
       * 〔r53 扩：改走 `mdInlineFrag`，反引号同施；「二记法俱无者返回恰好一个文本节点」之保证不变。
       *   ★ `" · 相关"`／`" · 不在"`（r61-U：取 presence 之值）是写死之文字、不含记法，接在 `rp.head` 之后不改其解析——
       *     `rp.head` 之末尾不可能留下未闭之记号（截点已避二类区间，见 `roleParts()`）。〕 */
      const rp = roleParts(evt.role);
      const role = document.createElement("span");
      role.className = "role-chip" + (rp.clipped ? " is-clipped" : "");
      role.appendChild(mdInlineFrag(rp.head + (isPresent(evt.presence) ? "" : " · " + presenceOf(evt.presence))));
      sum.appendChild(role);
    }
    // 可点暗示：右下角常驻「原文 ▾ / 详情 ▾」，展开转「收起 ▴」（文案由 CSS 依 has-quote/open 切换）
    const hint = document.createElement("span");
    hint.className = "evt-hint";
    hint.setAttribute("aria-hidden", "true");
    sum.appendChild(hint);
    det.appendChild(sum);

    // 人物视图：带 presence chip、不带挂链人物签（此页本就只讲这一个人）
    det.appendChild(eventBodyNode(evt, { personal: true }));
    li.appendChild(det);
    list.appendChild(li);
  }
  consumeTimelineSpot(list);
}
/* 搜索直达：展开目标事件并滚动定位（原文命中再定位到具体引文块） */
function consumeTimelineSpot(list) {
  if (!pendingSpot || (pendingSpot.type !== "event" && pendingSpot.type !== "quote")) return;
  const spot = pendingSpot;
  pendingSpot = null;
  const det = list.querySelector('details[data-eid="' + spot.eid + '"]');
  if (!det) return;
  det.open = true;
  const target = spot.type === "quote"
    ? det.querySelector('[data-qid="' + spot.qid + '"]') || det
    : det;
  det.classList.add("spotlight");
  setTimeout(() => det.classList.remove("spotlight"), 2400);
  spotScrollInto(target, det.querySelector("summary"));
}
/* 搜索直达的落点滚动（r25 顺带修正，实测见 delivery_vision_r25 §顺带修正）。
 * 现象：hash 导航（setHash → hashchange → render）之后，在**同一帧**内发起的程序化平滑滚动
 *   一次也不会执行——实测 scrollY 全程恒 0，即滚动动画根本没起步，而非中途被打断
 *   （对照：同一份代码在无 hash 导航时手动触发，scrollY 从 5 一路涨到 18806，完全正常）。
 *   成因是导航自身的「滚动到片段/回顶」与我们的程序化滚动撞在同一帧，后者被吞掉。
 * 后果：搜「乡校」直达 E195，卡片确实展开了、spotlight 也确实闪了，但它停在 y=1034——
 *   视口只有 900，读者看到的仍是页顶。**DOM 状态对 ≠ 读者看得见**（见 design_notes §7.3）。
 * 影响面：自 r11 起既有，非本轮引入；未被发现是因为过去的断言只查 open/类名，一条都不查像素。
 * 修法：让出一帧再滚（双 rAF）。回归门见 tools/qa/vision_r24a.js §12，退回单 rAF 即全红。 */
function spotScrollInto(target, focusEl) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    target.scrollIntoView({ block: "center", behavior: "smooth" });
    if (focusEl) focusEl.focus({ preventScroll: true });
  }));
}
function addChip(parent, text, extra) {
  const c = document.createElement("span");
  c.className = "chip" + (extra ? " " + extra : "");
  c.textContent = text;
  parent.appendChild(c);
}

function renderRuler(events) {
  const box = $("#ruler");
  box.textContent = "";
  if (!events.length) return;
  const years = events.map(e => e.year_bce).filter(y => y != null);
  const min = Math.min(...years), max = Math.max(...years);
  const lo = Math.floor(min / 10) * 10, hi = Math.ceil(max / 10) * 10;
  const W = 1000, H = 48, PAD = 30;
  const x = (y) => PAD + (y - lo) / Math.max(hi - lo, 1) * (W - PAD * 2);
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 " + W + " " + H);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "年份刻度尺：" + yearLabel(min) + " 至 " + yearLabel(max));
  const axis = document.createElementNS(NS, "line");
  axis.setAttribute("x1", PAD); axis.setAttribute("x2", W - PAD);
  axis.setAttribute("y1", 24); axis.setAttribute("y2", 24);
  axis.setAttribute("stroke", "#DCD2BC"); axis.setAttribute("stroke-width", "2");
  svg.appendChild(axis);
  for (let y = lo; y <= hi; y += 10) {
    const t = document.createElementNS(NS, "line");
    t.setAttribute("x1", x(y)); t.setAttribute("x2", x(y));
    t.setAttribute("y1", 18); t.setAttribute("y2", 30);
    t.setAttribute("stroke", "#B8AC90");
    svg.appendChild(t);
    const lbl = document.createElementNS(NS, "text");
    lbl.setAttribute("x", x(y)); lbl.setAttribute("y", 44);
    lbl.setAttribute("text-anchor", "middle");
    lbl.setAttribute("font-size", "11");
    lbl.setAttribute("fill", "#7A7166");
    lbl.textContent = yearLabel(y);
    svg.appendChild(lbl);
  }
  const theme = getComputedStyle(document.documentElement).getPropertyValue("--theme").trim();
  for (const e of events) {
    const dot = document.createElementNS(NS, "circle");
    dot.setAttribute("cx", x(e.year_bce)); dot.setAttribute("cy", 24);
    dot.setAttribute("r", e.importance === 1 ? 5 : 3.2);
    dot.setAttribute("fill", e.importance === 1 ? theme : "#F4EDDF");
    dot.setAttribute("stroke", theme); dot.setAttribute("stroke-width", "1.6");
    const tip = document.createElementNS(NS, "title");
    tip.textContent = yearLabel(e.year_bce) + " " + e.title;
    dot.appendChild(tip);
    svg.appendChild(dot);
  }
  box.appendChild(svg);
}

/* ---------- 屏7 编年（r25）：全库事件按年铺开的大事年表 ----------
 * 立此视图的根由：在此之前「事件只经主角时间线呈现」，故凡无主角挂链的事件
 * （如 E205 齐太史书「崔杼弑其君」、E206 弭兵之会）在全站三条通路上全部关闭——
 * r24a 走查实测并上报，领队裁定甲案：**全库事件从此人人可达**。编年即其落点。
 *
 * 本视图完全数据驱动：事件、年份、鲁君纪年、分类、地望、引文、挂链人物，一律读 site/data/*.json，
 * 代码里不写死任何一条史料；新事件入库即自动上表，前端不需再动一行（B2 合入后编年自动长大）。
 * 排序一律走全站同一个 evtCompare —— (year_bce, sort_key, id)，不另立口径。 */
const chronView = { states: new Set(), cats: new Set() };
const CHRON_NO_PLACE = "无地望";     // 事件无 place_id（编年之「无地望」＝无落点；地图「N 条事件无地望」以坐标计，一词二义，见 design_notes §6.15）
const CHRON_OTHER = "其他";          // 有地望，但其国未立国色家族
const CHRON_UNDET = "国属未定";      // 有其地而库中未书其国属（places.state 空，不论坐标）——r61-W，裁二百三十二
/* 事件的国色签：色取事件**地点所属国**（places.state）的国色，签文一律显示 state 字段原文。
 * places.state 存在复合写法（「齐鲁间」「晋/秦晋间」「周畿内」「申/楚」「郑/鲁」），
 * 故按字符序取首个可识别的国色家族名作**色键**——只用于着色与筛选归组，
 * 不改写、不简化、不替史料决定「这地究竟属谁」：签文照显原文，读者见「齐鲁间」即知其为边地。
 * 无地望者中性签；有地望而其国未立国色家族者（周/曹/邢/蔡/莒…）亦中性，但签文照显其国名——
 * 中性只表「本站未为其立色」，不表「不知其国」。
 *
 * r61-W（裁二百三十一 二1、裁二百三十二 取乙）：旧码以 `!raw` 一判，把「无其地」与「有其地而国属未书」
 * 并作「无地望」——夹谷（`L_JIAGU`，有坐标而 state 空，`E274`）遂被说成无地望，**此语是假的**。今分三类：
 *   ① 无 `place_id` →「无地望」（事不系于一地，或地望无考）；
 *   ② 有其地而 `state` 空（**不论坐标**）→「国属未定」——中性签，**不著任何一国之色、不归任何一国之组**；
 *      字取「国属未定」而不取「齐鲁间」「边地」之类：后者已是对其属之一种说法，而库中 state 之空正是「经传无属国之文」，
 *      签只说「未定」，不替史料作答（conventions 地望之例；`L_JIAGU.state` 照旧留空，不以数据迁就站）；
 *   ③ 余照旧书其国（含有其国而无坐标者，如连谷之楚、舒州之齐、随——编年之签答「属何国」，不答「能否落图」）。
 * 按国之筛：「国属未定」自成一组，居「其他」之后、「无地望」之前——它有其地（异于无地望），而无其国（异于其他）。 */
function chronStateOf(evt, pal) {
  const pl = evt.place_id ? PLACES[evt.place_id] : null;
  const raw = pl ? (pl.state || "") : "";
  if (!pl) return { key: null, group: CHRON_NO_PLACE, label: CHRON_NO_PLACE, color: null };
  if (!raw) return { key: null, group: CHRON_UNDET, label: CHRON_UNDET, color: null, undet: true };
  let key = null;
  for (const ch of raw) { if (STATE_FAMILY_VAR[ch]) { key = ch; break; } }
  return { key, group: key || CHRON_OTHER, label: raw,
           color: key ? (pal ? pal[key] : familyColor(key)) : null };
}
const chronFiltered = () => chronView.states.size > 0 || chronView.cats.size > 0;

/* 「全库 N 条／其中 M 条只此一处可见」之二数（r54-4 裁七十一 甲）——
 * ★ 编年页之自述（#chron-intro）与首页引言之第四行（.hl-chron）**同取此一处**。
 *   二处各算一遍，早晚分家：日后有人改了「只此一处可见」之谓词（如把「主角」换成别的口径），
 *   改一处而漏另一处，而这两个数在读者那里隔一屏即可对照——分家即当场自相矛盾。
 * 谓词：一事件若不系于任何 is_protagonist=1 之人（PROTAGONISTS），即「只此一处可见」——
 *   其在全站三条通路（人物时间线／地图／关系）上皆无入口，唯编年可达（见本屏首注 r25）。
 * 求法：event_people 一趟建「系于主角之事件」之集，再以 events 逐条问之——
 *   O(n+m)，不是逐事件重扫 event_people（694 行 × 265 事件）；其果与逐扫式逐条相同，
 *   走查门另自 site/data/*.json 独立复算一遍以证之（tools/qa/vision_r54.js §一）。 */
function chronCounts() {
  const linked = new Set();
  for (const l of DATA.event_people) if (isProto(l.person_id)) linked.add(l.event_id);
  return { total: DATA.events.length, orphan: DATA.events.filter(e => !linked.has(e.id)).length };
}

function renderChronicle() {
  const list = $("#chron-list");
  // 国色一次读入，避免每行各调一次 getComputedStyle（编年铺的是全库事件，逐行强制取样没有必要）
  const pal = Object.fromEntries(Object.keys(STATE_FAMILY_VAR).map(k => [k, familyColor(k)]));
  /* 搜索直达优先于筛选：落锚是导航动作，筛选是浏览态。若不清筛选，
   * 搜来的事件可能恰好被当前筛选挡在表外，读者只会看到一张空表。 */
  if (pendingSpot && pendingSpot.view === "chronicle") { chronView.states.clear(); chronView.cats.clear(); }
  const rows = DATA.events.slice().sort(evtCompare).map(e => ({ e, st: chronStateOf(e, pal) }));
  renderChronFilters(rows);
  const shown = rows.filter(r =>
    (!chronView.states.size || chronView.states.has(r.st.group)) &&
    (!chronView.cats.size || chronView.cats.has(r.e.category || CHRON_OTHER)));

  const t0 = (typeof performance !== "undefined" ? performance.now() : 0);
  list.textContent = "";
  const frag = document.createDocumentFragment();
  let prevYear = null;
  for (const r of shown) {
    frag.appendChild(chronRow(r, prevYear));
    prevYear = r.e.year_bce;
  }
  if (!shown.length) {   // 两组筛选取交集，可以筛空（如「陈 × 婚嫁」）；空表须自己说话，不留白屏
    const em = document.createElement("li");
    em.className = "chron-empty";
    em.textContent = "此组合下库中无事件——松开一两个条件试试。";
    frag.appendChild(em);
  }
  list.appendChild(frag);
  /* 规模实测留痕（r25 任务书「约 225 行直接渲染，无需虚拟滚动，请实测确认」）：
   * 直接渲染全部行、不做虚拟滚动，条目详情按需展开（chronEnsureBody）。
   * 实测数值由 tools/qa/vision_r24a.js §11 读此字段报数。 */
  list.dataset.renderMs = String(Math.round(((typeof performance !== "undefined" ? performance.now() : 0) - t0) * 100) / 100);
  list.dataset.rows = String(shown.length);

  /* r54-4：此数原在本处就地算一遍（逐事件重扫 event_people）；今改取 chronCounts()——
   * 首页引言第四行须报同一个数，二处各算即早晚分家。**其文一字未改，其数一字未变。** */
  const nOrphan = chronCounts().orphan;
  $("#chron-intro").textContent =
    "全库 " + rows.length + " 条事件按年铺开，同年之内依经传季月次第（sort_key）排列；" +
    "其中 " + nOrphan + " 条未系于任何主角，只此一处可见。点任一行，展开其出处、可靠度与所系人物。";
  $("#chron-status").textContent = chronFiltered()
    ? "筛选中：现列 " + shown.length + " / " + rows.length + " 条。"
    : "现列 " + shown.length + " 条（全库）。";
  consumeChronicleSpot(list);
}

function chronRow(r, prevYear) {
  const e = r.e;
  const li = document.createElement("li");
  const det = document.createElement("details");
  const hasQuote = DATA.passages.some(pp => pp.event_id === e.id);
  const sameYear = prevYear !== null && prevYear === e.year_bce;
  det.className = "event chron-row" + (e.importance === 1 ? " major" : "") +
                  (hasQuote ? " has-quote" : "") +
                  (sameYear ? " same-year" : (prevYear !== null ? " year-start" : ""));
  det.dataset.eid = e.id;
  det.dataset.year = String(e.year_bce);
  det.dataset.state = r.st.group;
  det.dataset.cat = e.category || CHRON_OTHER;

  const sum = document.createElement("summary");
  const ico = document.createElement("span");
  ico.className = "cat-ico";
  ico.title = e.category || CHRON_OTHER;
  fetchSVG(CAT_ICON[e.category] || "qita").then(t => { ico.innerHTML = t; });
  sum.appendChild(ico);

  const when = document.createElement("span");
  when.className = "when";
  when.textContent = yearLabel(e.year_bce);
  const small = document.createElement("small");
  small.textContent = [e.lu_reign, e.season_month].filter(Boolean).join(" · ");
  when.appendChild(small);
  sum.appendChild(when);

  const tag = document.createElement("span");
  tag.className = "chron-state" + (r.st.color ? "" : " is-neutral") + (r.st.undet ? " is-undet" : "");
  if (r.st.color) tag.style.setProperty("--tag", r.st.color);
  const dot = document.createElement("i");
  dot.setAttribute("aria-hidden", "true");
  tag.appendChild(dot);
  tag.appendChild(document.createTextNode(r.st.label));
  tag.title = r.st.group === CHRON_NO_PLACE
    ? "本条无地望（事不系于一地，或地望无考）"
    : r.st.undet
      ? "事发地「" + ((PLACES[e.place_id] || {}).ancient_name || e.place_id) + "」国属未定：库中未书其所属之国（经传无属国之文），故不著国色、不归任何一国"
      : "事发地属「" + r.st.label + "」" + (r.st.color ? "，签色即其国色" : "（该国未立国色，作中性签）");
  sum.appendChild(tag);

  const title = document.createElement("span");
  title.className = "evt-title";
  title.textContent = e.title;
  sum.appendChild(title);

  const hint = document.createElement("span");
  hint.className = "evt-hint";
  hint.setAttribute("aria-hidden", "true");
  sum.appendChild(hint);
  det.appendChild(sum);

  /* 详情按需构建：编年铺的是全库事件，若全量预建卡体（连同其下引文与人物签——二者合计数倍于行数），
   * 首屏要白白造出读者九成不会展开的 DOM。展开即建、幂等可重入（见 chronEnsureBody）。 */
  det.addEventListener("toggle", () => { if (det.open) chronEnsureBody(det); });
  li.appendChild(det);
  return li;
}
/* 幂等构建卡体（§7 体例二/三：DOM 可弃、用时重建，节点身份取自 data-eid 而非闭包记忆）。
 * 已有卡体即返回；节点若被换掉，下次展开照样自建，不存在「一定还在」的假定。 */
function chronEnsureBody(det) {
  if (det.querySelector(".event-body")) return;
  const evt = EVENTS[det.dataset.eid];
  if (!evt) return;
  det.appendChild(eventBodyNode(evt, { people: true }));
}

/* 轻筛选（一期从简，不做年段滑块）：按国、按分类各一组 chips，组内多选取并集、组间取交集。
 * 计数一律按全库算（非按当前筛选结果），使读者一眼见得全局分布，选中后也不会看到计数跳变。 */
function renderChronFilters(rows) {
  const mk = (host, label, items, sel) => {
    host.textContent = "";
    const lb = document.createElement("span");
    lb.className = "chron-flabel";
    lb.textContent = label;
    host.appendChild(lb);
    for (const it of items) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip chron-chip";
      b.dataset.key = it.key;
      b.setAttribute("aria-pressed", String(sel.has(it.key)));
      if (it.color) {
        b.style.setProperty("--tag", it.color);
        const d = document.createElement("i");
        d.className = "cc-dot";
        d.setAttribute("aria-hidden", "true");
        b.appendChild(d);
      }
      b.appendChild(document.createTextNode(it.key + " " + it.n));
      b.addEventListener("click", () => {
        if (sel.has(it.key)) sel.delete(it.key); else sel.add(it.key);
        renderChronicle();
      });
      host.appendChild(b);
    }
  };
  const pal = Object.fromEntries(Object.keys(STATE_FAMILY_VAR).map(k => [k, familyColor(k)]));
  const cnt = (fn) => rows.reduce((m, r) => { const k = fn(r); m[k] = (m[k] || 0) + 1; return m; }, {});
  const sc = cnt(r => r.st.group);
  const stateItems = [...Object.keys(STATE_FAMILY_VAR), CHRON_OTHER, CHRON_UNDET, CHRON_NO_PLACE]
    .filter(k => sc[k]).map(k => ({ key: k, n: sc[k], color: pal[k] || null }));
  const cc = cnt(r => r.e.category || CHRON_OTHER);
  const catItems = Object.keys(CAT_ICON).filter(k => cc[k]).map(k => ({ key: k, n: cc[k], color: null }));
  mk($("#chron-f-state"), "按国", stateItems, chronView.states);
  mk($("#chron-f-cat"), "按分类", catItems, chronView.cats);
  const clr = $("#chron-clear");
  clr.hidden = !chronFiltered();
}

/* 搜索直达编年：展开目标事件、落锚其年（同年诸条一并标出），原文命中再定位到具体引文块 */
function consumeChronicleSpot(list) {
  if (!pendingSpot || pendingSpot.view !== "chronicle") return;
  const spot = pendingSpot;
  pendingSpot = null;
  const det = list.querySelector('details[data-eid="' + spot.eid + '"]');
  if (!det) return;
  chronEnsureBody(det);
  det.open = true;
  const target = spot.type === "quote"
    ? det.querySelector('[data-qid="' + spot.qid + '"]') || det
    : det;
  det.classList.add("spotlight");
  setTimeout(() => det.classList.remove("spotlight"), 2400);
  // 落锚该年：同年诸行一并加锚标（同年多事时，一眼见其左右邻）
  const y = det.dataset.year;
  const sameYear = list.querySelectorAll('details[data-year="' + y + '"]');
  sameYear.forEach(d => d.classList.add("year-anchor"));
  const evt = EVENTS[spot.eid];
  $("#chron-status").textContent =
    "已落锚 " + yearLabel(+y) + (evt && evt.lu_reign ? " · " + evt.lu_reign : "") +
    "（该年 " + sameYear.length + " 条）。" + $("#chron-status").textContent;
  spotScrollInto(target, det.querySelector("summary"));
}

/* ---------- 屏3 地图 ---------- */
const mapState = {
  svg: null,          // 当前注入的地图 svg 节点
  mode: "fit",        // fit=活动范围 | full=全图
  fitBox: null,
  box: null,          // 当前 viewBox
  overlay: false,
  panDist: 0,
  pointers: new Map(),
  pinch: null,
  panStart: null,
};

function computeFitBox(points) {
  const FULL = { x: 0, y: 0, w: MAP_W, h: MAP_H };
  if (!points.length) return FULL;
  let minX = Math.min(...points.map(p => p[0])), maxX = Math.max(...points.map(p => p[0]));
  let minY = Math.min(...points.map(p => p[1])), maxY = Math.max(...points.map(p => p[1]));
  const mx = (maxX - minX) * 0.15 + 25, my = (maxY - minY) * 0.15 + 25;
  minX -= mx; maxX += mx; minY -= my; maxY += my;
  let w = maxX - minX, h = maxY - minY;
  const MIN_SPAN = 250;
  if (w < MIN_SPAN) { const c = (minX + maxX) / 2; w = MIN_SPAN; minX = c - w / 2; }
  if (h < MIN_SPAN * MAP_H / MAP_W) { const c = (minY + maxY) / 2; h = MIN_SPAN * MAP_H / MAP_W; minY = c - h / 2; }
  // 撑到全图纵横比，避免留边不均
  if (w / h > MAP_W / MAP_H) { const c = minY + h / 2; h = w * MAP_H / MAP_W; minY = c - h / 2; }
  else { const c = minX + w / 2; w = h * MAP_W / MAP_H; minX = c - w / 2; }
  w = Math.min(w, MAP_W); h = Math.min(h, MAP_H);
  minX = Math.max(0, Math.min(minX, MAP_W - w));
  minY = Math.max(0, Math.min(minY, MAP_H - h));
  return { x: minX, y: minY, w, h };
}

function applyView(box) {
  const svg = mapState.svg;
  if (!svg) return;
  mapState.box = box;
  svg.setAttribute("viewBox", box.x + " " + box.y + " " + box.w + " " + box.h);
  const s = box.w / MAP_W; // 缩放补偿：放大后点不变大、字不变大
  svg.querySelectorAll("[data-r]").forEach(el => {
    el.setAttribute("r", parseFloat(el.dataset.r) * Math.max(s, 0.25));
  });
  svg.querySelectorAll("[data-fs]").forEach(el => {
    el.style.fontSize = (parseFloat(el.dataset.fs) * Math.max(s, 0.25)) + "px";
  });
}

function renderMap() {
  resetPlacePanel();
  // r62-W：并观只一级（裁二百四十八 三2）——留页之人之地图页不设「＋ 添加对照人物」（其面板所列俱一级，点之亦入不得并观）
  const cmpWrap = $("#btn-compare").closest(".cmp-pick-wrap");
  if (cmpWrap) cmpWrap.hidden = !isProto(state.person);
  const canvas = $("#map-canvas");
  canvas.innerHTML = baseMapText;
  mountCaption("single");   // 内嵌图框内的字幕条同为派生物（静态节点已移除，见 mountCaption 注释）
  // 注入后自验其契（裁九十九②）：旧码在此直取 svg 而后 `svg.querySelector("#layer-anchors")`，
  // 旧图无此 id 即 anchors 为 null、其后 append 抛错——坏而不声。今缺一即有声，并停手。
  const svg = mountBaseMap(canvas, "人物地图", BASE_MAP_NEEDS.single);
  mapState.svg = svg;
  if (!svg) return;   // 告已由 mountBaseMap 报出；下游 applyView 等皆自守 !svg，故此处只须停手
  const anchors = svg.querySelector("#layer-anchors");
  const NS = "http://www.w3.org/2000/svg";
  const theme = getComputedStyle(document.documentElement).getPropertyValue("--theme").trim();

  // 线宽不随缩放变粗
  svg.querySelectorAll("path, polyline, line, circle, ellipse").forEach(el => {
    el.setAttribute("vector-effect", "non-scaling-stroke");
  });
  // 底图标注参与缩放补偿
  svg.querySelectorAll("#layer-labels g").forEach(g => {
    g.dataset.fs = g.getAttribute("font-size") || "14";
    g.style.fontSize = g.dataset.fs + "px";
  });

  const events = personEvents(state.person);
  const related = new Map();
  for (const e of events) {
    if (!e.place_id) continue;
    if (!related.has(e.place_id)) related.set(e.place_id, { events: [], hasVisit: false, hasRelated: false });
    const slot = related.get(e.place_id);
    slot.events.push(e);
    if (isPresent(e.presence)) slot.hasVisit = true;              // r61-U：在场之谓词，「不在」不计到访
    else if (presenceOf(e.presence) === "相关") slot.hasRelated = true;
  }

  // 轨迹：仅亲至（r61-U：「相关」「不在」俱不入）；连续同地或同坐标聚合为一站（杜绝零长度段）
  const traj = [];
  for (const e of events) {
    if (!isPresent(e.presence)) continue;
    const pl = e.place_id ? PLACES[e.place_id] : null;
    if (!pl || pl.lat == null || pl.lng == null) continue;
    const [px, py] = project(pl.lng, pl.lat);
    const last = traj[traj.length - 1];
    if (last && (last.place.id === pl.id || Math.hypot(px - last.x, py - last.y) < 0.5)) {
      last.events.push(e);
      if (!last.placeNames.includes(pl.ancient_name)) last.placeNames.push(pl.ancient_name);
      continue;
    }
    traj.push({ place: pl, placeNames: [pl.ancient_name], x: px, y: py, events: [e] });
  }
  if (traj.length > 1) {
    const path = document.createElementNS(NS, "polyline");
    path.setAttribute("points", traj.map(t => t.x + "," + t.y).join(" "));
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", theme);
    path.setAttribute("stroke-width", "2");
    path.setAttribute("stroke-dasharray", "6 5");
    path.setAttribute("opacity", "0.75");
    path.setAttribute("class", "traj");
    path.setAttribute("vector-effect", "non-scaling-stroke");
    anchors.appendChild(path);
  }

  // 锚点
  const fitPoints = [];
  for (const pl of DATA.places) {
    if (pl.lat == null || pl.lng == null) continue;
    const [px, py] = project(pl.lng, pl.lat);
    const slot = related.get(pl.id);
    if (slot) fitPoints.push([px, py]);
    const g = document.createElementNS(NS, "g");
    g.setAttribute("class", "anchor");
    g.setAttribute("tabindex", "0");
    g.setAttribute("role", "button");
    g.dataset.place = pl.id;
    const dot = document.createElementNS(NS, "circle");
    dot.setAttribute("class", "dot");
    dot.setAttribute("cx", px); dot.setAttribute("cy", py);
    dot.setAttribute("vector-effect", "non-scaling-stroke");
    let baseR;
    if (slot && slot.hasVisit) {
      baseR = slot.events.some(e => e.importance === 1) ? 7 : 5.5;
      dot.setAttribute("fill", theme);
      dot.setAttribute("stroke", "#F4EDDF");
      dot.setAttribute("stroke-width", "1.6");
      g.setAttribute("aria-label", pl.ancient_name + "（亲至地点）");
    } else if (slot) {
      baseR = 5.5;
      dot.setAttribute("fill", "#F4EDDF");
      dot.setAttribute("stroke", theme);
      dot.setAttribute("stroke-width", "2.2");
      // presence 措辞分寸（r21）：「相关」＝史文无其在场明文，非「史文书其不在场」，不得写成断言
      // r61-U：其地所系俱为「不在」者（无一「相关」），如实书史文正面明书其不在
      g.setAttribute("aria-label", pl.ancient_name + (slot.hasRelated
        ? "（相关地点，史文无其在场明文）"
        : "（史文正面明书其不在之地）"));
    } else {
      baseR = 3.5;
      dot.setAttribute("fill", "#F4EDDF");
      dot.setAttribute("stroke", "#8A8072");
      dot.setAttribute("stroke-width", "1.2");
      g.setAttribute("opacity", "0.65");
      g.setAttribute("aria-label", pl.ancient_name);
    }
    dot.dataset.r = baseR;
    dot.setAttribute("r", baseR);
    g.appendChild(dot);
    if (slot) {
      const label = document.createElementNS(NS, "text");
      label.setAttribute("x", px + 9); label.setAttribute("y", py + 4);
      label.dataset.fs = 13;
      label.textContent = pl.ancient_name;
      g.appendChild(label);
    }
    const open = () => {
      if (mapState.panDist > 6) return; // 拖移后误触不算点击
      if (player.raf) return; // 播放期间不展开卡片/抽屉，画面聚焦地图；暂停或播完后恢复
      showPlace(pl, slot ? slot.events : []);
    };
    g.addEventListener("click", open);
    g.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); open(); }
    });
    anchors.appendChild(g);
  }

  // 轨迹序号
  traj.forEach((t, i) => {
    const n = document.createElementNS(NS, "text");
    n.setAttribute("x", t.x - 12); n.setAttribute("y", t.y - 8);
    n.dataset.fs = 10;
    n.setAttribute("fill", theme);
    n.setAttribute("class", "traj");
    n.textContent = String(i + 1);
    anchors.appendChild(n);
  });

  // 未定位地点侧栏
  const noCoord = [...related.keys()]
    .map(id => PLACES[id])
    .filter(pl => pl && (pl.lat == null || pl.lng == null));
  $("#nocoord-panel").hidden = noCoord.length === 0;
  const nl = $("#nocoord-list");
  nl.textContent = "";
  for (const pl of noCoord) {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = pl.ancient_name + "（" + (pl.modern_location || "地望不详") + "）";
    b.addEventListener("click", () => showPlace(pl, related.get(pl.id).events));
    li.appendChild(b);
    nl.appendChild(li);
  }

  // 无地望事件计数
  const noGeo = events.filter(e => {
    const pl = e.place_id ? PLACES[e.place_id] : null;
    return !pl || pl.lat == null || pl.lng == null;
  });
  const ngBox = $("#map-nogeo");
  ngBox.hidden = noGeo.length === 0;
  ngBox.open = false;
  $("#map-nogeo-summary").textContent = noGeo.length + " 条事件无地望，未入轨迹";
  ngBox.title = noGeo.map(e => yearLabel(e.year_bce) + " " + e.title).join("；");
  const ngList = $("#map-nogeo-list");
  ngList.textContent = "";
  for (const e of noGeo) {
    const li = document.createElement("li");
    li.textContent = yearLabel(e.year_bce) + " " + e.title;
    ngList.appendChild(li);
  }

  // 取景
  mapState.fitBox = computeFitBox(fitPoints);
  mapState.fitEmpty = fitPoints.length === 0;   // r62-L：无一可落图之地，「活动范围」无从说起（computeFitBox 已退全图）
  applyView(mapState.mode === "fit" ? mapState.fitBox : { x: 0, y: 0, w: MAP_W, h: MAP_H });
  updateScopeBtn();

  /* 状态行：轨迹句 ＋（若另有「相关」落点）一句补注，令「史文所系之地」与「亲至可考之地」同行可分。
   * 相关落点数＝有事件、无任一亲至、且有坐标的地点数（与锚点空心口径一致）。 */
  let relOnly = 0, absOnly = 0;   // r61-U：空心之地分「相关」与纯「不在」二类，各书其句
  for (const [pid, slot] of related) {
    const pl = PLACES[pid];
    if (!slot.hasVisit && pl && pl.lat != null && pl.lng != null) { if (slot.hasRelated) relOnly++; else absOnly++; }
  }
  $("#map-status").textContent = (traj.length >= 2
    ? "亲至轨迹共 " + traj.length + " 站，" + yearLabel(traj[0].events[0].year_bce) + " 起。"
    : traj.length === 1
      ? "亲至可考一地：" + traj[0].placeNames.join("、") + "。"
      : "该人物暂无可落图的亲至地点。") + (relOnly ? RELATED_PLACE_NOTE(relOnly) : "") +
    (absOnly ? ABSENT_PLACE_NOTE(absOnly) : "");
  const btn = $("#btn-play");
  setPlayDegrade("single", traj.length < 2); // 落点<2：播放按钮替换为静态降级说明
  btn.onclick = () => toggleSinglePlay(traj, anchors, theme);

  $("#btn-scope").onclick = () => {
    if (mapState.fitEmpty) return;   // r62-L：无可落图之地，不可切（钮亦 disabled）
    mapState.mode = mapState.mode === "fit" ? "full" : "fit";
    applyView(mapState.mode === "fit" ? mapState.fitBox : { x: 0, y: 0, w: MAP_W, h: MAP_H });
    updateScopeBtn();
  };
  $("#btn-zoom").onclick = openOverlay;

  bindPanZoom(svg);

  const disBtn = $("#btn-disclaimer");
  const pop = $("#disclaimer-pop");
  pop.hidden = true;
  disBtn.setAttribute("aria-expanded", "false");
  disBtn.onclick = () => {
    pop.hidden = !pop.hidden;
    disBtn.setAttribute("aria-expanded", String(!pop.hidden));
  };

  // 搜索直达：打开目标地点详情并保证锚点入镜（活动范围外则切全图视野）
  if (pendingSpot && pendingSpot.type === "place") {
    const pl = PLACES[pendingSpot.placeId];
    pendingSpot = null;
    if (pl) {
      if (pl.lat != null && pl.lng != null) {
        const [px, py] = project(pl.lng, pl.lat);
        const b = mapState.box;
        if (b && (px < b.x || px > b.x + b.w || py < b.y || py > b.y + b.h)) {
          mapState.mode = "full";
          applyView({ x: 0, y: 0, w: MAP_W, h: MAP_H });
          updateScopeBtn();
        }
      }
      const slot = related.get(pl.id);
      showPlace(pl, slot ? slot.events : []);
    }
  }
}
/* 「视野」钮之文与可切（单人图）。
 * r62-L（裁二百三十九 三）：fit 之点为空者（其人无一可落图之地，如庄姜、宣姜），图本即全图，
 * 旧码仍依 mode 书「视野：活动范围」——钮所言不实。今：点空者钮书「视野：全图」、disabled、title 明其由；有点者一切照旧。
 * ★ 有点者不加 title 属性（removeAttribute，不设空串），以免无故改其 DOM。 */
const SCOPE_EMPTY_TIP = "无可落图之地，只示全图";
function updateScopeBtn() {
  const b = $("#btn-scope");
  if (mapState.fitEmpty) {
    b.textContent = "视野：全图";
    b.disabled = true;
    b.title = SCOPE_EMPTY_TIP;
    b.setAttribute("aria-pressed", "false");
    return;
  }
  b.disabled = false;
  b.removeAttribute("title");
  b.textContent = mapState.mode === "fit" ? "视野：活动范围" : "视野：全图";
  b.setAttribute("aria-pressed", String(mapState.mode === "fit"));
}
/* 交会图之「视野」钮（#cmp-scope），同上之则：甲乙俱无可落图之点、亦无交会落点者，钮书「视野：全图」、disabled */
function cmpUpdateScope() {
  const b = $("#cmp-scope");
  if (!b) return;
  if (cmp.fitEmpty) {
    b.textContent = "视野：全图";
    b.disabled = true;
    b.title = SCOPE_EMPTY_TIP;
    return;
  }
  b.disabled = false;
  b.removeAttribute("title");
  b.textContent = cmp.mode === "fit" ? "视野：活动范围" : "视野：全图";
}

/* ---------- 地点详情：内嵌态（含窄屏）走地图下方文档流卡片 / 仅全屏态走底部抽屉 ----------
 * 窄屏内嵌视图曾用 fixed 抽屉，与页面缩放冲突（只露一角），round6 回归文档流卡片。 */
const drawer = { open: false, lastFocus: null, dragY: null };
function useDrawer() {
  return mapState.overlay;
}
function showPlace(pl, evts) {
  const title = pl.ancient_name + (pl.state ? "（" + pl.state + "）" : "");
  const content = buildPlaceContent(pl, evts);
  markSelectedAnchor(pl.id);
  if (useDrawer()) {
    openDrawer(title, content);
    if (pl.lat != null && pl.lng != null) {
      const [px, py] = project(pl.lng, pl.lat);
      ensureVisiblePoint(px, py);
    }
  } else {
    const panel = $("#place-panel");
    panel.textContent = "";
    const h3 = document.createElement("h3");
    h3.textContent = title;
    panel.appendChild(h3);
    panel.appendChild(content);
    // 窄屏内嵌视图：卡片位于地图下方，轻滚使其进入视野（block:nearest 只做最小滚动，
    // 不与用户的页面缩放状态冲突；地图与选中点尽量保持可见）
    if (window.matchMedia("(max-width: 680px)").matches) {
      panel.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }
}
function resetPlacePanel() {
  const panel = $("#place-panel");
  panel.textContent = "";
  const h3 = document.createElement("h3");
  h3.textContent = "地点详情";
  panel.appendChild(h3);
  const p = document.createElement("p");
  p.className = "map-status";
  p.textContent = "点地图上任一地点，看古名、今地与相关事件。";
  panel.appendChild(p);
}
function markSelectedAnchor(placeId) {
  document.querySelectorAll(".anchor.selected").forEach(g => g.classList.remove("selected"));
  const g = document.querySelector('.anchor[data-place="' + placeId + '"]');
  if (g) g.classList.add("selected");
}
function clearAnchorSelection() {
  document.querySelectorAll(".anchor.selected").forEach(g => g.classList.remove("selected"));
}
function ensureVisiblePoint(px, py) {
  const b = mapState.box;
  if (!b) return;
  // 抽屉约占视口下方45%，把选中点收进上半可见区
  if (py > b.y + b.h * 0.5 || py < b.y + b.h * 0.06) {
    const ny = Math.max(0, Math.min(py - b.h * 0.28, MAP_H - b.h));
    applyView({ x: b.x, y: ny, w: b.w, h: b.h });
  }
}
function openDrawer(title, contentNode) {
  const d = $("#place-drawer"), bd = $("#drawer-backdrop");
  $("#drawer-title").textContent = title;
  const c = $("#drawer-content");
  c.textContent = "";
  c.appendChild(contentNode);
  c.scrollTop = 0;
  if (!drawer.open) drawer.lastFocus = document.activeElement;
  bd.hidden = false;
  d.hidden = false;
  requestAnimationFrame(() => { d.classList.add("open"); bd.classList.add("open"); });
  drawer.open = true;
  drawerBackdropHole();
  $("#drawer-close").focus();
}
/* 幕之孔（r62-U-丙 乙段续，裁二百六十四 四）：关系全景放大查看之中开抽屉，其幕（z 58）本覆浮层（z 50）全屏，指针点浮层 ⟲ 实中幕——
 *   只收抽屉而 ⟲ 不行。⟲ 在浮层之叠层语境（#map-overlay，fixed＋z-index）之内，不能以 z-index 单升出幕之上，
 *   故令幕不覆浮层工具条：以 clip-path 于幕上开一孔（evenodd 之多边形，孔＝#overlay-rel-tools 之框外扩 2px），指针点 ⟲ 即中 ⟲，
 *   ⟲ 之处理一按即收抽屉、复视野、布局与点选。幕余处照旧（点之收抽屉）。开抽屉与视窗改尺寸时重求；无浮层工具条则去孔。
 *   PANO_SIM.HOLE＝false 即复旧层叠（门 vision_r62x3 §七 4 之反证）。 */
function drawerBackdropHole() {
  const bd = $("#drawer-backdrop");
  const t = drawer.open && PANO_SIM.HOLE ? document.querySelector("#map-overlay:not([hidden]) #overlay-rel-tools") : null;
  const r = t ? t.getBoundingClientRect() : null;
  if (!r || !r.width) { bd.style.clipPath = ""; return; }
  const L = (r.left - 2).toFixed(1) + "px", T = (r.top - 2).toFixed(1) + "px", R = (r.right + 2).toFixed(1) + "px", B = (r.bottom + 2).toFixed(1) + "px";
  bd.style.clipPath = "polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, " + L + " " + T + ", " + R + " " + T + ", " + R + " " + B + ", " + L + " " + B + ", " + L + " " + T + ")";
}
function closeDrawer() {
  if (!drawer.open) return;
  const d = $("#place-drawer"), bd = $("#drawer-backdrop");
  d.classList.remove("open");
  bd.classList.remove("open");
  drawer.open = false;
  setTimeout(() => {
    if (!drawer.open) { d.hidden = true; bd.hidden = true; }
  }, 250);
  clearAnchorSelection();
  if (drawer.lastFocus && drawer.lastFocus.isConnected) drawer.lastFocus.focus();
}
function buildPlaceContent(pl, evts) {
  const dl = document.createElement("dl");
  /* r53 ⚑H 扩施：本助手所渲之栏内含 `places.coord_basis`（628／550）与 `places.description`（116／173），
   * 故 `dd` 之文改经 `mdInlineFrag()` 一路（④款「不得各处另写解析」）。
   * ★ 其余三行（今地、地望确定性、坐标）之值**二记法俱零处**，经同一函数返回恰好一个文本节点，
   *   DOM 与旧版 `d.textContent = dd` 全等——故此处不必分流，一路即可，零影响有机械之证。
   * ★ `dt`（栏名）仍走 `textContent`：那是写死在代码里的界面文字，不是数据，不入 markdown 之域。 */
  const row = (dt, dd, vs) => {
    if (!dd) return;
    const t = document.createElement("dt"); t.textContent = dt;
    const d = document.createElement("dd"); d.appendChild(mdInlineFrag(dd));
    if (vs) d.appendChild(vs);   // r60-B 续：记号挂在其栏之文之旁（栏文不渲染则无从挂，不挂）
    dl.appendChild(t); dl.appendChild(d);
  };
  row("今地", pl.modern_location);
  row("地望确定性", pl.certainty);
  row("坐标", pl.lat != null ? pl.lat + ", " + pl.lng + "（" + (pl.coord_certainty || "?") + "）" : "未定位");
  row("坐标依据", pl.coord_basis, vsFieldRow("places", pl.id, "coord_basis", { ledger: true }));
  row("说明", pl.description);
  if (evts && evts.length) {
    const t = document.createElement("dt"); t.textContent = "相关事件";
    dl.appendChild(t);
    const ul = document.createElement("ul");
    for (const e of evts) {
      const li = document.createElement("li");
      li.textContent = yearLabel(e.year_bce) + " " + e.title + (isPresent(e.presence) ? "" : "（" + presenceOf(e.presence) + "）");
      ul.appendChild(li);
    }
    const d = document.createElement("dd"); d.appendChild(ul); dl.appendChild(d);
  }
  return dl;
}

/* ---------- 全屏查看：拖移 + 滚轮/双指缩放 ---------- */
function clampBox(b) {
  let w = Math.max(120, Math.min(b.w, MAP_W));
  let h = w * MAP_H / MAP_W;
  let x = Math.max(0, Math.min(b.x, MAP_W - w));
  let y = Math.max(0, Math.min(b.y, MAP_H - h));
  return { x, y, w, h };
}
function svgPoint(svg, clientX, clientY) {
  const rect = svg.getBoundingClientRect();
  const b = mapState.box;
  return [b.x + (clientX - rect.left) / rect.width * b.w,
          b.y + (clientY - rect.top) / rect.height * b.h];
}
function bindPanZoom(svg) {
  /* 指针捕获延迟到「确认拖移/捏合」才设置：pointerdown 即捕获会把桌面鼠标的 click
   * 重定向到 svg 本身，锚点 click 永不触发——即「桌面全屏点地点无反应」bug（r10 修复）。
   * 触屏的 click 由触摸序列合成、不受指针捕获影响，故此前仅手机端幸免。 */
  const capture = (id) => { try { svg.setPointerCapture(id); } catch { /* 指针已释放 */ } };
  svg.addEventListener("pointerdown", (e) => {
    if (!mapState.overlay) return;
    mapState.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    mapState.panDist = 0;
    if (mapState.pointers.size === 1) {
      mapState.panStart = { box: { ...mapState.box }, x: e.clientX, y: e.clientY };
      mapState.pinch = null;
    } else if (mapState.pointers.size === 2) {
      for (const id of mapState.pointers.keys()) capture(id); // 双指=明确的捏合意图
      const pts = [...mapState.pointers.values()];
      mapState.pinch = {
        box: { ...mapState.box },
        dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
        mid: svgPoint(svg, (pts[0].x + pts[1].x) / 2, (pts[0].y + pts[1].y) / 2),
      };
      mapState.panStart = null;
    }
  });
  svg.addEventListener("pointermove", (e) => {
    if (!mapState.overlay || !mapState.pointers.has(e.pointerId)) return;
    mapState.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    // 单指移动超过阈值＝确认拖移，此时才捕获指针（出画布仍可继续拖）
    if (mapState.panStart && !svg.hasPointerCapture(e.pointerId)) {
      const moved = Math.hypot(e.clientX - mapState.panStart.x, e.clientY - mapState.panStart.y);
      if (moved > 4) capture(e.pointerId);
    }
    const rect = svg.getBoundingClientRect();
    if (mapState.pointers.size === 2 && mapState.pinch) {
      const pts = [...mapState.pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (dist < 10) return;
      const k = mapState.pinch.dist / dist; // 捏合放大 → k<1
      let w = mapState.pinch.box.w * k;
      w = Math.max(120, Math.min(w, MAP_W));
      const h = w * MAP_H / MAP_W;
      const midClient = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      const x = mapState.pinch.mid[0] - (midClient.x - rect.left) / rect.width * w;
      const y = mapState.pinch.mid[1] - (midClient.y - rect.top) / rect.height * h;
      mapState.panDist = 99;
      applyView(clampBox({ x, y, w, h }));
    } else if (mapState.panStart) {
      const dx = e.clientX - mapState.panStart.x;
      const dy = e.clientY - mapState.panStart.y;
      mapState.panDist = Math.max(mapState.panDist, Math.hypot(dx, dy));
      const b = mapState.panStart.box;
      applyView(clampBox({
        x: b.x - dx / rect.width * b.w,
        y: b.y - dy / rect.height * b.h,
        w: b.w, h: b.h,
      }));
    }
  });
  const lift = (e) => {
    mapState.pointers.delete(e.pointerId);
    if (mapState.pointers.size < 2) mapState.pinch = null;
    if (mapState.pointers.size === 0) {
      mapState.panStart = null;
      setTimeout(() => { mapState.panDist = 0; }, 50);
    }
  };
  svg.addEventListener("pointerup", lift);
  svg.addEventListener("pointercancel", lift);
  svg.addEventListener("wheel", (e) => {
    if (!mapState.overlay) return;
    e.preventDefault();
    const k = e.deltaY < 0 ? 0.85 : 1 / 0.85;
    const b = mapState.box;
    let w = Math.max(120, Math.min(b.w * k, MAP_W));
    const h = w * MAP_H / MAP_W;
    const [sx, sy] = svgPoint(svg, e.clientX, e.clientY);
    const rect = svg.getBoundingClientRect();
    const x = sx - (e.clientX - rect.left) / rect.width * w;
    const y = sy - (e.clientY - rect.top) / rect.height * h;
    applyView(clampBox({ x, y, w, h }));
  }, { passive: false });
}
function openOverlay() {
  if (!mapState.svg) return;
  const overlay = $("#map-overlay");
  overlay.hidden = false;
  $("#map-overlay-body").appendChild(mapState.svg);
  mapState.overlay = true;
  mountCaption("single");  // 字幕条派生式重挂入全屏容器（须在 mapState.overlay 置位之后——容器由它派生）
  document.body.classList.add("no-scroll");
  mountOverlayControls("single");
  $("#btn-overlay-close").focus();
}
/* 全屏浮层播放悬浮控件（r17b 引入·r18 定稿为仅「播放/暂停」·r24a 移位左上·r24a-fix 改幂等重建）：
 * 单人/并观、桌面/手机四组合同用。播放/暂停委托主工具条按钮（复用其 onclick 闭包与播放状态）；
 * 文案由 setPlayBtnText 主/浮层同写，故全屏内外播放状态无缝双向同步（全屏中暂停→退出仍暂停；反之亦然）。
 *
 * 【为何每次重建而非静态单例】控件挂在 #map-overlay-body 内（r24a 移位所致），而浮层的三处入口
 *   ——openRelOverlay / closeRelOverlay / openCmpOverlay——都以 `body.textContent = ""` 清空容器再挂
 *   自己的内容，静态单例节点被连带销毁后永不回来：此后 `$("#overlay-controls")` 恒为 null，旧
 *   setupOverlayControls 的 `if (!box) return` 只是静默空转，于是单人全屏也一并没了控件，须整页刷新才复原
 *   （r24a 生产实测：单人全屏→并观全屏→单人全屏，控件消失）。同源于 r16「克隆体丢失事件绑定」一族问题
 *   （此处旧注误记为 r17b，r24a-fix2 收尾据 delivery_vision_r16 §根因① 与下方 openRelOverlay 注释订正为 r16）：
 *   凡跨浮层存活的节点/绑定都靠不住。断根之道是 DOM 可弃、状态派生——每次开浮层先清残留再新建，
 *   显隐与文案一律从主工具条按钮当场读出，不依赖任何跨浮层存活的节点。
 *   本条即 design_notes §7.1「同族三相」之相三（无重建路径），正解＝派生式重挂；改动本函数前请先读该节。 */
function mountOverlayControls(mode) {
  unmountOverlayControls();                    // 幂等：先清残留（含被 body 清空后遗留的引用），再重建
  const body = $("#map-overlay-body");
  if (!body) return null;
  const mainPlay = mode === "single" ? "#btn-play" : "#cmp-play";
  const mp = $(mainPlay);
  if (!mp || mp.disabled) return null;         // 无轨迹不可播则不建控件（等价于旧的 box.hidden）
  const box = document.createElement("div");
  box.className = "overlay-controls";
  box.id = "overlay-controls";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.id = "ov-play";
  btn.textContent = mp.textContent;            // 状态派生：开全屏即同步当前播放/暂停态
  btn.onclick = () => { const b = $(mainPlay); if (b) b.click(); }; // 委托：复用主按钮 onclick 闭包
  box.appendChild(btn);
  body.appendChild(box);                       // 末位挂载 → 叠于地图 svg 之上（另有 z-index:8 兜底）
  return box;
}
function unmountOverlayControls() {
  const box = $("#overlay-controls");
  if (box) box.remove();
}
function closeOverlay() {
  if (cmpZoom.active) { closeCmpOverlay(); return; }
  if (relZoom.active) { closeRelOverlay(); return; }
  if (!mapState.overlay) return;
  if (drawer.open) closeDrawer(); // 全屏关闭时一并收起底部抽屉，避免其孤悬
  const overlay = $("#map-overlay");
  overlay.hidden = true;
  document.body.classList.remove("no-scroll");
  unmountOverlayControls();
  if (mapState.svg) $("#map-canvas").appendChild(mapState.svg);
  mapState.overlay = false;
  mountCaption("single");  // 字幕条派生式重挂回内嵌图框（须在 mapState.overlay 清零之后）
  mapState.pointers.clear();
  mapState.pinch = null;
  mapState.panStart = null;
  applyView(mapState.mode === "fit" ? mapState.fitBox : { x: 0, y: 0, w: MAP_W, h: MAP_H });
}

/* ---------- 关系图「放大查看」：复用地图全屏浮层与手势机制（r13 起；r16 修复点边/点节点无反应＋手机取景过小）。
 * 关系图内嵌态为纯静态、不拦截页面滚动；细看时把当前图克隆入全屏浮层，拖移/滚轮/双指缩放皆与地图一致。
 * 克隆而非移动：内嵌图保持原位、其 recenter/看连线交互不受影响。
 * r16 两处修复见 openRelOverlay：①克隆丢失事件绑定→按 data-detail/data-node 在克隆体上重绑，
 * 且全屏内点边/点节点一律走底部抽屉（对齐地图全屏，而非内嵌右侧卡片）；②取景改 fit-to-container，
 * 按容器实测宽高定 viewBox 比例，竖屏 cover、横屏 contain，令手机进入全屏即明显放大。
 * 【规范】①即 design_notes §7.1「同族三相」的最早一例（绑定版）：cloneNode(true) 不复制 addEventListener
 *   注册的处理器，克隆体成哑元素；正解＝按身份（data-detail/data-node）派生式重绑，不指望绑定跨容器存活。 ---------- */
const relZoom = {
  active: false, svg: null, vbW: 0, vbH: 0, minFrac: 0.2, box: null, aspect: 0,
  pointers: new Map(), pinch: null, panStart: null, panDist: 0,
  mirror: null,   // r62-X3：全景之镜（内嵌元素 → 克隆元素），见 panoAttr；非全景或未开为 null
};
/* aspect＝取景盒的宽高比，进入全屏时按「浮层容器实测宽高」定死（fit-to-container），
 * 之后拖移/缩放全程沿用同一比例，使 viewBox 与容器等比、preserveAspectRatio meet 恰好填满、
 * 无上下留白——这是「手机全屏内容偏小」的取景侧修复关键（详见 relZoomInitView）。 */
function zClamp(box, vbW, vbH, minFrac, aspect) {
  aspect = aspect || (vbW / vbH);
  let w = Math.min(vbW, Math.max(vbW * minFrac, box.w));
  let h = w / aspect;
  if (h > vbH) { h = vbH; w = Math.min(vbW, h * aspect); } // 竖屏比例算出的高越界时以高为准回算
  const x = Math.max(0, Math.min(box.x, vbW - w));
  const y = Math.max(0, Math.min(box.y, vbH - h));
  return { x, y, w, h };
}
function zSvgPoint(svg, box, cx, cy) {
  const rect = svg.getBoundingClientRect();
  return [box.x + (cx - rect.left) / rect.width * box.w,
          box.y + (cy - rect.top) / rect.height * box.h];
}
/* 通用捏合/拖移/滚轮手势绑定：与地图 bindPanZoom 同逻辑，作用于任意带 viewBox 的 svg */
function bindZoomGesture(svg, Z) {
  const capture = (id) => { try { svg.setPointerCapture(id); } catch { /* 指针已释放 */ } };
  const apply = (box) => {
    Z.box = box;
    svg.setAttribute("viewBox", box.x + " " + box.y + " " + box.w + " " + box.h);
  };
  Z.apply = apply;
  svg.addEventListener("pointerdown", (e) => {
    if (!Z.active) return;
    Z.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    Z.panDist = 0;
    if (Z.pointers.size === 1) {
      Z.panStart = { box: { ...Z.box }, x: e.clientX, y: e.clientY };
      Z.pinch = null;
    } else if (Z.pointers.size === 2) {
      for (const id of Z.pointers.keys()) capture(id);
      const pts = [...Z.pointers.values()];
      Z.pinch = {
        box: { ...Z.box },
        dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
        mid: zSvgPoint(svg, Z.box, (pts[0].x + pts[1].x) / 2, (pts[0].y + pts[1].y) / 2),
      };
      Z.panStart = null;
    }
  });
  svg.addEventListener("pointermove", (e) => {
    if (!Z.active || !Z.pointers.has(e.pointerId)) return;
    Z.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (Z.panStart && !svg.hasPointerCapture(e.pointerId)) {
      if (Math.hypot(e.clientX - Z.panStart.x, e.clientY - Z.panStart.y) > 4) capture(e.pointerId);
    }
    const rect = svg.getBoundingClientRect();
    if (Z.pointers.size === 2 && Z.pinch) {
      const pts = [...Z.pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (dist < 10) return;
      const k = Z.pinch.dist / dist;
      const w = Math.max(Z.vbW * Z.minFrac, Math.min(Z.pinch.box.w * k, Z.vbW));
      const h = w / (Z.aspect || Z.vbW / Z.vbH);
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      const x = Z.pinch.mid[0] - (mid.x - rect.left) / rect.width * w;
      const y = Z.pinch.mid[1] - (mid.y - rect.top) / rect.height * h;
      Z.panDist = 99;
      apply(zClamp({ x, y, w, h }, Z.vbW, Z.vbH, Z.minFrac, Z.aspect));
    } else if (Z.panStart) {
      const dx = e.clientX - Z.panStart.x, dy = e.clientY - Z.panStart.y;
      Z.panDist = Math.max(Z.panDist, Math.hypot(dx, dy));
      const b = Z.panStart.box;
      apply(zClamp({ x: b.x - dx / rect.width * b.w, y: b.y - dy / rect.height * b.h, w: b.w, h: b.h },
        Z.vbW, Z.vbH, Z.minFrac, Z.aspect));
    }
  });
  const lift = (e) => {
    Z.pointers.delete(e.pointerId);
    if (Z.pointers.size < 2) Z.pinch = null;
    if (Z.pointers.size === 0) { Z.panStart = null; setTimeout(() => { Z.panDist = 0; }, 50); }
  };
  svg.addEventListener("pointerup", lift);
  svg.addEventListener("pointercancel", lift);
  svg.addEventListener("wheel", (e) => {
    if (!Z.active) return;
    e.preventDefault();
    const k = e.deltaY < 0 ? 0.85 : 1 / 0.85;
    const w = Math.max(Z.vbW * Z.minFrac, Math.min(Z.box.w * k, Z.vbW));
    const h = w / (Z.aspect || Z.vbW / Z.vbH);
    const [sx, sy] = zSvgPoint(svg, Z.box, e.clientX, e.clientY);
    const rect = svg.getBoundingClientRect();
    const x = sx - (e.clientX - rect.left) / rect.width * w;
    const y = sy - (e.clientY - rect.top) / rect.height * h;
    apply(zClamp({ x, y, w, h }, Z.vbW, Z.vbH, Z.minFrac, Z.aspect));
  }, { passive: false });
}
function openRelOverlay() {
  const src = $("#rel-canvas").querySelector("svg");
  if (!src) return;
  /* 全景（r62-X2）之内嵌视框随缩放平移而变，取其所记之全图之框（data-vb-full）；以人为中心之图无此记，照旧取 viewBox */
  const vb = (src.dataset.vbFull || src.getAttribute("viewBox") || "0 0 1000 680").split(/\s+/).map(Number);
  const clone = src.cloneNode(true);
  const overlay = $("#map-overlay");
  overlay.setAttribute("aria-label", "关系图全屏查看");
  /* 全景（r62-X3 续，裁二百五十七 二4）可拖人物，提示句加之；以人为中心之图照旧 */
  setOverlayHint(src.classList.contains("pano-svg") && relView.mode === "pano"
    ? PANO_OVERLAY_HINT : "拖移平移 · 滚轮/双指缩放 · 点连线/节点看关系");
  const body = $("#map-overlay-body");
  body.textContent = "";
  unmountOverlayControls(); // 关系图无轨迹播放，本浮层不挂控件（body 已清空，此处显式声明意图）
  body.appendChild(clone);
  overlay.hidden = false; // 先显示再量 bbox / 容器尺寸（display:none 下 getBBox 与 clientW/H 归零）
  document.body.classList.add("no-scroll");
  relZoom.active = true;
  relZoom.svg = clone;
  relZoom.vbW = vb[2] || 1000;
  relZoom.vbH = vb[3] || 680;
  relZoom.minFrac = 0.2;
  relZoom.aspect = 0;
  relZoom.pointers = new Map();
  relZoom.pinch = null;
  relZoom.panStart = null;
  relZoom.panDist = 0;
  bindZoomGesture(clone, relZoom);
  // 关键修复①（事件绑定）：cloneNode(true) 只复制 DOM 与属性、不复制 addEventListener 绑定的处理器，
  // 故克隆出的点边/节点在全屏内「点了没反应」。这里按 data-detail / data-node 标记在克隆体上重新绑定，
  // 且全屏内一律走底部抽屉（与地图全屏一致），而非内嵌态的右侧卡片。
  rebindRelClone(clone);
  if (src.classList.contains("pano-svg") && relView.mode === "pano") panoMountOverlay(src, clone, body);
  // 关键修复②（取景）：按容器实测宽高做 fit-to-container 取景（见 relZoomInitView）。
  relZoomInitView();
  // 容器尺寸在本帧尚为 0（极端布局时序）时，下一帧再量一次补正，避免 fit 落到「全 viewBox 缩得极小」。
  if (!(body.clientWidth > 0 && body.clientHeight > 0)) requestAnimationFrame(relZoomInitView);
  $("#btn-overlay-close").focus();
}
/* fit-to-container 取景：viewBox 纵横比取「浮层容器实测宽高」，preserveAspectRatio meet 便恰好填满容器。
 * 竖屏容器（手机全屏，高>宽）用 cover 取景——填满容器、裁掉过宽两侧，拖移浏览，令进入全屏即明显放大；
 * 横屏/桌面容器用 contain 取景——整图可见，维持既有桌面观感。 */
function relZoomInitView() {
  const svg = relZoom.svg;
  if (!svg) return;
  const vbW = relZoom.vbW, vbH = relZoom.vbH, minFrac = relZoom.minFrac;
  const body = $("#map-overlay-body");
  const cw = body.clientWidth, ch = body.clientHeight;
  // 竖屏容器（手机全屏）取容器比例做 cover 放大；横屏/桌面/容器未就绪取图自身比例做 contain（整图可见、不裁切、维持既有桌面观感）
  relZoom.aspect = (cw > 0 && ch > 0 && ch > cw) ? cw / ch : vbW / vbH;
  const aspect = relZoom.aspect;
  let box = zClamp({ x: 0, y: 0, w: vbW, h: vbW / aspect }, vbW, vbH, minFrac, aspect);
  let bb = null;
  try { bb = svg.getBBox(); } catch { bb = null; }
  if (bb && bb.width > 1 && bb.height > 1) {
    const pad = 1.08;
    const bw = bb.width * pad, bh = bb.height * pad;
    const cxc = bb.x + bb.width / 2, cyc = bb.y + bb.height / 2;
    // 竖屏：cover（取内容宽与「内容高×比例」之较小者→填满、裁宽）；横屏：contain（较大者→整图可见）
    const boxW = (ch > cw) ? Math.min(bw, bh * aspect) : Math.max(bw, bh * aspect);
    const boxH = boxW / aspect;
    box = zClamp({ x: cxc - boxW / 2, y: cyc - boxH / 2, w: boxW, h: boxH }, vbW, vbH, minFrac, aspect);
  }
  relZoom.box = box;
  svg.setAttribute("viewBox", box.x + " " + box.y + " " + box.w + " " + box.h);
}
/* 在克隆体上重建交互：点边/点节点 → 底部抽屉；拖移后的误触由 panDist 守卫（与地图锚点同规则） */
function rebindRelClone(clone) {
  const guarded = (fn) => () => { if (relZoom.panDist > 6) return; fn(); };
  clone.querySelectorAll("[data-detail]").forEach(el => {
    const rels = relView.detailReg[+el.dataset.detail];
    if (!rels) return;
    el.style.cursor = "pointer";
    el.addEventListener("click", guarded(() => showRelDetailDrawer(rels, null)));
  });
  clone.querySelectorAll("[data-node]").forEach(el => {
    const pid = el.dataset.node;
    el.style.cursor = "pointer";
    el.addEventListener("click", guarded(() => showRelDetailDrawer(relsTouching(pid), pid)));
  });
}
/* 放大查看内之弹性拖拽（r62-X3；§一百四十四 定 4）：
 *   ① 立镜：内嵌 svg 与克隆体以 querySelectorAll("*") 同序逐一配对（克隆之时二树同构），此后 panoAttr／panoShow 内嵌、克隆同写；
 *   ② 按人拖人：克隆体上按住一人（单指或鼠标）即拖其人——不平移（清 bindZoomGesture 之 panStart）；第二指落则让于双指缩放；
 *      拖时以克隆体之视框（relZoom.box）换算坐标，写内嵌之 relView.nodes，力学照内嵌（panoSim*，与内嵌同一份）；
 *      拖逾 4px 则 panDist 记 99，放手之 click 不开抽屉（同 rebindRelClone 之守）。
 *   ③ 浮层左上加 ⟲（复位视野、布局与点选）：复初布局、解诸钉（panoResetAll），解点选（panoResetFocus），全屏之视框复其初取景（relZoomInitView）；
 *      r62-U-丙 乙段起兼收底部抽屉（PANO_SIM.RESET_DRAWER）。aria-label 不改（抽屉即「点选」之所示）。 */
function panoMountOverlay(src, clone, body) {
  const a = src.querySelectorAll("*"), b = clone.querySelectorAll("*");
  if (a.length !== b.length) return;
  relZoom.mirror = new Map();
  for (let i = 0; i < a.length; i++) relZoom.mirror.set(a[i], b[i]);
  let drag = null;
  clone.addEventListener("pointerdown", (e) => {
    const g = e.target.closest && e.target.closest(".rel-node");
    if (!g || !relZoom.active || relZoom.pointers.size !== 1) { drag = null; return; }
    drag = { id: g.dataset.node, pid: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
    relZoom.panStart = null;   // 按人则拖人，不平移（本监听绑于 bindZoomGesture 之后，同一 pointerdown 中后行）
  });
  clone.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.pid) return;
    if (relZoom.pointers.size !== 1) { if (drag.moved) panoSimRelease(drag.id); drag = null; return; }
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return;
      drag.moved = true;
      try { clone.setPointerCapture(e.pointerId); } catch { /* 已释 */ }
      panoSimGrab(drag.id);
    }
    relZoom.panDist = 99;
    const node = relView.nodes.get(drag.id);
    if (!node) return;
    const [x, y] = zSvgPoint(clone, relZoom.box, e.clientX, e.clientY);
    node.x = +x.toFixed(2); node.y = +y.toFixed(2);
    panoPlaceNode(node);
    for (const ed of relView.edges) if (ed.a === drag.id || ed.b === drag.id) panoPlaceEdgeFast(ed);   // 止动后全数重求
    panoSimDragTo(drag.id, node.x, node.y);
  });
  const lift = (e) => {
    if (!drag || e.pointerId !== drag.pid) return;
    if (drag.moved) panoSimRelease(drag.id);
    drag = null;
  };
  clone.addEventListener("pointerup", lift);
  clone.addEventListener("pointercancel", lift);
  const box = document.createElement("div");
  box.className = "overlay-controls";
  box.id = "overlay-rel-tools";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = "⟲";
  btn.setAttribute("aria-label", "复位视野、布局与点选");
  btn.addEventListener("click", () => {
    panoResetAll($("#rel-canvas svg.pano-svg"));
    panoResetFocus();
    /* r62-U-丙 乙段：浮层 ⟲ 兼收底部抽屉（内嵌之 ⟲ 复右栏初句，浮层与之相当者即抽屉）；收后焦点留于 ⟲ */
    if (PANO_SIM.RESET_DRAWER && drawer.open) { closeDrawer(); btn.focus(); }
    relZoomInitView();
  });
  box.appendChild(btn);
  body.appendChild(box);
}
/* 浮层提示句（r62-X3 续二，裁二百六十 一3）：以「 · 」分段，各段入 .hint-seg（white-space: nowrap），段内不折、只于「·」处折行。
 * textContent 与旧一字不差（门与读屏所闻不变）。 */
function setOverlayHint(text) {
  const el = $("#map-overlay-hint");
  el.textContent = "";
  text.split(" · ").forEach((seg, i) => {
    if (i) el.appendChild(document.createTextNode(" · "));
    const sp = document.createElement("span");
    sp.className = "hint-seg";
    sp.textContent = seg;
    el.appendChild(sp);
  });
}
function closeRelOverlay() {
  if (drawer.open) closeDrawer(); // 全屏关闭时一并收起底部抽屉，避免其孤悬
  const overlay = $("#map-overlay");
  overlay.hidden = true;
  overlay.setAttribute("aria-label", "地图全屏查看");
  setOverlayHint("拖移平移 · 滚轮/双指缩放 · 点击地点看详情");
  document.body.classList.remove("no-scroll");
  $("#map-overlay-body").textContent = "";
  relZoom.active = false;
  relZoom.svg = null;
  relZoom.mirror = null;
  relZoom.aspect = 0;
  relZoom.panDist = 0;
  relZoom.pointers.clear();
  relZoom.pinch = null;
  relZoom.panStart = null;
}

/* ================================================================== *
 * 统一轨迹播放引擎 player（r17 引擎合一，清偿 TD-r16-01；r18 简化）
 * ------------------------------------------------------------------
 * 单人（单轨）与并观（双轨）共用同一状态机与主钟；差异只在注入的 cfg：
 *   · 单人 = 单轨模式：主钟归一化进度 → 单标记沿单轨按「段长（几何距离）」推进，逐段 easeInOut；
 *   · 并观 = 双轨模式：主钟归一化进度 → 故事进度 sc，两标记各沿己轨按 sc 插值，逐段 easeInOut；
 *          交会锚（a 同场／b 同年同地同权）作为 beats——经过即点亮该交会地并常亮，行进不打断。
 * 主钟采用「增量累加」：每帧 elapsed += min(Δt,100ms) × 0.5（r18 速度定稿：唯一速度 0.5×）。
 *   - 暂停冻结主钟（不推进 elapsed），续播不追赶（lastTs 归零，首帧 Δt=0）；
 *   - Δt 上限 100ms → 切后台/长帧回来不突进。
 * r18 裁定：移除自动停拍（holdUntil 退役）与速度档；beat 命中只「点亮交会点」，不暂停、不闪烁。
 * ================================================================== */
const easeInOut = (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
const PLAY_NS = "http://www.w3.org/2000/svg";
const PLAY_SPEED = 0.5;             // r18 唯一速度（0.5×），单人与并观同速

const player = { raf: null, paused: false, lastTs: 0, elapsed: 0, dur: 0,
                 cfg: null, firedBeats: null };

function playerFrame(ts) {
  const p = player;
  const dt = p.lastTs ? Math.min(ts - p.lastTs, 100) : 0; // 首帧/续播 Δt=0；上限 100ms 防突进
  p.lastTs = ts;
  const prev = p.elapsed;
  p.elapsed = Math.min(p.elapsed + dt * PLAY_SPEED, p.dur);
  // beats（交会锚）跨越检测：命中即精确落位到该刻、点亮该交会点并常亮；不暂停、不闪烁、不打断行进
  const beats = p.cfg.beats;
  if (beats) {
    for (const b of beats) {
      if (p.firedBeats.has(b.key)) continue;
      if (b.at > prev && b.at <= p.elapsed) {
        p.firedBeats.add(b.key);
        p.elapsed = b.at;               // 精确落位交会刻（两标记确在交会地——供状态机断言）
        p.cfg.render(p.elapsed);
        b.fire();                       // 点亮该交会地（常亮），无停拍
        p.raf = requestAnimationFrame(playerFrame);
        return;                         // 同帧多锚顺次于相邻帧点亮，自然连续、不打断
      }
    }
  }
  p.cfg.render(p.elapsed);
  if (p.elapsed >= p.dur) { playerFinish(); return; }
  p.raf = requestAnimationFrame(playerFrame);
}
function playerStart(cfg) {
  playerStop();
  player.cfg = cfg;
  player.dur = cfg.dur;
  player.elapsed = 0;
  player.lastTs = 0;
  player.paused = false;
  player.firedBeats = new Set();
  if (cfg.onStart) cfg.onStart();
  cfg.render(0);
  if (cfg.dur <= 0) { playerFinish(); return; }
  player.raf = requestAnimationFrame(playerFrame);
}
function playerPause() {
  if (player.raf) cancelAnimationFrame(player.raf);
  player.raf = null; player.paused = true; player.lastTs = 0;
  if (player.cfg && player.cfg.onPause) player.cfg.onPause();
}
function playerResume() {
  if (!player.cfg || !player.paused) return;
  player.paused = false; player.lastTs = 0; // 续播不追赶
  if (player.cfg.onResume) player.cfg.onResume();
  player.raf = requestAnimationFrame(playerFrame);
}
function playerFinish() {
  if (player.raf) cancelAnimationFrame(player.raf);
  player.raf = null; player.paused = false;
  const cfg = player.cfg;
  if (cfg) { cfg.render(cfg.dur); if (cfg.onFinish) cfg.onFinish(); } // 终点归位：显式落位到末刻
}
function playerStop() {
  if (player.raf) cancelAnimationFrame(player.raf);
  player.raf = null; player.paused = false; player.lastTs = 0;
  const cfg = player.cfg;
  player.cfg = null;
  if (cfg && cfg.onStop) cfg.onStop();
}
/* 播放/暂停按钮文案同步：主工具条 + 全屏浮层悬浮控件（#ov-play）同写，两处状态一致
 * （全屏内外播放状态无缝同步的关键——任何切换 play/pause 都写到两处按钮）。 */
function setPlayBtnText(mode, txt) {
  const main = mode === "single" ? "#btn-play" : "#cmp-play";
  [main, "#ov-play"].forEach(id => { const b = $(id); if (b) b.textContent = txt; });
}

/* ---------- 播放字幕条（单人 #play-caption / 并观 #cmp-caption）· r24a-fix2 断根为派生式重挂 ----------
 * 【为何不再是静态单例】与 mountOverlayControls 同源（详见其上方注释）：字幕条须随图进出全屏，
 *   旧法是「开浮层 move 进 #map-overlay-body、关浮层 move 回内嵌图框」——节点跨浮层存活。
 *   现行三处入口（openRelOverlay / closeRelOverlay / openCmpOverlay）都以 `body.textContent=""`
 *   清空容器，只要有哪一次退出没走到 move-back（或将来再添一处清空型入口），节点即被连带销毁且
 *   永不回来：此后 $("#play-caption") 恒 null，showCaption/cmpCaption 静默空转（字幕永久消失），
 *   closeOverlay 还会在 appendChild(null) 上抛错。
 *   ⚠ 记实：r24a-fix2 走查实测（探针逐帧监视两节点的 document.contains），现行入口下**尚无可达的
 *   销毁路径**——captions 与 #overlay-controls 的差别正在于每次退出都被 move 出容器。故本次是断隐患、
 *   不是修活 bug；断的是「跨浮层存活的单例」这一类，而非某一条已发生的路径。
 * 【断根之道】文本与显隐存于 captionState（唯一真源），DOM 只是它的投影：归属容器由当前浮层状态
 *   当场派生（captionHost），节点随时可弃、用时重建（captionEl 自愈）。静态节点已自 index.html
 *   移除，此处是其唯一出处。
 * 【规范】本条即 design_notes §7.1「同族三相」之相二（被 move 的单例），正解＝状态为唯一真源；
 *   captionHost 按 id 取图框（#map-frame／#cmp-frame）则是相一（靠文档顺序认亲）的正解＝身份取代位置。
 *   mountCaption 的调用点须排在浮层状态位（mapState.overlay／cmpZoom.active）改写之后——容器由状态派生。
 *   自验口径见 design_notes §7.2（按类反证＋交叉验证）与 tools/qa/vision_r24a.js §4b／§4c。 */
const captionState = { single: { text: "", show: false }, dual: { text: "", show: false } };
const CAPTION_SEL = { single: "#play-caption", dual: "#cmp-caption" };
/* 字幕条该挂在哪：浮层开着＝全屏容器，否则＝各自内嵌图框。当场从浮层状态读出，不记忆、不缓存。 */
function captionHost(mode) {
  if (mode === "single") return mapState.overlay ? $("#map-overlay-body") : $("#map-frame");
  return cmpZoom.active ? $("#map-overlay-body") : $("#cmp-frame");
}
function unmountCaption(mode) { const el = $(CAPTION_SEL[mode]); if (el) el.remove(); }
/* 幂等重建：先清残留再新建；文本与显隐当场从 captionState 读出。
 * 重挂不做淡入（换容器应是瞬时的），故 .show 直接随创建写死，不走 rAF。 */
function mountCaption(mode) {
  unmountCaption(mode);
  const host = captionHost(mode);
  if (!host) return null;
  const st = captionState[mode];
  const el = document.createElement("p");
  el.className = "play-caption" + (st.show ? " show" : "");
  el.id = CAPTION_SEL[mode].slice(1);
  el.setAttribute("aria-live", "polite");
  el.textContent = st.text;
  el.hidden = !st.show;
  host.appendChild(el);   // 先填内容后入 DOM：重挂不触发 aria-live 播报（同一句话不重念一遍）
  return el;
}
/* 取当前字幕条；若不存在、或不在其应属容器内（浮层刚开、容器被清空过），就地重建后再返回 */
function captionEl(mode) {
  const el = $(CAPTION_SEL[mode]);
  const host = captionHost(mode);
  if (!host) return null;
  return (el && el.parentNode === host) ? el : mountCaption(mode);
}
/* 播放引擎唯一的写入口：先写状态，再投影到当前节点（淡入照旧走 rAF＋.show） */
function setCaption(mode, text) {
  const st = captionState[mode];
  st.text = text; st.show = true;
  const el = captionEl(mode);
  if (!el) return;
  el.textContent = text;
  el.hidden = false;
  requestAnimationFrame(() => { if (captionState[mode].show) el.classList.add("show"); });
}
function clearCaption(mode, immediate) {
  const st = captionState[mode];
  st.show = false;
  if (immediate) st.text = "";
  const el = $(CAPTION_SEL[mode]);
  if (!el) return;
  el.classList.remove("show");
  if (immediate) { el.hidden = true; el.textContent = ""; return; }
  setTimeout(() => {                       // 淡出后再收起；期间若被重挂，按 id 重取当前节点
    const e2 = $(CAPTION_SEL[mode]);
    if (e2 && !e2.classList.contains("show")) e2.hidden = true;
  }, 300);
}
/* ---------- 单人地图字幕（到站播报，aria-live=polite） ---------- */
function showCaption(text) { setCaption("single", text); }
function hideCaption(immediate) { clearCaption("single", immediate); }

/* ---------- 单轨模式 cfg：单标记沿单轨按段长推进，逐段 easeInOut，到站播报（无 beat 暂停） ---------- */
function singlePlayCfg(traj, anchors, theme) {
  let marker = anchors.querySelector("#play-marker");
  if (!marker) {
    marker = document.createElementNS(PLAY_NS, "circle");
    marker.setAttribute("id", "play-marker");
    marker.dataset.r = 9;
    marker.setAttribute("r", 9 * (mapState.box ? mapState.box.w / MAP_W : 1));
    marker.setAttribute("fill", "none");
    marker.setAttribute("stroke", theme);
    marker.setAttribute("stroke-width", "3");
    marker.setAttribute("vector-effect", "non-scaling-stroke");
    marker.setAttribute("class", "traj");
    anchors.appendChild(marker);
  }
  // 分段：按段长（几何距离）分配时长（1× 基准），零长段时长为 0（同点聚合已在建轨时完成）
  const lens = []; let total = 0;
  for (let i = 1; i < traj.length; i++) {
    const L = Math.hypot(traj[i].x - traj[i - 1].x, traj[i].y - traj[i - 1].y);
    lens.push(L); total += L;
  }
  const base = total > 0 ? Math.max(2000, Math.min(8000, 1200 * (traj.length - 1))) : 0;
  const segs = []; let t0 = 0;
  for (const L of lens) { const d = total > 0 ? base * (L / total) : 0; segs.push({ start: t0, dur: d }); t0 += d; }
  const captionText = (idx) => {
    const t = traj[idx];
    return "第" + (idx + 1) + "/" + traj.length + "站 " + t.placeNames.join("/") +
      " · " + yearLabel(t.events[0].year_bce) + " · " + t.events.map(e => e.title).join("；");
  };
  let lastStation = -1;
  const announce = (idx) => { if (idx !== lastStation) { lastStation = idx; showCaption(captionText(idx)); } };
  return {
    mode: "single", dur: base, beats: null,
    onStart() { marker.removeAttribute("hidden"); },
    render(el) {
      if (base <= 0 || el >= base) { const last = traj[traj.length - 1]; // 末刻/同点：像素级落位末站
        marker.setAttribute("cx", last.x); marker.setAttribute("cy", last.y);
        announce(traj.length - 1); return; }
      let i = segs.length - 1;
      for (let s = 0; s < segs.length; s++) { if (el < segs[s].start + segs[s].dur) { i = s; break; } }
      const seg = segs[i];
      const u = seg.dur > 0 ? Math.min((el - seg.start) / seg.dur, 1) : 1;
      const e = easeInOut(u);
      marker.setAttribute("cx", traj[i].x + (traj[i + 1].x - traj[i].x) * e);
      marker.setAttribute("cy", traj[i].y + (traj[i + 1].y - traj[i].y) * e);
      announce((u >= 1) ? i + 1 : i);
    },
    onPause() { hideCaption(); },
    onResume() { if (lastStation >= 0) showCaption(captionText(lastStation)); },
    onFinish() { hideCaption(); setPlayBtnText("single", PLAY_LABEL.idle); },
    onStop() {
      hideCaption(true);
      setPlayBtnText("single", PLAY_LABEL.idle);
      const m = document.querySelector("#play-marker"); if (m) m.setAttribute("hidden", "");
    },
  };
}
function toggleSinglePlay(traj, anchors, theme) {
  if (player.cfg && player.cfg.mode === "single" && player.raf && !player.paused) {
    playerPause(); setPlayBtnText("single", PLAY_LABEL.resume); return;
  }
  if (player.cfg && player.cfg.mode === "single" && player.paused) {
    playerResume(); setPlayBtnText("single", PLAY_LABEL.pause); return;
  }
  if (traj.length < 2) return;
  playerStart(singlePlayCfg(traj, anchors, theme));
  setPlayBtnText("single", PLAY_LABEL.pause);
}

/* ==================================================================
 * 双人并观（compare）· r16
 * 入口：关系图两人关系卡「并观其迹」／人物地图「添加对照人物」；hash=#compare=P_A,P_B。
 * 交会检测严格对齐 docs/binguan_fixtures.md 的三条护栏与分级；免责句一字不差引用 B3。
 * 播放为「按绝对年推进」：复用 easeInOut 缓动与 RAF/字幕/暂停语义，两标记各沿己轨行进，
 * 生卒之外灰置；命中 b 级年自动暂停一拍。现有单人播放引擎（play/*）不动。
 * ================================================================== */

/* B3 免责样板句（fixtures §附注·前端引用；一字不差）—常驻交会侧栏顶部、交会弹卡内亦重复 */
const BINGUAN_DISCLAIMER = "同城未必同时，不能仅据同年同地断定相遇。";

/* 两人是否皆为主角（并观仅在主角之间可用） */
function bothProto(a, b) {
  return a && b && a !== b &&
    PROTAGONISTS.some(m => m.id === a) && PROTAGONISTS.some(m => m.id === b);
}
function compareHash(a, b) { return "#compare=" + a + "," + b; }
function goCompare(a, b) {
  if (!bothProto(a, b)) return;
  document.body.classList.remove("cmp-sheet-open");
  const h = compareHash(a, b);
  if (location.hash === h) render(); else location.hash = h;
}

/* 「＋ 添加对照人物」开关式选人面板（r24a 裁定 1b 重构）。
 * 两视图各挂一份（单人地图 #btn-compare／并观 #cmp-btn-compare），按钮文案与形态两处一致、常驻不变形。
 * 开关语义（面板每次打开按当前 hash 重建，故实时反映当前组合）：
 *   单人态点某人      → 加入并观（甲＝当前页主人物，乙＝所点者）
 *   并观态点「当前乙」→ 移出，自动回单人模式（落回甲的地图视图）
 *   并观态点「另一人」→ 直接换乙，甲不变
 * 「⇄ 对调」按钮已随本轮退役：想以对方为主，自其人物页进入并观即可，
 * hash #compare=甲,乙 的语义（甲＝当前页主）不变，角色随入口自明。 */
function comparePickerCtx() {
  // 甲＝当前页主人物；并观视图取 state.pair[0]，单人视图取 state.person
  if (state.view === "compare" && state.pair && state.pair.length === 2) {
    return { host: state.pair[0], partner: state.pair[1] };
  }
  return { host: state.person, partner: null };
}
function initComparePicker(btnSel, pickSel) {
  const btn = $(btnSel);
  const pick = $(pickSel);
  if (!btn || !pick) return;
  const close = () => { pick.hidden = true; btn.setAttribute("aria-expanded", "false"); };
  const build = () => {
    pick.textContent = "";
    const { host, partner } = comparePickerCtx();
    if (!host) return;
    PROTAGONISTS.forEach(m => {
      if (m.id === host) return;
      if (!PEOPLE[m.id]) return;
      const on = m.id === partner;
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("role", "menuitemcheckbox");
      b.setAttribute("aria-checked", on ? "true" : "false");
      b.className = "cmp-pick-item" + (on ? " on" : "");
      const dot = document.createElement("i");
      dot.style.background = m.color || "#B4652F";
      b.appendChild(dot);
      b.appendChild(document.createTextNode(personName(m.id)));
      if (on) {
        const tick = document.createElement("span");
        tick.className = "cmp-pick-tick";
        tick.textContent = "✓";
        tick.setAttribute("aria-hidden", "true");
        b.appendChild(tick);
        b.title = "再点一次移出并观，回到单人地图";
      }
      b.addEventListener("click", () => {
        close();
        if (on) setHash(host, "map");        // 再点当前乙 → 移出，自动回单人
        else goCompare(host, m.id);          // 加入并观 / 直接换乙
      });
      pick.appendChild(b);
    });
  };
  btn.addEventListener("click", () => {
    if (!comparePickerCtx().host) return;
    if (pick.hidden) { build(); pick.hidden = false; btn.setAttribute("aria-expanded", "true"); }
    else close();
  });
  document.addEventListener("pointerdown", (e) => {
    if (pick.hidden) return;
    if (!pick.contains(e.target) && e.target !== btn) close();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !pick.hidden) close(); });
}

/* 某人「亲至且在世」的事件（供检测与轨迹）：在场之谓词 isPresent（r61-U：「相关」「不在」俱不计）；并按 person 生卒年做生死过滤
 * ——护栏①：生死过滤以 person 生卒年为准（子文卒后被追叙者，death_year 之后的记载不计）。 */
function personParts(pid) {
  const p = PEOPLE[pid] || {};
  const d = p.death_year_bce, b = p.birth_year_bce;
  return personEvents(pid).filter(e => {
    if (!isPresent(e.presence)) return false;
    if (d != null && e.year_bce > d) return false; // 已卒之后：追叙，不在场
    if (b != null && e.year_bce < b) return false; // 未生
    return true;
  });
}

/* 亲至轨迹（有坐标者，连续同地聚合为一站）：与地图 renderMap 建轨口径一致 */
function buildTraj(pid) {
  const traj = [];
  for (const e of personParts(pid)) {
    const pl = e.place_id ? PLACES[e.place_id] : null;
    if (!pl || pl.lat == null || pl.lng == null) continue;
    const [px, py] = project(pl.lng, pl.lat);
    const last = traj[traj.length - 1];
    if (last && (last.place.id === pl.id || Math.hypot(px - last.x, py - last.y) < 0.5)) {
      last.events.push(e);
      if (!last.placeNames.includes(pl.ancient_name)) last.placeNames.push(pl.ancient_name);
      if (e.year_bce < last.year) last.year = e.year_bce; // 站代表年取最早
      continue;
    }
    traj.push({ place: pl, placeNames: [pl.ancient_name], x: px, y: py, year: e.year_bce, events: [e] });
  }
  return traj;
}

/* 交会检测器（严格对齐 fixtures）：
 *  a 级＝同一 event_id、双方皆亲至、事件有落点 →「同场（同一记载）」；
 *  b 级＝不同 event_id、同 place_id、|Δyear|≤1（护栏②：跨年事件容忍±1）、双方皆亲至。
 *    护栏③：b 级若两事同链（相邻 event_id 或共享 source_id）→「相邻记载」，否则「可能相遇」。 */
function srcSet(e) { return new Set((e.source_ids || "").split(";").filter(Boolean)); }
function evNum(id) { const m = (id || "").match(/\d+/); return m ? +m[0] : null; }
function sameChain(ea, eb) {
  const sa = srcSet(ea), sb = srcSet(eb);
  for (const s of sa) if (sb.has(s)) return true;   // 共享出处＝同一叙事骨架
  const na = evNum(ea.id), nb = evNum(eb.id);
  return na != null && nb != null && Math.abs(na - nb) === 1; // 相邻 event_id
}
function detectMeetings(A, B) {
  const pa = personParts(A), pb = personParts(B);
  const ib = new Map(pb.map(e => [e.id, e]));
  const out = [];
  // a 级
  for (const e of pa) {
    const be = ib.get(e.id);
    if (be && e.place_id) out.push({ level: "a", year: e.year_bce, place: e.place_id, ea: e, eb: be });
  }
  // b 级
  const seen = new Set();
  for (const ea of pa) for (const eb of pb) {
    if (ea.id === eb.id) continue;
    if (!ea.place_id || !eb.place_id || ea.place_id !== eb.place_id) continue;
    const dy = Math.abs(ea.year_bce - eb.year_bce);
    if (dy > 1) continue;
    const key = [ea.id, eb.id].sort().join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ level: "b", year: ea.year_bce, year2: eb.year_bce, place: ea.place_id,
               ea, eb, chain: sameChain(ea, eb), tol: dy === 1 });
  }
  out.sort((x, y) => (x.year - y.year) || x.place.localeCompare(y.place) ||
                     (x.level === y.level ? 0 : (x.level === "a" ? -1 : 1)));
  return out;
}

/* 生卒/活跃跨度：优先结构化 birth/death，缺则以 active_years_bce 文本中的「前N」与其事件年兜底。
 * 用于年轴生卒刻度与「未生/已卒」灰置。 */
function parseFrontYears(s) {
  return [...String(s || "").matchAll(/前(\d+)/g)].map(m => -(+m[1]));
}
function lifeSpan(pid, traj) {
  const p = PEOPLE[pid] || {};
  const act = parseFrontYears(p.active_years_bce);
  const evY = (traj || []).map(t => t.year).filter(y => y != null);
  const loCands = [], hiCands = [];
  if (p.birth_year_bce != null) loCands.push(p.birth_year_bce);
  if (act.length) loCands.push(Math.min(...act));
  if (evY.length) loCands.push(Math.min(...evY));
  if (p.death_year_bce != null) hiCands.push(p.death_year_bce);
  if (act.length) hiCands.push(Math.max(...act));
  if (evY.length) hiCands.push(Math.max(...evY));
  const lo = loCands.length ? Math.min(...loCands) : null;
  const hi = hiCands.length ? Math.max(...hiCands) : null;
  return { lo, hi, birth: p.birth_year_bce, death: p.death_year_bce,
           actLo: act.length ? Math.min(...act) : null,
           actHi: act.length ? Math.max(...act) : null };
}

/* 相对亮度（sRGB）：判两主题色是否「深浅相近难辨」，近则给副轨叠点划线纹理保证可辨 */
function relLum(hex) {
  const h = (hex || "").replace("#", "");
  if (h.length < 6) return 0.5;
  const f = (i) => { const c = parseInt(h.substr(i, 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(0) + 0.7152 * f(2) + 0.0722 * f(4);
}

/* ---- 并观状态 ---- */
const cmp = { A: null, B: null, metaA: null, metaB: null, colorA: "", colorB: "",
              trajA: null, trajB: null, lifeA: null, lifeB: null,
              meetings: [], axisMin: 0, axisMax: 0, svg: null, anchors: null,
              markerA: null, markerB: null, similar: false, box: null,
              // r17b 年位同步：故事进度 sc 主钟
              syncs: [], waypointsA: [], waypointsB: [], scMin: 0, scMax: 0, clockCtrl: [] };
const NSVG = "http://www.w3.org/2000/svg";

function cmpAxisPct(year) {
  const span = cmp.axisMax - cmp.axisMin;
  if (span <= 0) return 0;
  return Math.max(0, Math.min(100, (year - cmp.axisMin) / span * 100));
}
/* 缩放补偿（点/字不随 viewBox 放大而变大），与地图 applyView 同法，但作用于并观自有 svg */
function cmpApplyView(box) {
  const svg = cmp.svg;
  if (!svg) return;
  cmp.box = box;
  svg.setAttribute("viewBox", box.x + " " + box.y + " " + box.w + " " + box.h);
  const s = Math.max(box.w / MAP_W, 0.25);
  svg.querySelectorAll("[data-r]").forEach(el => el.setAttribute("r", parseFloat(el.dataset.r) * s));
  svg.querySelectorAll("[data-fs]").forEach(el => el.style.fontSize = (parseFloat(el.dataset.fs) * s) + "px");
}

/* ============================================================ *
 * 年位同步（r17b 根修）——双轨模式的「主钟唯一量」是故事进度 sc，不是纯年。
 *   起因：buildTraj 对同地相邻事件聚合，且一人同年可有多个不同地点的交会
 *   （文姜×齐襄公前694 既在泺又在临淄）——纯 clockYear 函数在「同年多交会地」处
 *   多对一塌缩，无法同时保证「钟到泺⇔人到泺」与「钟到临淄⇔人到临淄」。
 *   解法：以「交会为锚的故事进度 sc」为主钟唯一量。每个交会地＝一个整数 sc 锚点，
 *   两人在该 sc 均被钉到交会地（从构造上保证 钟到交会刻 ⇔ 两人到交会地）；
 *   clockYear 是 sc 的单调函数（年严格段内 sc↔year 一一对应，故等价于「年的纯函数」）；
 *   同年多交会地由 sc 细分区分。缓动只作用于 sc 段内视觉插值，不改「某 sc 在某段」的映射。
 * ============================================================ */

/* 交会锚点（syncs）：交会涉及的不同地点，各对应两人共有的一站；按 trajA 站序定序、编号即 sc。
 * 一人同年多交会地（泺694、临淄694）自然成相继两锚点，解决纯年塌缩。 */
function cmpBuildSyncs(trajA, meetings) {
  const meetPlaces = new Set(meetings.map(m => m.place));
  const syncs = [];
  const seen = new Set();
  for (const st of trajA) {
    const pid = st.place.id;
    if (!meetPlaces.has(pid) || seen.has(pid)) continue;
    seen.add(pid);
    const [x, y] = project(st.place.lng, st.place.lat);
    syncs.push({ idx: syncs.length, place: pid, year: st.year, x, y,
                 meetings: meetings.filter(m => m.place === pid) });
  }
  return syncs;
}

/* 某人轨迹 → 按 sc 排布的路点 [{sc,x,y}]。交会站钉到整数 sc（|站年−锚年|≤1 即匹配，
 * 容纳 b 级±1 与聚合站取最早年）；非交会站在相邻锚间按序均分小数 sc（不与整数锚碰撞）。 */
function cmpBuildWaypoints(traj, syncs) {
  if (!traj.length) return [{ sc: 0, x: 0, y: 0 }];
  const ann = traj.map(st => {
    let sc = null;
    for (const s of syncs) if (s.place === st.place.id && Math.abs(st.year - s.year) <= 1) { sc = s.idx; break; }
    return { x: st.x, y: st.y, sc };
  });
  const wps = [];
  for (let i = 0; i < ann.length; i++) {
    let sc = ann[i].sc;
    if (sc == null) {
      let p = i - 1; while (p >= 0 && ann[p].sc == null) p--;
      let n = i + 1; while (n < ann.length && ann[n].sc == null) n++;
      const prevSc = p >= 0 ? ann[p].sc : null;
      const nextSc = n < ann.length ? ann[n].sc : null;
      if (prevSc != null && nextSc != null) {
        const gap = n - p;               // 该无锚段的站数（含端点间隔）
        sc = prevSc + (nextSc - prevSc) * ((i - p) / gap);
      } else if (prevSc != null) {       // 尾部：逐站 +1
        sc = prevSc + (i - p);
      } else if (nextSc != null) {       // 首部：逐站 −1
        sc = nextSc - (n - i);
      } else {
        sc = i;                          // 无任何交会：退化为站序
      }
    }
    wps.push({ sc, x: ann[i].x, y: ann[i].y });
  }
  wps.sort((a, b) => a.sc - b.sc);
  return wps;
}

/* 标记位置 = sc 的纯函数：在 sc 落入的路点段内按段内比例插值，缓动只作视觉平滑。
 * sc 恰为某交会锚整数时，返回该锚路点＝交会地（从构造上「钟到交会刻⇔人到交会地」）。 */
function cmpPositionAt(wps, sc) {
  if (!wps.length) return { x: 0, y: 0 };
  if (sc <= wps[0].sc) return { x: wps[0].x, y: wps[0].y };
  const last = wps[wps.length - 1];
  if (sc >= last.sc) return { x: last.x, y: last.y };
  for (let i = 0; i < wps.length - 1; i++) {
    if (sc >= wps[i].sc && sc <= wps[i + 1].sc) {
      const d = wps[i + 1].sc - wps[i].sc;
      if (d <= 0) return { x: wps[i + 1].x, y: wps[i + 1].y };
      const e = easeInOut((sc - wps[i].sc) / d);
      return { x: wps[i].x + (wps[i + 1].x - wps[i].x) * e,
               y: wps[i].y + (wps[i + 1].y - wps[i].y) * e };
    }
  }
  return { x: last.x, y: last.y };
}

/* clockYear = sc 的单调函数：控制点＝(scMin,axisMin)+各交会锚(sc=idx,锚年)+(scMax,axisMax)，
 * 分段线性。交会锚整数 sc 处恰得锚年（钟到交会年）；两端伸到年轴边界，年读数随进度平滑。 */
function cmpClockYearAt(sc) {
  const c = cmp.clockCtrl;
  if (!c || !c.length) return cmp.axisMin;
  if (sc <= c[0].sc) return c[0].year;
  if (sc >= c[c.length - 1].sc) return c[c.length - 1].year;
  for (let i = 0; i < c.length - 1; i++) {
    if (sc >= c[i].sc && sc <= c[i + 1].sc) {
      const d = c[i + 1].sc - c[i].sc;
      if (d <= 0) return c[i + 1].year;
      return c[i].year + (c[i + 1].year - c[i].year) * ((sc - c[i].sc) / d);
    }
  }
  return c[c.length - 1].year;
}

/* 并观数据模型（纯计算，无 DOM）：填充 cmp 的轨迹/生卒/交会/同色判定/年轴，
 * 及 r17b 新增的 syncs/waypointsA-B/scMin-scMax/clockCtrl。renderCompare 与状态机测试共用。 */
function cmpComputeModel(A, B) {
  cmp.A = A; cmp.B = B;
  cmp.metaA = PROTAGONISTS.find(m => m.id === A);
  cmp.metaB = PROTAGONISTS.find(m => m.id === B);
  cmp.colorA = (cmp.metaA && cmp.metaA.color) || "#B4652F";
  cmp.colorB = (cmp.metaB && cmp.metaB.color) || "#44766B";
  cmp.trajA = buildTraj(A);
  cmp.trajB = buildTraj(B);
  cmp.lifeA = lifeSpan(A, cmp.trajA);
  cmp.lifeB = lifeSpan(B, cmp.trajB);
  cmp.meetings = detectMeetings(A, B);
  /* r24a 国色制：同国即同色，故 similar 由旧的「同国且明暗相近」改为直接判「双方同色」。
   * 它已不再决定线型（乙轨珠点线为无条件，见 CMP_DASH），只用于图例文案提示。 */
  cmp.similar = cmp.colorA.toLowerCase() === cmp.colorB.toLowerCase();

  const los = [cmp.lifeA.lo, cmp.lifeB.lo].filter(v => v != null);
  const his = [cmp.lifeA.hi, cmp.lifeB.hi].filter(v => v != null);
  cmp.axisMin = (los.length ? Math.min(...los) : -700) - 1;
  cmp.axisMax = (his.length ? Math.max(...his) : -600) + 1;

  // r17b 根修：故事进度 sc 主钟
  cmp.syncs = cmpBuildSyncs(cmp.trajA, cmp.meetings);
  cmp.waypointsA = cmpBuildWaypoints(cmp.trajA, cmp.syncs);
  cmp.waypointsB = cmpBuildWaypoints(cmp.trajB, cmp.syncs);
  const scAll = cmp.waypointsA.concat(cmp.waypointsB).map(w => w.sc);
  cmp.scMin = scAll.length ? Math.min(...scAll) : 0;
  cmp.scMax = scAll.length ? Math.max(...scAll) : 0;
  const ctrl = [{ sc: cmp.scMin, year: cmp.axisMin }];
  cmp.syncs.forEach(s => ctrl.push({ sc: s.idx, year: s.year }));
  ctrl.push({ sc: cmp.scMax, year: cmp.axisMax });
  ctrl.sort((a, b) => a.sc - b.sc);
  cmp.clockCtrl = ctrl;
}

function renderCompare() {
  const [A, B] = state.pair || [];
  if (!bothProto(A, B)) { setHash(null, "home"); return; }
  cmpComputeModel(A, B);

  $("#cmp-title").textContent = personName(A) + " × " + personName(B) + " · 并观其迹";
  $("#cmp-legend-a").textContent = personName(A);
  $("#cmp-legend-b").textContent = personName(B);
  const st = $("#cmp-sheet-toggle");
  if (st) { st.hidden = false; st.setAttribute("aria-expanded", "false"); st.textContent = "交会一览 ▲"; }
  document.body.classList.remove("cmp-sheet-open");
  $("#cmp-detail").hidden = true;
  cmpBuildMap();
  cmpBuildAxis();
  cmpBuildLegend();
  cmpBuildSidebar();

  // 工具条：两人皆亲至落点<2（无从连成任一轨迹）时同句降级，否则至少一轨可动即可播
  const playBtn = $("#cmp-play");
  playBtn.textContent = PLAY_LABEL.idle; // r24a：两模式文案统一
  setPlayDegrade("compare", cmp.trajA.length < 2 && cmp.trajB.length < 2);
  playBtn.onclick = toggleComparePlay;
  $("#cmp-scope").onclick = () => {
    if (cmp.fitEmpty) return;   // r62-L：无可落图之地，不可切
    cmp.mode = cmp.mode === "fit" ? "full" : "fit";
    cmpApplyView(cmp.mode === "fit" ? cmp.fitBox : { x: 0, y: 0, w: MAP_W, h: MAP_H });
    cmpUpdateScope();
  };
  $("#cmp-zoom").onclick = openCmpOverlay;
  // r24a：「⇄ 对调」按钮退役——以对方为主请自其人物页进入并观（hash 甲＝当前页主，语义不变）
  $("#cmp-status").textContent =
    "交会共 " + cmp.meetings.length + " 处（同场 " +
    cmp.meetings.filter(m => m.level === "a").length + " · 同年同地 " +
    cmp.meetings.filter(m => m.level === "b").length + "）。";
}

/* 并观双轨线型（r24a 裁定 1a，国色制下由色彩移交纹理承担区分）：
 * 甲＝当前页主人物，用长划虚线——与单人地图轨迹「6 5」完全同式，单人样式一律不动；
 * 乙＝添加的对照人物，用珠点线——近零段长＋圆线帽，渲染为一串圆珠。
 * 两式皆配 vector-effect="non-scaling-stroke"，故 dasharray 在屏幕坐标下求值，
 * 珠径珠距在任意缩放级别恒定（放大不拉成长划、缩小不糊成实线）。
 * 段长取 0.5 而非 0：部分渲染器会丢弃零长段，0.5 配圆帽仍是一枚正圆珠。 */
const CMP_DASH = { A: "6 5", B: "0.5 8" };
const CMP_DASH_W = { A: "2", B: "2.6" }; // 珠点略加粗，使珠身与长划等重
/* 绘制并观地图：底图＋两人亲至轨迹（甲长划／乙珠点）＋交会点＋两枚行进标记 */
function cmpBuildMap() {
  const canvas = $("#cmp-canvas");
  canvas.innerHTML = baseMapText;
  mountCaption("dual");     // 同上：内嵌并观图框的字幕条亦为派生物
  // 注入后自验其契（裁九十九②）：同人物地图之理，缺一即有声，并停手
  const svg = mountBaseMap(canvas, "并观地图", BASE_MAP_NEEDS.dual);
  cmp.svg = svg;
  if (!svg) { cmp.anchors = null; return; }   // 告已由 mountBaseMap 报出；cmp.svg 之下游皆自守 !svg
  const anchors = svg.querySelector("#layer-anchors");
  cmp.anchors = anchors;
  svg.querySelectorAll("path, polyline, line, circle, ellipse")
     .forEach(el => el.setAttribute("vector-effect", "non-scaling-stroke"));
  svg.querySelectorAll("#layer-labels g").forEach(g => {
    g.dataset.fs = g.getAttribute("font-size") || "14";
    g.style.fontSize = g.dataset.fs + "px";
  });

  const fitPoints = [];
  const drawTraj = (traj, color, key) => {
    if (traj.length > 1) {
      const pl = document.createElementNS(NSVG, "polyline");
      pl.setAttribute("points", traj.map(t => t.x + "," + t.y).join(" "));
      pl.setAttribute("fill", "none");
      pl.setAttribute("stroke", color);
      pl.setAttribute("stroke-width", CMP_DASH_W[key]);
      pl.setAttribute("stroke-dasharray", CMP_DASH[key]); // 甲长划／乙珠点（无条件）
      if (key === "B") pl.setAttribute("stroke-linecap", "round"); // 圆帽：段长 0.5 渲染为圆珠
      pl.setAttribute("opacity", "0.72");
      pl.setAttribute("vector-effect", "non-scaling-stroke");
      anchors.appendChild(pl);
    }
    traj.forEach((t, i) => {
      fitPoints.push([t.x, t.y]);
      const dot = document.createElementNS(NSVG, key === "A" ? "circle" : "rect");
      if (key === "A") {
        dot.setAttribute("cx", t.x); dot.setAttribute("cy", t.y);
        dot.dataset.r = 4; dot.setAttribute("r", 4);
      } else {
        const s = 7; // 方点（形状冗余：A 圆 · B 方，色盲/灰度可辨）
        dot.setAttribute("x", t.x - s / 2); dot.setAttribute("y", t.y - s / 2);
        dot.setAttribute("width", s); dot.setAttribute("height", s);
        dot.dataset.sq = s;
      }
      dot.setAttribute("fill", color);
      dot.setAttribute("stroke", "#F4EDDF");
      dot.setAttribute("stroke-width", "1");
      dot.setAttribute("vector-effect", "non-scaling-stroke");
      anchors.appendChild(dot);
    });
  };
  drawTraj(cmp.trajA, cmp.colorA, "A");
  drawTraj(cmp.trajB, cmp.colorB, "B");

  // 交会点：a 级金环「同场」、b 级高亮环；点击→交会详情（并定位）
  const placed = new Map(); // place_id → {x,y, list}
  cmp.meetings.forEach((m, idx) => {
    const pl = PLACES[m.place];
    if (!pl || pl.lat == null || pl.lng == null) return;
    const [px, py] = project(pl.lng, pl.lat);
    if (!placed.has(m.place)) placed.set(m.place, { x: px, y: py, list: [] });
    placed.get(m.place).list.push(m);
    fitPoints.push([px, py]);
  });
  placed.forEach((slot, placeId) => {
    const hasA = slot.list.some(m => m.level === "a");
    const g = document.createElementNS(NSVG, "g");
    g.setAttribute("class", "cmp-meet");
    g.setAttribute("tabindex", "0");
    g.setAttribute("role", "button");
    g.dataset.place = placeId;
    g.setAttribute("aria-label", (PLACES[placeId].ancient_name || placeId) + " 交会点");
    const ring = document.createElementNS(NSVG, "circle");
    ring.setAttribute("cx", slot.x); ring.setAttribute("cy", slot.y);
    ring.dataset.r = 9; ring.setAttribute("r", 9);
    ring.setAttribute("fill", "none");
    ring.setAttribute("stroke", hasA ? "#B4652F" : "#BC4433");
    ring.setAttribute("stroke-width", "2.4");
    if (!hasA) ring.setAttribute("stroke-dasharray", "3 3");
    ring.setAttribute("vector-effect", "non-scaling-stroke");
    g.appendChild(ring);
    const core = document.createElementNS(NSVG, "circle");
    core.setAttribute("cx", slot.x); core.setAttribute("cy", slot.y);
    core.dataset.r = 2.4; core.setAttribute("r", 2.4);
    core.setAttribute("fill", hasA ? "#B4652F" : "#BC4433");
    core.setAttribute("vector-effect", "non-scaling-stroke");
    g.appendChild(core);
    const label = document.createElementNS(NSVG, "text");
    label.setAttribute("x", slot.x + 11); label.setAttribute("y", slot.y + 4);
    label.dataset.fs = 12; label.setAttribute("class", "cmp-meet-label");
    label.textContent = PLACES[placeId].ancient_name || placeId;
    g.appendChild(label);
    const open = () => { if (!player.raf) cmpShowMeetings(placeId, slot.list); };
    g.addEventListener("click", open);
    g.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); open(); } });
    anchors.appendChild(g);
  });

  // 两枚行进标记（初始隐藏，播放/拖轴时显现）
  const mkMarker = (color, key) => {
    let el;
    if (key === "A") {
      el = document.createElementNS(NSVG, "circle");
      el.dataset.r = 8; el.setAttribute("r", 8);
    } else {
      el = document.createElementNS(NSVG, "rect");
      el.dataset.sq = 14;
      el.setAttribute("width", 14); el.setAttribute("height", 14);
    }
    el.setAttribute("fill", "none");
    el.setAttribute("stroke", color);
    el.setAttribute("stroke-width", "3");
    el.setAttribute("vector-effect", "non-scaling-stroke");
    el.setAttribute("class", "cmp-marker");
    el.setAttribute("hidden", "");
    anchors.appendChild(el);
    return el;
  };
  cmp.markerA = mkMarker(cmp.colorA, "A");
  cmp.markerB = mkMarker(cmp.colorB, "B");

  cmp.fitBox = computeFitBox(fitPoints);
  cmp.fitEmpty = fitPoints.length === 0;   // r62-L
  cmp.mode = "fit";
  cmpApplyView(cmp.fitBox);
  cmpUpdateScope();
  // 全屏手势绑定到本帧新建的 svg（每次 render 皆为新节点，故每帧重绑；非激活态下 handler 自守卫）
  bindZoomGesture(svg, cmpZoom);
}

/* （r17b 移除旧 cmpMarkerPos/placeMarker：纯年插值在同年多交会地处塌缩，已由
 *   sc 主钟的 cmpPositionAt/setMarkerXY 取代，见「年位同步根修」注。） */

/* 年轴：两人生卒条＋生卒刻度＋交会标记＋播放游标 */
function cmpBuildAxis() {
  const axis = $("#cmp-axis");
  axis.textContent = "";
  const track = document.createElement("div");
  track.className = "cmp-axis-track";
  axis.appendChild(track);

  const lifeBar = (life, color, top, dashed) => {
    if (life.lo == null || life.hi == null) return;
    const l = cmpAxisPct(life.lo), r = cmpAxisPct(life.hi);
    const bar = document.createElement("div");
    bar.className = "cmp-life" + (dashed ? " dashed" : "");
    bar.style.left = l + "%";
    bar.style.width = Math.max(0.6, r - l) + "%";
    bar.style.top = top;
    if (dashed) bar.style.backgroundImage =
      "repeating-linear-gradient(90deg, " + color + " 0 5px, transparent 5px 9px)"; // 副轨点划纹
    else bar.style.background = color;
    axis.appendChild(bar);
    // 生卒刻度：结构化 birth/death 标「生/卒」，否则以活跃端标「活跃起/止」
    const tick = (year, txt, side) => {
      if (year == null) return;
      const t = document.createElement("span");
      t.className = "cmp-tick " + side;
      t.style.left = cmpAxisPct(year) + "%";
      t.style.color = color;
      t.innerHTML = '<i style="background:' + color + '"></i><b>' + txt + "</b>";
      axis.appendChild(t);
    };
    tick(life.birth != null ? life.birth : life.lo,
         (life.birth != null ? "生 " : "活跃自 ") + yearLabel(life.birth != null ? life.birth : life.lo), "lo");
    tick(life.death != null ? life.death : life.hi,
         (life.death != null ? "卒 " : "活跃止 ") + yearLabel(life.death != null ? life.death : life.hi), "hi");
  };
  lifeBar(cmp.lifeA, cmp.colorA, "26%", false);
  lifeBar(cmp.lifeB, cmp.colorB, "58%", true); // 乙条恒作虚式，与其珠点轨迹呼应（r24a）

  // 交会标记（三角）
  const byYear = new Map();
  cmp.meetings.forEach(m => {
    if (!byYear.has(m.year)) byYear.set(m.year, []);
    byYear.get(m.year).push(m);
  });
  byYear.forEach((list, year) => {
    const hasA = list.some(m => m.level === "a");
    const mk = document.createElement("span");
    mk.className = "cmp-axis-meet " + (hasA ? "lv-a" : "lv-b");
    mk.style.left = cmpAxisPct(year) + "%";
    mk.title = yearLabel(year) + "：" + (hasA ? "同场" : "同年同地");
    axis.appendChild(mk);
  });

  // 端点年标
  const endLabel = (year, side) => {
    const s = document.createElement("span");
    s.className = "cmp-axis-end " + side;
    s.textContent = yearLabel(year);
    axis.appendChild(s);
  };
  endLabel(cmp.axisMin, "left");
  endLabel(cmp.axisMax, "right");

  // 播放游标＋当前年读数
  const head = document.createElement("div");
  head.className = "cmp-playhead";
  head.id = "cmp-playhead";
  head.hidden = true;
  const yr = document.createElement("span");
  yr.className = "cmp-playyear";
  yr.id = "cmp-playyear";
  head.appendChild(yr);
  axis.appendChild(head);
}

/* 并观图例（r24a 裁定 1a·c）：每轨一行「线样＋端点形＋姓名」，线样与图上实绘同一 dasharray，
 * 使「甲·长划／乙·珠点」两式在图例里就能对上。国色制下同国两人同色，
 * 故图例的辨识信息全在线样与端点形，不依赖色彩（灰度截图下仍可读）。 */
function cmpLineSwatch(color, key) {
  const w = 34, h = 12;
  return '<svg class="cmp-lg-line" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h +
    '" aria-hidden="true"><line x1="1" y1="6" x2="' + (w - 1) + '" y2="6" stroke="' + color +
    '" stroke-width="' + CMP_DASH_W[key] + '" stroke-dasharray="' + CMP_DASH[key] + '"' +
    (key === "B" ? ' stroke-linecap="round"' : "") + "/></svg>";
}
function cmpBuildLegend() {
  const lg = $("#cmp-legend");
  lg.textContent = "";
  const item = (color, key, name, styleName) => {
    const s = document.createElement("span");
    s.className = "cmp-lg-track";
    const dot = key === "A"
      ? '<i class="cmp-lg-ci" style="border-color:' + color + '"></i>'
      : '<i class="cmp-lg-sq" style="border-color:' + color + '"></i>';
    s.innerHTML = cmpLineSwatch(color, key) + dot +
      "<b style='color:" + color + "'>" + name + "</b>" +
      '<em class="cmp-lg-style">' + styleName + "</em>";
    lg.appendChild(s);
  };
  item(cmp.colorA, "A", personName(cmp.A), "甲 · 长划");
  item(cmp.colorB, "B", personName(cmp.B), "乙 · 珠点");
  const a = document.createElement("span");
  a.innerHTML = '<i class="cmp-lg-ring lv-a"></i>同场';
  lg.appendChild(a);
  const b = document.createElement("span");
  b.innerHTML = '<i class="cmp-lg-ring lv-b"></i>同年同地';
  lg.appendChild(b);
  if (cmp.similar) {                       // 同国同色：明说区分靠线型与端点形，不靠颜色
    const n = document.createElement("span");
    n.className = "cmp-lg-note";
    n.textContent = "同国同色，以线型与端点形相分";
    lg.appendChild(n);
  }
}

/* 交会侧栏：免责句常驻顶部＋逐条交会（年份·地点·两侧事件·级别徽标）；点击→定位并展开 */
function cmpBuildSidebar() {
  const panel = $("#cmp-meetings");
  panel.textContent = "";
  const dis = document.createElement("p");
  dis.className = "cmp-disclaimer";
  dis.textContent = BINGUAN_DISCLAIMER;
  panel.appendChild(dis);

  if (!cmp.meetings.length) {
    const p = document.createElement("p");
    p.className = "map-status";
    p.textContent = "两人在现库中暂无同场或同年同地的亲至交会。";
    panel.appendChild(p);
    $("#cmp-meet-count").textContent = "0";
    return;
  }
  $("#cmp-meet-count").textContent = String(cmp.meetings.length);
  const ul = document.createElement("ul");
  ul.className = "cmp-meet-list";
  cmp.meetings.forEach(m => ul.appendChild(cmpMeetingRow(m)));
  panel.appendChild(ul);
}

/* 单条交会行 */
function cmpMeetingRow(m) {
  const li = document.createElement("li");
  li.className = "cmp-meet-row lv-" + m.level;
  li.tabIndex = 0;
  li.setAttribute("role", "button");
  const pl = PLACES[m.place];
  const head = document.createElement("div");
  head.className = "cmp-meet-head";
  const badge = document.createElement("span");
  badge.className = "cmp-badge lv-" + m.level;
  badge.textContent = m.level === "a" ? "同场" : (m.chain ? "相邻记载" : "可能相遇");
  head.appendChild(badge);
  const yl = document.createElement("span");
  yl.className = "cmp-meet-year";
  yl.textContent = yearLabel(m.year) + " · " + (pl ? pl.ancient_name : m.place);
  head.appendChild(yl);
  li.appendChild(head);

  const lineA = document.createElement("div");
  lineA.className = "cmp-meet-ev";
  lineA.innerHTML = '<i style="background:' + cmp.colorA + '"></i>' +
    personName(cmp.A) + "：" + m.ea.title;
  li.appendChild(lineA);
  const lineB = document.createElement("div");
  lineB.className = "cmp-meet-ev";
  lineB.innerHTML = '<i style="background:' + cmp.colorB + '"></i>' +
    personName(cmp.B) + "：" + m.eb.title;
  li.appendChild(lineB);

  const note = document.createElement("div");
  note.className = "cmp-meet-note";
  if (m.level === "a") {
    note.textContent = "同一记载：二人同事件、同地、皆亲至。";
  } else {
    let t = m.chain
      ? "同年同地、异事件，且两事同属一条叙事链（相邻记载）——相遇与否仍须看时序。"
      : "同年同地、异事件——" + BINGUAN_DISCLAIMER;
    if (m.tol) t += "（跨年事件，在场判断已容忍 ±1 年：" +
      yearLabel(m.year) + " / " + yearLabel(m.year2) + "）";
    note.textContent = t;
  }
  li.appendChild(note);

  const go = () => cmpShowMeetings(m.place, cmp.meetings.filter(x => x.place === m.place));
  li.addEventListener("click", go);
  li.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); go(); } });
  return li;
}

/* 交会弹卡内一侧之事目行（r53 立，取代原先两句 `innerHTML` 拼接）。
 * 其形与旧串逐节点对应：色点 `<i>`、人名 `<b>`、`" · "`、事目题、`<br>`、摘要 `<span>`。
 * 摘要一路经 `mdInlineFrag()`（⚑H ②款 `events.summary` 之第二第三落点）；
 * 其余三样（色、人名、事目题）走 `textContent`／`style` 赋值，一律不解析标记。 */
function cmpMeetEvNode(color, name, evt) {
  const p = document.createElement("p");
  p.className = "cmp-meet-detail-ev";
  const dot = document.createElement("i");
  dot.style.background = color;
  p.appendChild(dot);
  const b = document.createElement("b");
  b.textContent = name;
  p.appendChild(b);
  p.appendChild(document.createTextNode(" · " + evt.title));
  p.appendChild(document.createElement("br"));
  const sp = document.createElement("span");
  sp.appendChild(mdInlineFrag(evt.summary || ""));
  p.appendChild(sp);
  const vsSum = vsFieldRow("events", evt.id, "summary", { ledger: true });   // 并观屏无页首句，记号行自缀账本句
  if (vsSum) p.appendChild(vsSum);
  return p;
}
/* 交会弹卡（点地图交会点或侧栏行）：定位地图到该地，展开两侧事件摘要，重复 B3 免责句 */
function cmpShowMeetings(placeId, list) {
  const pl = PLACES[placeId];
  if (pl && pl.lat != null && pl.lng != null) {
    const [px, py] = project(pl.lng, pl.lat);
    const b = cmp.box;
    if (b && (px < b.x || px > b.x + b.w || py < b.y || py > b.y + b.h)) {
      cmp.mode = "full";
      cmpApplyView({ x: 0, y: 0, w: MAP_W, h: MAP_H });
      cmpUpdateScope();
    }
  }
  document.querySelectorAll(".cmp-meet.selected").forEach(g => g.classList.remove("selected"));
  const g = cmp.svg && cmp.svg.querySelector('.cmp-meet[data-place="' + placeId + '"]');
  if (g) g.classList.add("selected");

  const wrap = document.createElement("div");
  wrap.className = "cmp-meet-detail";
  list.forEach(m => {
    const box = document.createElement("div");
    box.className = "cmp-meet-detail-item lv-" + m.level;
    const h = document.createElement("h4");
    const badge = m.level === "a" ? "同场（同一记载）" : (m.chain ? "同年同地 · 相邻记载" : "同年同地 · 可能相遇");
    h.textContent = yearLabel(m.year) + " · " + badge;
    box.appendChild(h);
    /* ★ r53：此二行原走 `innerHTML` 字符串拼接——**⚑H ④款明禁**（「落显示层之栏，其渲染须经
     *   一路，不得各处另写解析」），且 `evt.summary`／`personName()`／`evt.title` 三样数据
     *   俱被拼进 HTML 串里，与 `mdBoldFrag` 立条时所记「零 XSS 面」之律正相反。
     *   改为逐节点建之（`cmpMeetEvNode`），三事一并得：①④款所命之一路解析落地；
     *   ②`events.summary` 之二记法在此实渲；③注入面归零——数据不再有任何一条道进入标记。
     * ★ DOM 之形一字不改：仍是 `<i style="background:…">` ＋ `<b>名</b>` ＋ `" · "` ＋ 事目题
     *   ＋ `<br>` ＋ `<span>摘要</span>`，故 `styles.css` 之 `.cmp-meet-detail-ev` 一族选择器无须动。
     *   `<i>` 之底色仍由 `style.background` 设——那是**代码算出之国色**（`cmp.colorA/B` 出
     *   `resolveProtoColors()`），非数据之字；改走 `style.background = …` 之赋值，
     *   比拼进 `style="…"` 串里安全（属性值不再由字符串拼接而成）。 */
    box.appendChild(cmpMeetEvNode(cmp.colorA, personName(cmp.A), m.ea));
    box.appendChild(cmpMeetEvNode(cmp.colorB, personName(cmp.B), m.eb));
    if (m.level === "b" && m.tol) {
      const t = document.createElement("p");
      t.className = "cmp-meet-detail-tol";
      t.textContent = "跨年事件，在场判断已容忍 ±1 年（" + yearLabel(m.year) + " / " + yearLabel(m.year2) + "）。";
      box.appendChild(t);
    }
    box.appendChild(cmpEventPassages(m.ea));
    if (m.eb.id !== m.ea.id) box.appendChild(cmpEventPassages(m.eb));
    wrap.appendChild(box);
  });
  const dis = document.createElement("p");
  dis.className = "cmp-disclaimer in-card";
  dis.textContent = BINGUAN_DISCLAIMER;
  wrap.appendChild(dis);

  const title = (pl ? pl.ancient_name : placeId) + " · 交会（" + list.length + "）";
  // 手机端走底部抽屉；桌面走侧栏顶部内嵌卡
  if (window.matchMedia("(max-width: 680px)").matches || cmpZoom.active) {
    // 收起「交会一览」底部条，避免与详情抽屉在手机上叠底
    document.body.classList.remove("cmp-sheet-open");
    const st = $("#cmp-sheet-toggle");
    if (st) { st.setAttribute("aria-expanded", "false"); st.textContent = "交会一览 ▲"; }
    openDrawer(title, wrap);
  } else {
    cmpShowInlineDetail(title, wrap);
  }
}
function cmpEventPassages(e) {
  const frag = document.createDocumentFragment();
  const src = (e.source_ids || "").split(";").filter(Boolean)
    .map(id => (SRC_PREFIX[id[0]] || "") + (SOURCES[id] ? "·" + (SOURCES[id].title || id) : "")).filter(Boolean);
  if (src.length) {
    const p = document.createElement("p");
    p.className = "cmp-meet-src";
    p.textContent = "出处：" + src.join("；");
    frag.appendChild(p);
  }
  return frag;
}
function cmpShowInlineDetail(title, node) {
  const panel = $("#cmp-detail");
  panel.hidden = false;
  panel.textContent = "";
  const bar = document.createElement("div");
  bar.className = "cmp-detail-bar";
  const h3 = document.createElement("h3");
  h3.textContent = title;
  bar.appendChild(h3);
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "✕";
  close.setAttribute("aria-label", "关闭交会详情");
  close.addEventListener("click", () => {
    panel.hidden = true;
    document.querySelectorAll(".cmp-meet.selected").forEach(g => g.classList.remove("selected"));
  });
  bar.appendChild(close);
  panel.appendChild(bar);
  panel.appendChild(node);
  if (window.matchMedia("(max-width: 900px)").matches) panel.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

/* ---- 并观播放：双轨模式，接入统一引擎 player（r17；r17b 主钟改故事进度 sc；r18 交会常亮）。
 * 主钟 elapsed 线性映射到故事进度 sc（[scMin,scMax]）；两标记位置＝sc 的纯函数
 * cmpPositionAt(waypoints, sc)；交会锚整数 sc 作 beats——主钟精确落位交会刻即两人到交会地
 * （从构造上保证「钟到交会年 ⇔ 人到交会地」）。r18：经过即点亮该交会地并常亮至结束/重置，
 * 未经过者保持待亮态；不暂停、不闪烁、不打断行进。 */
function setMarkerXY(el, pos, alive, isRect, color) {
  if (!el) return;
  el.removeAttribute("hidden");
  if (isRect) {
    const s = parseFloat(el.getAttribute("width")) || 14;
    el.setAttribute("x", pos.x - s / 2); el.setAttribute("y", pos.y - s / 2);
  } else {
    el.setAttribute("cx", pos.x); el.setAttribute("cy", pos.y);
  }
  el.setAttribute("opacity", alive ? "1" : "0.28");        // 未生/已卒灰置
  el.setAttribute("stroke", alive ? color : "#9A9081");
}
function cmpRenderAtSc(sc) {
  const year = cmpClockYearAt(sc);
  const posA = cmpPositionAt(cmp.waypointsA, sc);
  const posB = cmpPositionAt(cmp.waypointsB, sc);
  const aliveA = (cmp.lifeA.lo == null || year >= cmp.lifeA.lo) && (cmp.lifeA.hi == null || year <= cmp.lifeA.hi);
  const aliveB = (cmp.lifeB.lo == null || year >= cmp.lifeB.lo) && (cmp.lifeB.hi == null || year <= cmp.lifeB.hi);
  setMarkerXY(cmp.markerA, posA, aliveA, false, cmp.colorA);
  setMarkerXY(cmp.markerB, posB, aliveB, true, cmp.colorB);
  const head = $("#cmp-playhead");
  if (head) {
    head.hidden = false;
    head.style.left = cmpAxisPct(year) + "%";
    const yr = $("#cmp-playyear");
    if (yr) yr.textContent = yearLabel(Math.round(year));
  }
  cmpCaption(year);
}
function cmpCaption(year) {
  const st = (life) => (life.lo != null && year < life.lo) ? "未生"
    : (life.hi != null && year > life.hi) ? "已卒" : "在世";
  setCaption("dual", yearLabel(Math.round(year)) + " · " +
    personName(cmp.A) + "（" + st(cmp.lifeA) + "） / " +
    personName(cmp.B) + "（" + st(cmp.lifeB) + "）");
}
/* 交会锚被标记经过：点亮该交会地（加 .lit → 常亮至结束/重置），不闪烁、不暂停、不打断行进。
 * 侧栏—地图一一对应、免责句、相邻记载分辨全部保留（在侧栏与弹卡内，见 cmpBuildSidebar/cmpShowMeetings）。 */
function cmpFireMeetingBeat(sync) {
  const g = cmp.svg && cmp.svg.querySelector('.cmp-meet[data-place="' + sync.place + '"]');
  if (g) g.classList.add("lit");        // 常亮留痕，无 setTimeout 清除、无脉冲
}
/* 播放开始/重置：进入「播放态」，全部交会点回到待亮态（清除上一轮 .lit） */
function cmpResetLit() {
  if (!cmp.svg) return;
  cmp.svg.classList.add("cmp-play-active");
  cmp.svg.querySelectorAll(".cmp-meet.lit").forEach(g => g.classList.remove("lit"));
}
function comparePlayCfg() {
  const scMin = cmp.scMin, scSpan = (cmp.scMax - cmp.scMin) || 1;
  const dur = Math.max(4000, Math.min(14000, scSpan * 900)); // 内容时长（1× 基准），唯一速度 0.5× 由引擎缩放；按 sc 跨度定时长
  const e2sc = (el) => scMin + (dur > 0 ? el / dur : 1) * scSpan;
  const sc2e = (sc) => (sc - scMin) / scSpan * dur;
  const beats = cmp.syncs.map(s => ({ key: s.idx, at: sc2e(s.idx), fire: () => cmpFireMeetingBeat(s) }));
  return {
    mode: "dual", dur, beats,
    onStart() { cmp.markerA.removeAttribute("hidden"); cmp.markerB.removeAttribute("hidden"); cmpResetLit(); },
    render(el) { cmpRenderAtSc(e2sc(el)); },
    onFinish() { setPlayBtnText("dual", PLAY_LABEL.idle); cmpCaptionFade(); }, // 结束保留 .lit（常亮留痕）
    onStop() { cmpCleanup(); },
  };
}
function cmpCaptionFade() { clearCaption("dual", false); }
function cmpCleanup() {
  clearCaption("dual", true);
  setPlayBtnText("dual", PLAY_LABEL.idle);
  const head = document.querySelector("#cmp-playhead"); if (head) head.hidden = true;
  if (cmp.svg) { cmp.svg.classList.remove("cmp-play-active"); // 退出播放态：交会点回常态（非待亮）
    cmp.svg.querySelectorAll(".cmp-meet.lit").forEach(g => g.classList.remove("lit")); }
}
function toggleComparePlay() {
  if (player.cfg && player.cfg.mode === "dual" && player.raf && !player.paused) {
    playerPause(); setPlayBtnText("dual", PLAY_LABEL.resume); return;
  }
  if (player.cfg && player.cfg.mode === "dual" && player.paused) {
    playerResume(); setPlayBtnText("dual", PLAY_LABEL.pause); return;
  }
  playerStart(comparePlayCfg());
  setPlayBtnText("dual", PLAY_LABEL.pause);
}

/* 并观全屏：复用 #map-overlay 容器与 bindZoomGesture（容器统一律，与地图/关系图全屏同机制）。
 * 移动（非克隆）并观 svg，使播放标记保持在同一活节点上继续行进。 */
const cmpZoom = { active: false, svg: null, vbW: MAP_W, vbH: MAP_H, minFrac: 0.2,
                  aspect: 0, box: null, pointers: new Map(), pinch: null, panStart: null, panDist: 0 };
function openCmpOverlay() {
  if (!cmp.svg) return;
  const overlay = $("#map-overlay");
  overlay.setAttribute("aria-label", "并观地图全屏查看");
  setOverlayHint("拖移平移 · 滚轮/双指缩放 · 点交会点看详情");
  const body = $("#map-overlay-body");
  body.textContent = "";
  body.appendChild(cmp.svg);
  overlay.hidden = false;
  document.body.classList.add("no-scroll");
  cmpZoom.active = true;
  mountCaption("dual");  // 字幕条派生式重挂入全屏容器（须在 body 清空与 cmpZoom.active 置位之后）
  cmpZoom.svg = cmp.svg;
  cmpZoom.vbW = MAP_W; cmpZoom.vbH = MAP_H; cmpZoom.aspect = 0;
  cmpZoom.pointers = new Map(); cmpZoom.pinch = null; cmpZoom.panStart = null; cmpZoom.panDist = 0;
  const start = cmp.mode === "fit" ? cmp.fitBox : { x: 0, y: 0, w: MAP_W, h: MAP_H };
  cmpZoom.box = { ...start };
  cmp.svg.setAttribute("viewBox", start.x + " " + start.y + " " + start.w + " " + start.h);
  mountOverlayControls("dual");   // 须在上面 body.textContent="" 之后（重建即在新容器内挂新节点）
  $("#btn-overlay-close").focus();
}
function closeCmpOverlay() {
  if (drawer.open) closeDrawer();
  const overlay = $("#map-overlay");
  overlay.hidden = true;
  overlay.setAttribute("aria-label", "地图全屏查看");
  setOverlayHint("拖移平移 · 滚轮/双指缩放 · 点击地点看详情");
  document.body.classList.remove("no-scroll");
  unmountOverlayControls();
  cmpZoom.active = false;
  if (cmp.svg) $("#cmp-canvas").appendChild(cmp.svg);
  mountCaption("dual");  // 字幕条派生式重挂回内嵌图框（须在 cmpZoom.active 清零之后）
  cmpApplyView(cmp.mode === "fit" ? cmp.fitBox : { x: 0, y: 0, w: MAP_W, h: MAP_H });
}

/* ---------- 屏4 资料库 ---------- */
function renderLibrary() {
  document.querySelectorAll(".lib-tabs button").forEach(btn => {
    btn.setAttribute("aria-selected", String(btn.dataset.tab === state.tab));
  });
  const input = $("#lib-search");
  if (input.value !== state.q) input.value = state.q;
  input.placeholder = state.tab === "people" ? LIB_PEOPLE_PLACEHOLDER : "关键词过滤…";
  renderLibList();
}
/* ---------- 资料库「人物」签（r61-N；裁二百二十二 ①-2） ----------
 * 全库一表：名、国（people.state）、身份（people.role）、所系事数、一级之标。
 * ★ 点入即走，不开详情：一级 → 其时间线；二级 → 其关系页（ego），其「所系之事」列在关系详情之末
 *   （见 relEventsNode）。落法一律调 goSearchPerson——全站搜索人物组、考据之链已用此式，**不另立一判**。
 * ★ 检索面收窄为名、别名、国、身份四栏：他签逐栏全文检，而人物行之 notes／relations 是长篇考订，
 *   检「晋」会把只在注文里提到晋的齐人、楚人一并捞出——「按国筛」即于此框书国名，故须只检这四栏。
 * ★ 事数＝其人 event_people 行数（与抽屉「所系之事」之条数同一出处，见 libPeopleEvtN）。
 * 次序：分区（panoStateKey，与首页分区、全景环同一函数）依 STATE_ORDER，未列之国随后按字序；
 *   区内一级在前（依名册序）、二级随后（依 id）——一律可复算，不靠数据行序。 */
const LIB_PEOPLE_PLACEHOLDER = "名、国或身份，如「晋」";
function libPeopleEvtN() {
  const n = new Map();
  for (const l of DATA.event_people) n.set(l.person_id, (n.get(l.person_id) || 0) + 1);
  return n;
}
function libPeopleRows(q) {
  const ord = (p) => { const k = panoStateKey(p), i = STATE_ORDER.indexOf(k); return [i < 0 ? STATE_ORDER.length : i, k]; };
  const rows = [...DATA.people].sort((a, b) => {
    const [ia, ka] = ord(a), [ib, kb] = ord(b);
    return (ia - ib) || ka.localeCompare(kb) ||
      (isProto(b.id) - isProto(a.id)) || (protoRank(a.id) - protoRank(b.id)) || a.id.localeCompare(b.id);
  });
  if (!q) return rows;
  return rows.filter(p => [p.name, p.alt_names, p.state, p.role].filter(Boolean).join(" ").toLowerCase().includes(q));
}
/* 自人物签切回他签：说明栏复归 index.html 之静态初态（其文与之逐字同），不留人物签之说明 */
function libDetailReset(panel) {
  delete panel.dataset.hint;
  panel.textContent = "";
  const h3 = document.createElement("h3");
  h3.textContent = "条目详情";
  const p = document.createElement("p");
  p.className = "map-status";
  p.textContent = "从左侧选一条资料。";
  panel.appendChild(h3);
  panel.appendChild(p);
}
function libPeopleHint(panel) {
  panel.dataset.hint = "people";
  panel.textContent = "";
  const h3 = document.createElement("h3");
  h3.textContent = "人物";
  const p = document.createElement("p");
  p.className = "map-status";
  const n1 = DATA.people.filter(r => isProto(r.id)).length;
  p.textContent = "全库 " + DATA.people.length + " 人：一级 " + n1 + "、二级 " + (DATA.people.length - n1) + "。" +
    "点一人即入——一级入其时间线；二级入其关系页，其所系之事列于关系详情之末。" +
    (RETAINED_PAGES.some(m => PEOPLE[m.id]) ? "旧为一级而留页者，条下另有其时间线、地图之链。" : "");
  panel.appendChild(h3);
  panel.appendChild(p);
}
function libRows() {
  const q = state.q.trim().toLowerCase();
  if (state.tab === "people") return libPeopleRows(q);
  const rows = DATA[state.tab] || [];
  if (!q) return rows;
  return rows.filter(r =>
    Object.values(r).filter(v => typeof v === "string").join(" ").toLowerCase().includes(q));
}
function srcTypeOf(id) {
  return SRC_PREFIX[(id || "")[0]] || "其他";
}
function renderLibList() {
  const list = $("#lib-list");
  list.textContent = "";
  const rows = libRows();
  if (state.tab === "people") libPeopleHint($("#lib-detail"));
  else if ($("#lib-detail").dataset.hint === "people") libDetailReset($("#lib-detail"));
  if (!rows.length) {
    const li = document.createElement("li");
    li.className = "lib-empty";
    li.textContent = "没有匹配的条目。";
    list.appendChild(li);
    return;
  }
  let evtN = null;   // 人物签之事数表，惰性建一次
  for (const r of rows) {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button";
    b.className = "lib-item";
    const title = document.createElement("strong");
    const sub = document.createElement("span");
    sub.className = "lib-sub";
    if (state.tab === "background") {
      title.textContent = r.item;
      sub.textContent = [r.category, r.certainty].filter(Boolean).join(" · ");
    } else if (state.tab === "archaeology") {
      title.textContent = r.site;
      sub.textContent = [r.related_state, r.period, r.certainty].filter(Boolean).join(" · ");
    } else if (state.tab === "people") {
      const n = (evtN || (evtN = libPeopleEvtN())).get(r.id) || 0;
      b.classList.add("lib-person");
      b.dataset.proto = isProto(r.id) ? "1" : "0";
      title.textContent = r.name;
      if (isProto(r.id)) {
        const mk = document.createElement("span");
        mk.className = "lib-proto-mark";
        mk.textContent = "一级";
        title.appendChild(mk);
      }
      sub.textContent = [r.state, r.role, "所系之事 " + n].filter(Boolean).join(" · ");
      b.title = isProto(r.id) ? "入其时间线"
        : isRetained(r.id) ? "入其关系页（其人旧为一级，时间线与地图留页，见本条之链）"
        : "入其关系页（二级人物无个人时间线与地图，所系之事列于关系详情）";
    } else {
      title.textContent = r.title;
      sub.textContent = [srcTypeOf(r.id), r.section].filter(Boolean).join(" · ");
    }
    b.appendChild(title);
    b.appendChild(sub);
    b.dataset.libId = r.id;               // 身份标记：供搜索落锚按 id 取节点（design_notes §7.1 相一）
    if (state.tab === "people") b.addEventListener("click", () => goSearchPerson(r.id));
    else b.addEventListener("click", () => showLibDetail(r, b));
    li.appendChild(b);
    // r62-W：留页名单中人，条下加「时间线／地图」之链（主钮之落法不改：二级照旧入其关系页）
    if (state.tab === "people" && isRetained(r.id) && hasPersonPage(r.id)) li.appendChild(pageLinksNode(r.id, "lib-page-links"));
    list.appendChild(li);
  }
  consumeLibSpot(list, rows);
}
/* 全站搜索「文献」组的落锚（r27）：展开该条详情、闪一下、滚到可见。
 * 断言口径守 design_notes §7.3——落点类功能必须断到像素，故此处走 spotScrollInto（双 rAF），
 * 与时间线/编年两处落锚同一条路径，不另写一份。 */
function consumeLibSpot(list, rows) {
  if (!pendingSpot || pendingSpot.view !== "library" || pendingSpot.type !== "source") return;
  const sid = pendingSpot.sid;
  const btn = list.querySelector('[data-lib-id="' + sid + '"]');
  const row = rows.find(r => r.id === sid);
  if (!btn || !row) return;               // 不在当前页签/被筛掉：留着 pendingSpot 由 render 清
  pendingSpot = null;
  const mobile = window.matchMedia("(max-width: 680px)").matches;
  showLibDetail(row, btn);
  btn.classList.add("spotlight");
  setTimeout(() => btn.classList.remove("spotlight"), 2400);
  /* 窄屏详情在列表之下（单栏纵排），故落锚取详情面板；桌面双栏取列表内的那一行。
   * showLibDetail 自带的窄屏滚动是单 rAF——那条路径原本只由「读者点击」触发（无 hash 导航，
   * 不受 §7.3 那一帧之争影响），本处却是导航之后，故此处一律另走双 rAF 的 spotScrollInto。 */
  spotScrollInto(mobile ? $("#lib-detail") : btn, btn);
}
function showLibDetail(r, srcCard) {
  const panel = $("#lib-detail");
  panel.textContent = "";
  // 手机端（<680px）单栏纵排：点卡后详情在列表下方，给醒目「返回列表」并滚动直达（Xiangtao 反馈 4）。
  // 桌面双栏此按钮 display:none，布局零变化。
  const mobile = window.matchMedia("(max-width: 680px)").matches;
  if (mobile && srcCard) {
    const back = document.createElement("button");
    back.type = "button";
    back.className = "lib-back";
    back.textContent = "× 返回列表";
    back.addEventListener("click", () => {
      // 列表未重绘，其滚动位置天然保留；滚回原卡片并聚焦
      srcCard.scrollIntoView({ block: "center", behavior: "smooth" });
      srcCard.focus({ preventScroll: true });
    });
    panel.appendChild(back);
  }
  const h3 = document.createElement("h3");
  const dl = document.createElement("dl");
  /* r53 ⚑H 扩施：本助手（资料库详情）所渲之栏内含 `sources.notes`（426／315）与
   * `archaeology.summary`（6／2），故 `dd` 之文改经 `mdInlineFrag()` 一路（④款）。
   * ★ 其余十三行之值（类别、证据、确定性、来源、时期、位置、篇章、性质、类型、相关国、
   *   `background.summary` 等）**二记法俱零处**，经同一函数返回恰好一个文本节点，DOM 与旧版全等。
   * ★ 由代码拼出之值（`srcNames()` 之书名串、「（前缀 X）」之属）亦然：其中之全角括号与分号
   *   不是 markdown 记号，不受影响。
   * ⚠ **一处界须记明，不遮掩**：此路与 r51 引文页脚之处置**不同**——彼处源题被排在 markdown 域之外
   *   （「书名号里的星号是书名之一部分」），此处 `row("来源", srcNames(...))` 之书名串却**在域内**。
   *   今日无差（`sources.title` 二记法俱零处，2026-09-25 实测），故不为此另立分流；
   *   他日若书名内实到记号，此处须与页脚同办——**登记其为已知之界，非已治之事**。 */
  const row = (dt, dd, vs) => {
    if (!dd) return;
    const t = document.createElement("dt"); t.textContent = dt;
    const d = document.createElement("dd"); d.appendChild(mdInlineFrag(dd));
    if (vs) d.appendChild(vs);   // r60-B 续：记号挂在其栏之文之旁（栏文不渲染则无从挂，不挂）
    dl.appendChild(t); dl.appendChild(d);
  };
  const srcNames = (ids) => (ids || "").split(";").map(s => s.trim()).filter(Boolean)
    .map(id => (SOURCES[id] ? SOURCES[id].title : id)).join("；");
  if (state.tab === "background") {
    h3.textContent = r.item;
    row("类别", r.category);
    row("概要", r.summary);
    row("证据", r.evidence);
    row("确定性", r.certainty);
    row("来源", srcNames(r.source_ids));
  } else if (state.tab === "archaeology") {
    h3.textContent = r.site;
    row("相关国", r.related_state);
    row("时期", r.period);
    row("位置", r.location);
    row("概要", r.summary);
    row("确定性", r.certainty);
    row("来源", srcNames(r.source_ids));
  } else {
    h3.textContent = r.title;
    row("类型", srcTypeOf(r.id) + "（前缀 " + (r.id || "")[0] + "）");
    row("篇章", [r.work, r.section].filter(Boolean).join(" · "));
    row("性质", [r.category, r.source_type].filter(Boolean).join(" · "));
    row("说明", r.notes, vsFieldRow("sources", r.id, "notes", { ledger: true }));
  }
  panel.appendChild(h3);
  panel.appendChild(dl);
  if (state.tab === "sources" && r.url) {
    const a = document.createElement("a");
    a.href = r.url;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = "查看原文（外部链接）";
    panel.appendChild(a);
  }
  // 手机端：平滑滚动至详情并轻微高亮渐隐，让读者确认「这就是响应」
  if (mobile && srcCard) {
    panel.classList.remove("flash");
    void panel.offsetWidth; // 重启动画
    panel.classList.add("flash");
    requestAnimationFrame(() => panel.scrollIntoView({ block: "start", behavior: "smooth" }));
  }
}

/* ---------- 屏5 关系图谱：默认「以人为中心」ego 视图，可沿关系网游走；
 * 全景保留为次级入口（分组环形布局），加「仅主角边」过滤。零依赖。 ---------- */
const REL_COLORS = {
  "亲属-直系": "#A9622B", "亲属-同辈": "#C79E7E", "婚姻": "#BC4433", "君臣": "#56707E",
  "拥立": "#44766B", "敌对": "#35302A", "师友": "#8A6D1F", "其他": "#8A8072",
};
/* 全景环形排位序：同国节点连续成弧，有主角之国另铺国色底晕。
 * r21 增「陈」（宋已在列）——宋、陈相邻置末，与首页分区末两位一致。
 * r27 增「吴」「越」置末：吴为该轮新立之国色家族（铺底晕），越其时尚无主角、只为使其人不落
 * 「未列之国」的末槽而与吴分离——吴越比邻，环上亦令其相接。未列之国仍按原规则排在最后。
 * r28 越亦立国色家族并有主角（勾践），此序不动即已就位——**当初为它留的槽，正是它现在的槽**。 */
const STATE_ORDER = ["齐", "鲁", "郑", "晋", "周", "卫", "楚", "秦", "曹", "许", "申", "宋", "陈", "吴", "越"];
const SIDE_TYPES = ["君臣", "拥立", "敌对", "师友", "其他"];
const isProto = (pid) => PROTAGONISTS.some(m => m.id === pid);

/* ----- 同对人物并线（r10）：一对人物只画一条边；多重关系加数字徽记，
 * 关系卡按类型列出全部关系。可靠度虚线：该对全部关系皆非 high 才虚线（规则详注入卡内）。 ----- */
const REL_TYPE_ORDER = Object.keys(REL_COLORS);
function relTypeRank(t) {
  const i = REL_TYPE_ORDER.indexOf(t);
  return i < 0 ? REL_TYPE_ORDER.length : i;
}
function sortRelsByType(rels) {
  return [...rels].sort((a, b) => relTypeRank(a.rel_type) - relTypeRank(b.rel_type) || a.id.localeCompare(b.id));
}
/* 过滤条件下把 relations 归组为 [{a, b, rels}]，rels 已按类型排序（首条定边色） */
function groupRelPairs(filter) {
  const pairs = new Map();
  for (const rel of DATA.relations) {
    if (filter && !filter(rel)) continue;
    const key = [rel.person_a, rel.person_b].sort().join("|");
    if (!pairs.has(key)) pairs.set(key, { a: rel.person_a, b: rel.person_b, rels: [] });
    pairs.get(key).rels.push(rel);
  }
  for (const p of pairs.values()) p.rels = sortRelsByType(p.rels);
  return [...pairs.values()];
}
/* 某人的全部一度关系（两端皆在库中）——全屏点节点时供抽屉列出，口径同 ego 侧栏 */
const relsTouching = (pid) => DATA.relations.filter(r =>
  (r.person_a === pid || r.person_b === pid) && PEOPLE[r.person_a] && PEOPLE[r.person_b]);
const pairDashed = (rels) => !rels.some(r => r.reliability === "high");
const pairTip = (rels) => rels.map(r =>
  personName(r.person_a) + " ·" + r.rel_label + "· " + personName(r.person_b) +
  (r.source_note ? "（" + r.source_note + "）" : "")).join("\n");
/* 多重关系数字徽记（置于边中点，点击同边） */
function edgeBadgeEl(x, y, n, color, onOpen) {
  const NS = "http://www.w3.org/2000/svg";
  const g = document.createElementNS(NS, "g");
  g.setAttribute("class", "edge-multi");
  const c = document.createElementNS(NS, "circle");
  c.setAttribute("cx", x); c.setAttribute("cy", y); c.setAttribute("r", 7.2);
  c.setAttribute("fill", "#FBF7EC");
  c.setAttribute("stroke", color);
  c.setAttribute("stroke-width", "1.3");
  g.appendChild(c);
  const t = document.createElementNS(NS, "text");
  t.setAttribute("x", x); t.setAttribute("y", y + 3.2);
  t.setAttribute("text-anchor", "middle");
  t.textContent = String(n);
  g.appendChild(t);
  g.addEventListener("click", onOpen);
  return g;
}
const relView = {
  mode: "ego",           // ego=以人为中心 | pano=全景
  center: null,          // 当前中心人物
  stack: [],             // 游走历史（面包屑）
  collapsed: new Set(),  // ego 两侧折叠的分组（窄屏默认全折叠）
  collapsedInit: false,
  protoOnly: false,      // 全景「仅主角边」
  showAll: false,        // 全景「显示全部」：false=只画主角（默认），true=全库（r24a-2 裁定②b）
  nodes: new Map(), edges: [], focus: null, isolated: new Set(), // 全景态
  detailReg: [],         // 每次绘图重建：边索引→该并线的 rels，供全屏克隆体按 data-detail 重绑抽屉
};

function renderRelations() {
  buildRelLegend();
  if (!relView.collapsedInit) {
    relView.collapsedInit = true;
    if (window.matchMedia("(max-width: 680px)").matches) {
      for (const t of SIDE_TYPES) relView.collapsed.add(t);
    }
  }
  // 路由即语义：#/p/X/relations → 以 X 为中心 ego；#/relations?ego=Y → 以 Y 为中心（r61-V）；
  // #/relations → 全景（带「仅主角边」过滤器）。
  if (state.person) { relView.mode = "ego"; relView.center = state.person; relView.stack = []; }
  else if (state.ego) {
    /* 面包屑之续：址之中心即今中心者（同址重绘）照留其屑；在屑中者（后退至游走之前一人）截至其前；
     * 余者（直开、自他页来）屑归空。 */
    if (!(relView.mode === "ego" && relView.center === state.ego)) {
      const k = relView.mode === "ego" ? relView.stack.lastIndexOf(state.ego) : -1;
      relView.stack = k >= 0 ? relView.stack.slice(0, k) : [];
      relView.center = state.ego;
    }
    relView.mode = "ego";
  }
  else relView.mode = "pano";
  pendingSpot = null; // 旧式「搜索直达 ego」之 pendingSpot 已由 `?ego=` 代之（r61-V），此处只清残留
  // 不识之 ego（`#/relations?ego=<库中无此人>`）落全景，址就地改为所示（不增历史条目）
  if (!state.person) {
    const want = relHashNow();
    if (want !== location.hash) history.replaceState(null, "", want);
  }
  drawRel();
}
/* r61-V：关系页之址＝其所示（裁二百二十八 三）。
 * - 以人为中心：所在为 `#/p/X/relations` 且中心仍是 X → 其址一字不变（一级之路由不动）；
 *   余者一律 `#/relations?ego=<中心>`——一级二级同式，故其人日后升降，旧链仍落其人。
 * - 全景：`#/relations`。 */
function relHashNow() {
  if (relView.mode === "ego" && relView.center) {
    if (state.person && relView.center === state.person) return buildHash(state.person, "relations");
    return buildHash(null, "relations", null, null, relView.center);
  }
  return buildHash(null, "relations");
}
/* 页内游走（点节点重绘、面包屑、◀ 返回、全景⇄以人为中心）之后，把今之所示记入历史：
 * 用 pushState 而不走 setHash——后者经 hashchange→render，会关抽屉与全屏浮层、回顶，改了游走之手感；
 * pushState 不触 hashchange，图已由 drawRel 画好，只补其址。浏览器「后退」则照常经 popstate→render，
 * 由 renderRelations 按址复其中心。滚动之记照 render 之例：离址前存其 scrollY，prevHash 随之。 */
function relSyncHash() {
  if (state.view !== "relations") return;
  const next = relHashNow();
  if (next === location.hash) return;
  if (prevHash !== null) scrollMem.set(prevHash, window.scrollY);
  history.pushState(null, "", next);
  prevHash = location.hash;
  state = parseHash();
  renderPersonNav(pageMeta(personCtx));
}
function drawRel() {
  if (relView.mode === "ego" && !relView.center) relView.mode = "pano";
  updateRelToolbar();
  if (relView.mode === "ego") drawEgoGraph(relView.center);
  else drawPanoGraph();
}
function relRecenter(pid) {
  if (!PEOPLE[pid]) return;
  if (relView.mode === "ego" && pid === relView.center) return;
  if (relView.mode === "ego" && relView.center) {
    relView.stack.push(relView.center);
    if (relView.stack.length > 30) relView.stack.shift();
  }
  relView.center = pid;
  relView.mode = "ego";
  drawRel();
  relSyncHash();
}
function updateRelToolbar() {
  const ego = relView.mode === "ego";
  $("#btn-rel-back").hidden = !(ego && relView.stack.length);
  /* 「仅主角边」只在「显示全部」时有意义——默认主角环上每条边两端皆主角，
   * 该过滤器恒为空操作，故一并隐去，不给读者一个点了没反应的勾选框（r24a-2）。 */
  $("#rel-filter-label").hidden = ego || !relView.showAll;
  const showAllLabel = $("#rel-showall-label");
  showAllLabel.hidden = ego;
  $("#rel-showall-text").textContent = "显示全部 " + DATA.people.length + " 人";
  $("#rel-show-all").checked = relView.showAll;
  const modeBtn = $("#btn-rel-mode");
  const panoN = panoPeople().length;
  modeBtn.textContent = ego ? "全景 " + panoN + (relView.showAll ? " 人" : " 主角") : "◎ 以人为中心";
  modeBtn.setAttribute("aria-pressed", String(!ego));
  const crumbs = $("#rel-crumbs");
  crumbs.textContent = "";
  if (!ego) {
    const s = document.createElement("span");
    s.className = "crumb-cur";
    /* 关系计数随「显示全部」与「仅主角边」双重过滤动态变化。
     * 口径与绘图一致：两端皆须在**环上**（r24a-2 起环上未必是全库，见 panoPeople），
     * 旧版只判「两端皆在库中」，主角默认态下会报出画不出来的边。 */
    const shown = new Set(panoPeople().map(p => p.id));
    const nEdges = DATA.relations.filter(r =>
      shown.has(r.person_a) && shown.has(r.person_b) &&
      (!relView.protoOnly || isProto(r.person_a) || isProto(r.person_b))).length;
    s.textContent = "全景 · " + shown.size + (relView.showAll ? " 人 · " : " 主角 · ") +
      nEdges + " 条关系" +
      (relView.protoOnly ? "（仅主角边）" : "") +
      (relView.showAll ? "" : "（默认只列主角，勾「显示全部」见全库）");
    crumbs.appendChild(s);
    return;
  }
  const trail = [...relView.stack, relView.center];
  const shown = trail.slice(-5);
  const base = trail.length - shown.length;
  const sep = (txt) => {
    const e = document.createElement("span");
    e.className = "crumb-sep";
    e.textContent = txt;
    return e;
  };
  if (base > 0) crumbs.appendChild(sep("… ›"));
  shown.forEach((pid, i) => {
    if (i) crumbs.appendChild(sep("›"));
    if (i === shown.length - 1) {
      const cur = document.createElement("span");
      cur.className = "crumb-cur";
      cur.setAttribute("aria-current", "true");
      cur.textContent = personName(pid);
      crumbs.appendChild(cur);
    } else {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = personName(pid);
      const k = base + i;
      b.addEventListener("click", () => {
        relView.stack = trail.slice(0, k);
        relView.center = trail[k];
        relView.mode = "ego";
        drawRel();
        relSyncHash();
      });
      crumbs.appendChild(b);
    }
  });
}
function buildRelLegend() {
  const box = $("#rel-legend");
  box.textContent = "";
  for (const [type, color] of Object.entries(REL_COLORS)) {
    const s = document.createElement("span");
    const i = document.createElement("i");
    i.style.borderTopColor = color;
    s.appendChild(i);
    s.appendChild(document.createTextNode(type));
    box.appendChild(s);
  }
  const dash = document.createElement("span");
  dash.className = "rel-legend-dash";
  dash.textContent = "虚线＝可靠度中/低 · 数字＝多重关系（点开看）";
  box.appendChild(dash);
}
/* ----- ego 视图：中轴纵向家系 + 两侧按类型分组的其余一度关系 ----- */
function egoModel(pid) {
  const edges = DATA.relations.filter(r =>
    (r.person_a === pid || r.person_b === pid) && PEOPLE[r.person_a] && PEOPLE[r.person_b]);
  const fam = { grandparents: [], parents: [], siblings: [], spouses: [], children: [], grandchildren: [] };
  const side = new Map();         // rel_type -> Map(person -> rels)
  const sideHome = new Map();     // person -> 首见分组的 rels（同人多类型边并入一个节点，如周桓王之于郑庄公）
  const pushU = (arr, id) => { if (id !== pid && !arr.includes(id)) arr.push(id); };
  for (const r of edges) {
    const other = r.person_a === pid ? r.person_b : r.person_a;
    const otherIsSubject = r.person_a === other; // 约定：person_a 是 rel_label 的主语
    if (r.rel_type === "亲属-直系" && (r.rel_label === "父" || r.rel_label === "母")) {
      pushU(otherIsSubject ? fam.parents : fam.children, other);
    } else if (r.rel_type === "亲属-直系" && (r.rel_label === "祖父" || r.rel_label === "祖母")) {
      pushU(otherIsSubject ? fam.grandparents : fam.grandchildren, other);
    } else if (r.rel_type === "亲属-同辈") {
      pushU(fam.siblings, other);
    } else if (r.rel_type === "婚姻") {
      pushU(fam.spouses, other);
    } else {
      if (sideHome.has(other)) { sideHome.get(other).push(r); continue; }
      const t = SIDE_TYPES.includes(r.rel_type) ? r.rel_type : "其他";
      if (!side.has(t)) side.set(t, new Map());
      const m = side.get(t);
      if (!m.has(other)) m.set(other, []);
      m.get(other).push(r);
      sideHome.set(other, m.get(other));
    }
  }
  // 沿家系再推一代：父母之父母＝祖辈，子女之子女＝孙辈（连边本身在库中，照常绘出）
  for (const r of DATA.relations) {
    if (r.rel_type !== "亲属-直系" || (r.rel_label !== "父" && r.rel_label !== "母")) continue;
    if (!PEOPLE[r.person_a] || !PEOPLE[r.person_b]) continue;
    if (fam.parents.includes(r.person_b)) pushU(fam.grandparents, r.person_a);
    if (fam.children.includes(r.person_a)) pushU(fam.grandchildren, r.person_b);
  }
  // 家系已占位者不再入侧组（其非家系边直接画到家系节点上，如襄公·私通·文姜）
  const famSet = new Set([pid, ...fam.grandparents, ...fam.parents, ...fam.siblings,
                          ...fam.spouses, ...fam.children, ...fam.grandchildren]);
  for (const [t, m] of [...side]) {
    for (const id of [...m.keys()]) if (famSet.has(id)) m.delete(id);
    if (!m.size) side.delete(t);
  }
  return { edges, fam, side };
}

/* 返回 {d, mx, my}：d 为路径，(mx,my) 为路径中点（二次曲线 t=.5 处），供多重徽记落位 */
function quadPath(x1, y1, cx, cy, x2, y2) {
  return {
    d: "M" + x1 + " " + y1 + " Q" + cx + " " + cy + " " + x2 + " " + y2,
    mx: 0.25 * x1 + 0.5 * cx + 0.25 * x2,
    my: 0.25 * y1 + 0.5 * cy + 0.25 * y2,
  };
}
function relEdgePath(x1, y1, x2, y2, famArc) {
  // 同排/近水平边走弧线（家系弧向上、其余向下），避免横穿同排节点
  if (Math.abs(y2 - y1) < (famArc ? 8 : 34)) {
    const off = 44 + Math.abs(x2 - x1) * 0.06;
    return quadPath(x1, y1, (x1 + x2) / 2, (y1 + y2) / 2 + (famArc ? -off : off), x2, y2);
  }
  return { d: "M" + x1 + " " + y1 + " L" + x2 + " " + y2, mx: (x1 + x2) / 2, my: (y1 + y2) / 2 };
}

function drawEgoGraph(pid) {
  const NS = "http://www.w3.org/2000/svg";
  relView.detailReg = []; // 本次绘图的边→rels 注册表（供全屏克隆体重绑）
  const { edges, fam, side } = egoModel(pid);

  // 侧组分列：按固定类型序贪心放入较矮一侧
  const sideCols = { left: [], right: [] };
  const colH = { left: 0, right: 0 };
  for (const t of SIDE_TYPES) {
    if (!side.has(t)) continue;
    const collapsed = relView.collapsed.has(t);
    const h = 40 + (collapsed ? 0 : side.get(t).size * 44) + 14;
    const col = colH.left <= colH.right ? "left" : "right";
    sideCols[col].push({ type: t, entries: side.get(t), collapsed });
    colH[col] += h;
  }
  const hasSide = sideCols.left.length + sideCols.right.length > 0;
  const anyExpanded = [...sideCols.left, ...sideCols.right].some(g => !g.collapsed);

  // 画布宽度按内容自适应（窄屏折叠侧组后中轴占满可视宽）
  const nSib = fam.siblings.length, nSp = fam.spouses.length;
  const egoHalf = Math.max(
    150 + Math.max(0, nSib - 1) * 104 + (nSib ? 60 : 0),
    150 + Math.max(0, nSp - 1) * 132 + (nSp ? 60 : 0));
  let rowHalf = 0;
  for (const row of [fam.grandparents, fam.parents, fam.children, fam.grandchildren]) {
    if (row.length) rowHalf = Math.max(rowHalf, (row.length - 1) / 2 * 168 + 60);
  }
  const centerHalf = Math.max(230, egoHalf, rowHalf);
  const sideW = anyExpanded ? 250 : (hasSide ? 130 : 40);
  const W = Math.min(1500, 2 * (centerHalf + sideW));
  const CX = W / 2;
  const LX = anyExpanded ? 100 : 70;
  const RX = W - LX;

  // 家系行（只保留出现的世代，中轴纵向）
  const rows = [];
  if (fam.grandparents.length) rows.push({ ids: fam.grandparents, kind: "gp" });
  if (fam.parents.length) rows.push({ ids: fam.parents, kind: "parents" });
  rows.push({ ids: [...fam.siblings, pid, ...fam.spouses], kind: "ego" });
  if (fam.children.length) rows.push({ ids: fam.children, kind: "children" });
  if (fam.grandchildren.length) rows.push({ ids: fam.grandchildren, kind: "gc" });
  let y0 = 96;
  const STEP = 118;
  const egoIdx = rows.findIndex(r => r.kind === "ego");
  if (hasSide && y0 + egoIdx * STEP < 205) y0 += 205 - (y0 + egoIdx * STEP);

  const placed = new Map(); // pid -> {x, y, side?, col?, rels?}
  rows.forEach((row, ri) => {
    const y = y0 + ri * STEP;
    if (row.kind === "ego") {
      placed.set(pid, { x: CX, y });
      fam.siblings.forEach((id, i) => placed.set(id, { x: CX - 150 - i * 104, y }));
      fam.spouses.forEach((id, i) => placed.set(id, { x: CX + 150 + i * 132, y }));
    } else {
      const x0 = CX - 168 * (row.ids.length - 1) / 2;
      row.ids.forEach((id, i) => placed.set(id, { x: x0 + i * 168, y }));
    }
  });

  // 侧组节点与表头位置
  const sideMeta = [];
  for (const col of ["left", "right"]) {
    let y = 92;
    const x = col === "left" ? LX : RX;
    for (const g of sideCols[col]) {
      sideMeta.push({ type: g.type, entries: g.entries, collapsed: g.collapsed, x, headY: y, col });
      y += 40;
      if (!g.collapsed) {
        for (const [id, rels] of g.entries) {
          placed.set(id, { x, y, side: true, col, rels });
          y += 44;
        }
      }
      y += 14;
    }
  }
  const H = Math.max(y0 + (rows.length - 1) * STEP + 96,
                     92 + Math.max(colH.left, colH.right) + 30, 430);

  const canvas = $("#rel-canvas");
  canvas.textContent = "";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 " + W + " " + H);
  canvas.appendChild(svg);
  const edgeLayer = document.createElementNS(NS, "g");
  const nodeLayer = document.createElementNS(NS, "g");
  svg.appendChild(edgeLayer);
  svg.appendChild(nodeLayer);

  // 边：库中任意一对、两端都已落位者皆画（家系内部与两侧人物间的边一并呈现）；
  // 同对人物并为一线，多重关系加数字徽记（r10）
  const badgeLayer = document.createElementNS(NS, "g");
  for (const pair of groupRelPairs()) {
    const A = placed.get(pair.a), B = placed.get(pair.b);
    if (!A || !B) continue;
    const first = pair.rels[0];
    const famArc = ["亲属-直系", "亲属-同辈", "婚姻"].includes(first.rel_type);
    const touches = pair.a === pid || pair.b === pid;
    let seg;
    if ((A.side ? 1 : 0) + (B.side ? 1 : 0) === 1) {
      // 侧组边：弧线向外侧让开家系行，避免横穿同排节点与名签
      const S = A.side ? A : B, T = A.side ? B : A;
      const bow = Math.max(24, Math.abs(T.x - S.x) * 0.12);
      seg = quadPath(S.x, S.y, (S.x + T.x) / 2, S.y + (S.y <= T.y ? -bow : bow), T.x, T.y);
    } else {
      seg = relEdgePath(A.x, A.y, B.x, B.y, famArc);
    }
    const color = REL_COLORS[first.rel_type] || "#8A8072";
    const path = document.createElementNS(NS, "path");
    path.setAttribute("d", seg.d);
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", color);
    path.setAttribute("stroke-width", touches ? "2.4" : "1.4");
    path.style.opacity = touches ? "0.9" : "0.4";
    path.setAttribute("class", "rel-edge");
    if (pairDashed(pair.rels)) path.setAttribute("stroke-dasharray", "5 4");
    const tip = document.createElementNS(NS, "title");
    tip.textContent = pairTip(pair.rels);
    path.appendChild(tip);
    const di = relView.detailReg.push(pair.rels) - 1;
    path.dataset.detail = di;
    const open = () => showRelDetail(pair.rels, null);
    path.addEventListener("click", open);
    edgeLayer.appendChild(path);
    if (pair.rels.length > 1) {
      const badge = edgeBadgeEl(seg.mx, seg.my, pair.rels.length, color, open);
      badge.dataset.detail = di;
      const btip = document.createElementNS(NS, "title");
      btip.textContent = pairTip(pair.rels);
      badge.appendChild(btip);
      if (!touches) badge.style.opacity = "0.55";
      badgeLayer.appendChild(badge);
    }
  }
  edgeLayer.appendChild(badgeLayer); // 徽记压在边之上、节点之下

  // 节点
  for (const [id, pos] of placed) {
    nodeLayer.appendChild(egoNodeEl(id, pos, id === pid));
  }

  // 分组表头（点击/回车折叠展开）
  for (const g of sideMeta) {
    const gh = document.createElementNS(NS, "g");
    gh.setAttribute("class", "rel-ghead");
    gh.setAttribute("tabindex", "0");
    gh.setAttribute("role", "button");
    gh.setAttribute("aria-expanded", String(!g.collapsed));
    gh.setAttribute("aria-label", g.type + " 关系分组，" + g.entries.size + " 人，点击" + (g.collapsed ? "展开" : "折叠"));
    const bar = document.createElementNS(NS, "rect");
    bar.setAttribute("x", g.col === "left" ? g.x - 2 : g.x - 16);
    bar.setAttribute("y", g.headY - 10);
    bar.setAttribute("width", 18); bar.setAttribute("height", 3);
    bar.setAttribute("fill", REL_COLORS[g.type] || "#8A8072");
    gh.appendChild(bar);
    const t = document.createElementNS(NS, "text");
    t.setAttribute("x", g.x);
    t.setAttribute("y", g.headY + 8);
    t.setAttribute("text-anchor", g.col === "left" ? "start" : "end");
    t.textContent = (g.collapsed ? "▸ " : "▾ ") + g.type + " " + g.entries.size;
    gh.appendChild(t);
    const toggle = () => {
      if (relView.collapsed.has(g.type)) relView.collapsed.delete(g.type);
      else relView.collapsed.add(g.type);
      drawRel();
    };
    gh.addEventListener("click", toggle);
    gh.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
    });
    nodeLayer.appendChild(gh);
  }

  showRelDetail(edges, pid);
}

function egoNodeEl(id, pos, isEgo) {
  const NS = "http://www.w3.org/2000/svg";
  const proto = PROTAGONISTS.find(m => m.id === id) || null;
  const g = document.createElementNS(NS, "g");
  g.setAttribute("class", "rel-node" + (proto ? " proto" : "") + (isEgo ? " ego" : ""));
  g.dataset.node = id; // 供全屏克隆体重绑：点节点→抽屉列其一度关系（含中心/家系/侧组节点）
  const r = isEgo ? (proto ? 17 : 12) : (pos.side ? 5.5 : (proto ? 12 : 7));
  if (isEgo) { // 中心人物：朱砂细环标记
    const ring = document.createElementNS(NS, "circle");
    ring.setAttribute("cx", pos.x); ring.setAttribute("cy", pos.y);
    ring.setAttribute("r", r + 4.5);
    ring.setAttribute("fill", "none");
    ring.setAttribute("stroke", "#BC4433");
    ring.setAttribute("stroke-width", "1.4");
    g.appendChild(ring);
  }
  const c = document.createElementNS(NS, "circle");
  c.setAttribute("cx", pos.x); c.setAttribute("cy", pos.y); c.setAttribute("r", r);
  if (proto) {
    c.setAttribute("fill", proto.color);
    c.setAttribute("stroke", "#F4EDDF");
    c.setAttribute("stroke-width", isEgo ? 2.4 : 2);
  } else {
    c.setAttribute("fill", "#FBF7EC");
    c.setAttribute("stroke", isEgo ? "#2E2A24" : "#7A7166");
    c.setAttribute("stroke-width", isEgo ? 2.2 : 1.4);
  }
  g.appendChild(c);
  if (proto && !pos.side) {
    const bs = isEgo ? 22 : 15;
    fetchSVG(proto.badge).then(t => {
      if (!t) return;
      const doc = new DOMParser().parseFromString(t, "image/svg+xml");
      const b = document.importNode(doc.documentElement, true);
      b.setAttribute("x", pos.x - bs / 2); b.setAttribute("y", pos.y - bs / 2);
      b.setAttribute("width", bs); b.setAttribute("height", bs);
      b.style.color = "#F4EDDF";
      b.style.pointerEvents = "none";
      g.appendChild(b);
    });
  }
  const label = document.createElementNS(NS, "text");
  if (pos.side) {
    label.setAttribute("x", pos.col === "left" ? pos.x + 10 : pos.x - 10);
    label.setAttribute("y", pos.y + 4.5);
    label.setAttribute("text-anchor", pos.col === "left" ? "start" : "end");
    label.textContent = personName(id);
    const labels = [...new Set(pos.rels.map(r2 => r2.rel_label))].join("／");
    const sub = document.createElementNS(NS, "tspan");
    sub.setAttribute("class", "sublabel");
    sub.setAttribute("dx", "6");
    sub.textContent = labels.length > 9 ? labels.slice(0, 8) + "…" : labels;
    label.appendChild(sub);
  } else {
    label.setAttribute("x", pos.x);
    label.setAttribute("y", pos.y + r + 17);
    label.setAttribute("text-anchor", "middle");
    label.textContent = personName(id);
  }
  g.appendChild(label);
  if (isEgo) {
    g.setAttribute("aria-current", "true");
    g.setAttribute("aria-label", personName(id) + "：当前中心");
  } else {
    g.setAttribute("tabindex", "0");
    g.setAttribute("role", "button");
    g.setAttribute("aria-label", personName(id) + "：以其为中心重绘");
    if (pos.rels) {
      const tip = document.createElementNS(NS, "title");
      tip.textContent = pos.rels.map(r2 =>
        personName(r2.person_a) + " ·" + r2.rel_label + "· " + personName(r2.person_b) +
        (r2.source_note ? "（" + r2.source_note + "）" : "")).join("\n");
      g.appendChild(tip);
    }
    g.addEventListener("click", () => relRecenter(id));
    g.addEventListener("dblclick", () => { if (proto) setHash(id, "timeline"); });
    g.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); relRecenter(id); }
    });
  }
  return g;
}

/* 全景节点呈现参数（r24a §9.3 硬性项实测后上调一档，实测对照见 delivery_vision_r24a §四）：
 * PANO_RING_W  主角节点的绢帛分隔描边宽（2 → 3.4）——国色制下同国同色，靠它划出盘缘；
 * PANO_BADGE   节点内嵌徽记边长（20 → 22）；
 * PANO_BADGE_SW 徽记线宽（源文件 2 → 呈现 2.6），以 CSS 覆盖 SVG 呈现属性，源文件不改。
 * 三者与「徽记源文件一律 stroke-width=2」的规约不冲突：改的只是呈现端。r62-X2 环退役后三者照旧用于力导向图之节点。 */
const PANO_RING_W = 3.4, PANO_BADGE = 22, PANO_BADGE_SW = "2.6";
/* ================================================================== *
 * 关系全景：力导向图（r62-X2；team/round61_prompts.md §一百二十一 裁二百五十 三、§一百二十四 裁二百五十一 三）
 * ------------------------------------------------------------------
 * 由：主角增至 54（U-丙）则旧环（R=252 等分）之槽距 29.3 小于节点直径 30，节点相叠——固定之环已到其限。
 *   站长定「自写的力导向图」（丁），锚「按甲」（各国团锚于环上扇区，今环之序）。
 *   自写，不引 ECharts（红线 6，零运行时依赖）；力参照 StoryMatrix（repulsion 900、edgeLength 140–260、gravity 0.05）而自调。
 *   旧环之国别底晕（扇形）与顶底名签错落（r62-X1：PANO_MID_COS／PANO_STAGGER_COS／PANO_LABEL_STAGGER／panoStaggerSet）随环退役；
 *   「名签两两不相交」之门（tools/qa/vision_r62x1.js）于本图之上重立。
 *
 * 力（单位＝viewBox 单位；以下所书即 PANO_FORCE 之实参）：
 *   斥力   F = REP/d              诸对；REP 200（StoryMatrix 900 原样则图铺约 2000 宽）；异国二人之对再乘 XREP 1.2
 *   边引力 F = KS·(d − L)         KS 0.04；L 由此对关系之数定：1→200、2→170、≥3→140，再乘 ELK 0.6
 *   向心   F = GRAV·(c − x)       GRAV 0.08；c＝(500, 340)
 *   国聚   F = COH·(锚 − x)       COH 0.1；锚甲＝其国于今环之序上所占扇区之中角，半径 RA 300
 *   国心   F = CTR·(本国他人之心 − x)   CTR 0.02（其国在图二人以上者）
 *   阻尼 FRIC 0.55；每步位移之限 2＋40·(1 − s/STEPS)；STEPS 600。
 *   名签不相压：后半程（s ＞ 0.45·STEPS）起，各人「节点＋名签」之矩形两两相斥；终以逐对推开收尾，至无交为止（至多 800 遍）。
 *     二者共一开关 LABEL（默认开）；门之反证（tools/qa/vision_r62x1.js §四）关之，「名签两两不相交」须红。
 * 调参之由（离群之量，裁二百五十一 三3；量法见 panoOutliers）：出稿之参（COH 0.08，无 CTR、XREP）只主角视图离群 3
 *   （晋文公、宣姜、楚成王）；COH 0.08→0.1、加国心 CTR 0.02、异国斥力 ×1.2 后为 0。未硬调国聚：COH 只增 0.02；
 *   边长对其本长之比，中位 1.13→1.11，P90 1.92→2.13（跨国之边略长）。量表见交付说明。
 * 网格分桶（n ＞ GRID_MIN 100，即「显示全部」）：格边 CELL 150；同格及八邻之对逐对算（斥力＋名签矩形），
 *   远格以其质心与人数代之（远场不分国，不施 XREP）；收尾推开亦只查近格。
 * 定形：初位＝其国之锚＋由 id 之 FNV-1a 哈希所定之偏移；步数定；无 Math.random；不读屏宽、不量字
 *   （名签之宽以字数估之：汉字 1em、余 0.6em），故同数据同图、诸宽同坐标。
 *   布局所用之边取在图诸人间之全部关系，不随「仅主角边」而变（该开关只滤所绘之边），故切之不重排；
 *   拖动只改所绘之位，重绘即复其定形。
 */
const PANO_FORCE = { REP: 200, KS: 0.04, GRAV: 0.08, COH: 0.1, CTR: 0.02, XREP: 1.2, ELK: 0.6, FRIC: 0.55,
                     STEPS: 600, RA: 300, CELL: 150, GRID_MIN: 100, PAD: 2, LABEL: true };
function panoHash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
const panoLabelEm = (name) => [...name].reduce((w, ch) => w + (/[⺀-鿿豈-﫿]/.test(ch) ? 1 : 0.6), 0);
/* 力学之器（r62-X3；裁二百五十五 一之一「同源」）：布局（panoLayout）与弹性拖拽（panoSim*）共用之一器。
 *   一对之力（斥力、异国斥力 ×XREP、后半程之名签矩形相斥）、网格分桶（n ＞ GRID_MIN）、边引力、向心、国聚、国心、
 *   逐步之积分（阻尼 FRIC、限速 cap）与逐对推开之式，俱只此一份；布局与弹性皆取之，不两抄。
 *   N[i] = { id, st, r, fs, lw }（须已按 panoPeople 之序）；links[k] = { i, j, k: 此对关系之数 }。
 *   ox、oy：坐标之移（布局为 0；弹性在全图之框内算，取 panoLayoutFor 所移之量，向心之心与国聚之锚随之而移，力之式不变）。
 *   kit.X／Y 由用者写入初位。forces(late, grid)：合力写入 FX／FY（含向心、国聚、国心之常数项，即全式）。
 *   step(cap, BX, BY, fix, fade)：积分一步；BX／BY 为偏置（弹性用之，布局为 null），fix[i] 为真者不动；返最大速（有 fix 时）。
 *   pushAll(grid, fix, gap, tol)：逐对推开一遍（i＜j 之序；同位以序定向）；fix 之人不动，其对手全让；返相交之对数。
 *     tol：交之容差（交之二边有一 ≤ tol 即作不交，不推、不计）；缺省 0，即旧式（布局不传，式与序一字不变）。
 *     弹性止时之收尾推尽传 PANO_SIM.FIN_TOL（1e-6；gap 0 推后浮点余交 ~1e-13 常存，不以容差判则永不「无交」，裁二百六十五 一3）。
 *     gap：推过界之余量（各让「交之半＋gap」）——布局 0.5（式与序同 33a7523）；弹性 0，只推至恰不相交（X3 续，裁二百五十八 一1：
 *     有余量则推过界、下一帧偏置之力又拉回，成往复之颤）。 */
function panoForceKit(N, links, over, ox, oy) {
  const P = Object.assign({}, PANO_FORCE, over || {});
  const n = N.length, PAD = P.PAD, CX = 500 + (ox || 0), CY = 340 + (oy || 0);
  const spans = new Map();
  N.forEach((v, i) => { const s = spans.get(v.st); if (!s) spans.set(v.st, [i, i]); else s[1] = i; });
  const sid = new Map([...spans.keys()].map((k, i) => [k, i])), nst = sid.size;
  const X = new Float64Array(n), Y = new Float64Array(n), VX = new Float64Array(n), VY = new Float64Array(n),
        AX = new Float64Array(n), AY = new Float64Array(n), HW = new Float64Array(n), T = new Float64Array(n),
        B = new Float64Array(n), S = new Int32Array(n), FX = new Float64Array(n), FY = new Float64Array(n);
  N.forEach((v, i) => {
    const [lo, hi] = spans.get(v.st), a = ((lo + hi) / 2 / n) * Math.PI * 2 - Math.PI / 2;
    AX[i] = CX + P.RA * Math.cos(a); AY[i] = CY + P.RA * Math.sin(a); S[i] = sid.get(v.st);
    HW[i] = Math.max(v.r, v.lw * 0.56 + 2) + PAD; T[i] = v.r + PAD; B[i] = v.r + 3 + v.fs * 1.25 + PAD;
  });
  const LI = new Int32Array(links.length), LJ = new Int32Array(links.length), LL = new Float64Array(links.length);
  links.forEach((L, k) => { LI[k] = L.i; LJ[k] = L.j; LL[k] = (L.k >= 3 ? 140 : (L.k === 2 ? 170 : 200)) * P.ELK; });
  const REP = P.REP, XREP = P.REP * P.XREP;
  /* 一对之力：斥力（异国者乘 XREP）；后半程另加「节点＋名签」矩形之相斥 */
  const pair = (i, j, late) => {
    let dx = X[i] - X[j], dy = Y[i] - Y[j], d2 = dx * dx + dy * dy;
    if (d2 < 1e-4) { dx = (i - j) * 0.01; dy = 0.01; d2 = dx * dx + dy * dy; }
    const f = (S[i] === S[j] ? REP : XREP) / d2;
    FX[i] += dx * f; FY[i] += dy * f; FX[j] -= dx * f; FY[j] -= dy * f;
    if (!late || !P.LABEL) return;
    const ox = Math.min(X[i] + HW[i], X[j] + HW[j]) - Math.max(X[i] - HW[i], X[j] - HW[j]);
    if (ox <= 0) return;
    const oy = Math.min(Y[i] + B[i], Y[j] + B[j]) - Math.max(Y[i] - T[i], Y[j] - T[j]);
    if (oy <= 0) return;
    if (ox < oy) { const k = (dx >= 0 ? 0.5 : -0.5) * ox; FX[i] += k; FX[j] -= k; }
    else { const k = (dy >= 0 ? 0.5 : -0.5) * oy; FY[i] += k; FY[j] -= k; }
  };
  /* 推开之式：二人「节点＋名签」矩形相交则沿交之短边推开（各让交之半＋gap）；wi、wj 为二人所让之倍
   * （布局俱 1；弹性中一方钉住或被拖，则其倍 0、对手 2，即对手全让）；gap 见 pushAll 之注 */
  const push = (i, j, wi, wj, gap, tol) => {
    const ox = Math.min(X[i] + HW[i], X[j] + HW[j]) - Math.max(X[i] - HW[i], X[j] - HW[j]);
    if (ox <= tol) return 0;
    const oy = Math.min(Y[i] + B[i], Y[j] + B[j]) - Math.max(Y[i] - T[i], Y[j] - T[j]);
    if (oy <= tol) return 0;
    if (ox < oy) { const k = (X[i] - X[j] > 0 || X[i] === X[j] ? 1 : -1) * (ox / 2 + gap); X[i] += k * wi; X[j] -= k * wj; }
    else { const k = (Y[i] - Y[j] > 0 || Y[i] === Y[j] ? 1 : -1) * (oy / 2 + gap); Y[i] += k * wi; Y[j] -= k * wj; }
    return 1;
  };
  /* 网格分桶：以诸人之外框之左上为原点，格边 C；计数排序入格（格号升序、格内序号升序，定序）；各格之质心每步一算。
   * 只用定长之类型数组（不足方扩），每步不另生 Map／数组——免「显示全部」反复重绘时垃圾回收落入布局之计时。 */
  const C = P.CELL;
  const ORD = new Int32Array(n), CID = new Int32Array(n);
  let CNT = new Int32Array(64), ST = new Int32Array(64), GX = new Float64Array(64), GY = new Float64Array(64);
  let LIVE = new Int32Array(64), gn = 0, gw = 1;
  const bucket = () => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < n; i++) { if (X[i] < x0) x0 = X[i]; if (X[i] > x1) x1 = X[i]; if (Y[i] < y0) y0 = Y[i]; if (Y[i] > y1) y1 = Y[i]; }
    gw = Math.floor((x1 - x0) / C) + 1;
    const cells = gw * (Math.floor((y1 - y0) / C) + 1);
    if (cells > CNT.length) { const z = cells * 2; CNT = new Int32Array(z); ST = new Int32Array(z); GX = new Float64Array(z); GY = new Float64Array(z); LIVE = new Int32Array(z); }
    CNT.fill(0, 0, cells); GX.fill(0, 0, cells); GY.fill(0, 0, cells);
    for (let i = 0; i < n; i++) {
      const c = Math.floor((X[i] - x0) / C) + Math.floor((Y[i] - y0) / C) * gw;
      CID[i] = c; CNT[c]++; GX[c] += X[i]; GY[c] += Y[i];
    }
    gn = 0;
    for (let c = 0, acc = 0; c < cells; c++) {
      ST[c] = acc; acc += CNT[c];
      if (CNT[c]) { LIVE[gn++] = c; GX[c] /= CNT[c]; GY[c] /= CNT[c]; }
    }
    for (let i = 0; i < n; i++) ORD[ST[CID[i]]++] = i;      // 入格（序号升序）
    for (let k = 0; k < gn; k++) ST[LIVE[k]] -= CNT[LIVE[k]]; // 复各格之起
  };
  const near = (ca, cb) => { const dx = cb % gw - ca % gw, dy = Math.floor(cb / gw) - Math.floor(ca / gw);
    return dx >= -1 && dx <= 1 && dy >= -1 && dy <= 1; };
  const SCX = new Float64Array(nst), SCY = new Float64Array(nst), SCN = new Float64Array(nst);
  const forces = (late, grid) => {
    FX.fill(0); FY.fill(0);
    if (!grid) {
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) pair(i, j, late);
    } else {
      bucket();
      for (let a = 0; a < gn; a++) {
        const ca = LIVE[a], a0 = ST[ca], a1 = a0 + CNT[ca];
        let gfx = 0, gfy = 0;
        for (let p = a0; p < a1; p++) for (let q = p + 1; q < a1; q++) pair(ORD[p], ORD[q], late);
        for (let b = 0; b < gn; b++) {
          if (b === a) continue;
          const cb = LIVE[b];
          if (near(ca, cb)) {                    // 近格：逐对（每对只算一次）
            if (b > a) for (let p = a0; p < a1; p++) for (let q = ST[cb], q1 = q + CNT[cb]; q < q1; q++) pair(ORD[p], ORD[q], late);
            continue;
          }
          const m = CNT[cb], dx = GX[ca] - GX[cb], dy = GY[ca] - GY[cb], f = REP * m / (dx * dx + dy * dy);
          gfx += dx * f; gfy += dy * f;          // 远格：以其质心与人数代之
        }
        for (let p = a0; p < a1; p++) { FX[ORD[p]] += gfx; FY[ORD[p]] += gfy; }
      }
    }
    for (let k = 0; k < LI.length; k++) {
      const i = LI[k], j = LJ[k], dx = X[j] - X[i], dy = Y[j] - Y[i];
      const d = Math.max(Math.sqrt(dx * dx + dy * dy), 0.01), f = P.KS * (d - LL[k]) / d;
      FX[i] += dx * f; FY[i] += dy * f; FX[j] -= dx * f; FY[j] -= dy * f;
    }
    SCX.fill(0); SCY.fill(0); SCN.fill(0);
    for (let i = 0; i < n; i++) { SCX[S[i]] += X[i]; SCY[S[i]] += Y[i]; SCN[S[i]]++; }
    for (let i = 0; i < n; i++) {
      FX[i] = FX[i] + P.GRAV * (CX - X[i]) + P.COH * (AX[i] - X[i]);
      FY[i] = FY[i] + P.GRAV * (CY - Y[i]) + P.COH * (AY[i] - Y[i]);
      const m = SCN[S[i]];
      if (m > 1) { FX[i] += P.CTR * ((SCX[S[i]] - X[i]) / (m - 1) - X[i]); FY[i] += P.CTR * ((SCY[S[i]] - Y[i]) / (m - 1) - Y[i]); }
    }
  };
  const step = (cap, BX, BY, fix, fade) => {
    let vmax = 0;
    for (let i = 0; i < n; i++) {
      if (fix && fix[i]) { VX[i] = 0; VY[i] = 0; continue; }
      let vx = (VX[i] + (BX ? FX[i] - BX[i] : FX[i])) * P.FRIC, vy = (VY[i] + (BY ? FY[i] - BY[i] : FY[i])) * P.FRIC;
      const sp = Math.sqrt(vx * vx + vy * vy);
      if (sp > cap) { vx *= cap / sp; vy *= cap / sp; }
      if (fade != null && fade !== 1) { vx *= fade; vy *= fade; }
      VX[i] = vx; VY[i] = vy; X[i] += vx; Y[i] += vy;
      if (fix) vmax = Math.max(vmax, Math.abs(vx), Math.abs(vy));
    }
    return vmax;
  };
  const pushAll = (grid, fix, gap, tol) => {
    const g = gap == null ? 0.5 : gap, e = tol || 0;
    const pp = !fix ? (i, j) => push(i, j, 1, 1, g, e) : (i, j) => {
      const fi = fix[i], fj = fix[j];
      if (fi && fj) return 0;
      return push(i, j, fi ? 0 : (fj ? 2 : 1), fj ? 0 : (fi ? 2 : 1), g, e);
    };
    let left = 0;
    if (!grid) { for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) left += pp(i, j); return left; }
    bucket();
    for (let a = 0; a < gn; a++) {
      const ca = LIVE[a], a0 = ST[ca], a1 = a0 + CNT[ca];
      for (let p = a0; p < a1; p++) for (let q = p + 1; q < a1; q++) left += pp(ORD[p], ORD[q]);
      for (let b = a + 1; b < gn; b++) {
        const cb = LIVE[b];
        if (!near(ca, cb)) continue;
        for (let p = a0; p < a1; p++) for (let q = ST[cb], q1 = q + CNT[cb]; q < q1; q++) left += pp(Math.min(ORD[p], ORD[q]), Math.max(ORD[p], ORD[q]));
      }
    }
    return left;
  };
  return { P, n, X, Y, VX, VY, FX, FY, AX, AY, HW, T, B, S, forces, step, pushAll, grid: n > P.GRID_MIN };
}
/* 布局本体（纯函数，不碰 DOM）：N[i] = { id, st, r, fs, lw }，须已按 panoPeople 之序；links[k] = { i, j, k: 此对关系之数 }。
 * 返其 x、y 写回 N[i]；另返 { pass, left }（收尾推开之遍数、余交之数）。
 * 力、积分与推开俱取 panoForceKit（r62-X3 抽出，式与序未改：初布局诸盘心与 33a7523 逐位同，门 tools/qa/vision_r62x3.js §〇 断之）。 */
function panoLayout(N, links, over) {
  const K = panoForceKit(N, links, over, 0, 0), P = K.P;
  const STEPS = P.STEPS, X = K.X, Y = K.Y, grid = K.grid;
  N.forEach((v, i) => {
    const h = panoHash(v.id), ang = (h % 3600) / 3600 * Math.PI * 2, rr = 20 + ((h >>> 12) % 1000) / 1000 * 50;
    X[i] = K.AX[i] + Math.cos(ang) * rr; Y[i] = K.AY[i] + Math.sin(ang) * rr;
  });
  for (let s = 0; s < STEPS; s++) {
    const alpha = 1 - s / STEPS, late = s > STEPS * 0.45;
    K.forces(late, grid);
    K.step(2 + 40 * alpha, null, null, null, 1);
  }
  /* 收尾：逐对推开至无交 */
  let pass = 0, left = P.LABEL ? 1 : 0;
  for (; pass < 800 && left; pass++) left = K.pushAll(grid, null, 0.5);
  N.forEach((v, i) => { v.x = X[i]; v.y = Y[i]; v.hw = K.HW[i]; v.t = K.T[i]; v.b = K.B[i]; });
  return { pass, left };
}
/* 离群之量（裁二百五十一 三3）：a＝其人与本国在图诸人心距之均；b＝其人与他国（在图二人以上之国）诸人心距之均之最小者；
 * b＜a 者为离群（同 silhouette 之号为负）。其国在图只其一人者无「本国诸人」，不计。
 * 另书宽量 loose：b 之「他国」连只一人之国亦计（备查，不入判）。只主角默认视图以 list 为 0 为的（门：tools/qa/vision_r62x2.js）。 */
function panoOutliers(N) {
  const by = new Map();
  for (const v of N) { if (!by.has(v.st)) by.set(v.st, []); by.get(v.st).push(v); }
  const mean = (v, vs) => { let s = 0, c = 0; for (const u of vs) if (u !== v) { s += Math.hypot(u.x - v.x, u.y - v.y); c++; } return c ? s / c : Infinity; };
  const list = [], loose = [];
  for (const v of N) {
    const own = by.get(v.st);
    if (own.length < 2) continue;
    const a = mean(v, own);
    let b = Infinity, near = "", b1 = Infinity, near1 = "";
    for (const [st, vs] of by) {
      if (st === v.st) continue;
      const m = mean(v, vs);
      if (vs.length >= 2 && m < b) { b = m; near = st; }
      if (m < b1) { b1 = m; near1 = st; }
    }
    if (b < a) list.push({ id: v.id, st: v.st, a: +a.toFixed(1), b: +b.toFixed(1), near });
    if (b1 < a) loose.push({ id: v.id, st: v.st, a: +a.toFixed(1), b: +b1.toFixed(1), near: near1 });
  }
  return { list, loose };
}
/* 全景上的人物集合（r24a-2 裁定 ②b，即 r24a §4.3 三选项之 C）：
 * **默认只画主角**，勾「显示全部」才回到全库。
 * 旧由（环之槽距 2R·sin(π/n) 于全库时小于节点直径）随环退役而失其据；然全库 248 人之图密而字小（375 宽约 3.4px），
 * 默认只画主角之定不改（r62-X2 未涉）。
 * 单一来源：绘图与工具条计数取同一函数，故「图上几人」与「工具条报几人」不会脱节。
 * 排序键与旧版一字不差（STATE_ORDER 首国 → 主角优先 → id），故同国仍连续——力导向图之锚甲即取此序之扇区。 */
function panoPeople() {
  return [...DATA.people]
    .filter(p => relView.showAll || isProto(p.id))
    .sort((a, b) => {
      const sa = STATE_ORDER.indexOf(panoStateKey(a));
      const sb = STATE_ORDER.indexOf(panoStateKey(b));
      return ((sa < 0 ? 99 : sa) - (sb < 0 ? 99 : sb)) ||
             ((b.is_protagonist || 0) - (a.is_protagonist || 0)) ||
             a.id.localeCompare(b.id);
    });
}
/* 全景之态：视框（full＝全图、box＝今之视框）、拖动之守（moved）、「全部关系名」开关（edgeLabels；r62-X3 前称「边名」）、布局之存（同一人集只算一次）、量（供门） */
const panoView = { full: null, box: null, moved: false, edgeLabels: false, cache: null, stats: null };
/* 布局（带存）：人集同则取存。存其定形之坐标（拖动不污之），故重绘即复原。 */
function panoLayoutFor(people) {
  const key = people.map(p => p.id).join(",");
  if (panoView.cache && panoView.cache.key === key) return { ...panoView.cache, cached: true };
  const t0 = performance.now();
  const idx = new Map(people.map((p, i) => [p.id, i]));
  const N = people.map(p => {
    const proto = isProto(p.id), r = proto ? 15 : 8, fs = proto ? 15 : 13.5;
    return { id: p.id, st: panoStateKey(p), r, fs, lw: panoLabelEm(p.name) * fs };
  });
  const links = [];
  for (const pr of groupRelPairs(null)) {
    if (idx.has(pr.a) && idx.has(pr.b)) links.push({ i: idx.get(pr.a), j: idx.get(pr.b), k: pr.rels.length });
  }
  const res = panoLayout(N, links);
  const layoutMs = performance.now() - t0;
  /* 移至正象限，定全图之框（M 为边距）；纵横比限于 0.75–1.6（不读屏宽，故诸宽同框） */
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const v of N) { x0 = Math.min(x0, v.x - v.hw); x1 = Math.max(x1, v.x + v.hw); y0 = Math.min(y0, v.y - v.t); y1 = Math.max(y1, v.y + v.b); }
  const M = 40;
  let W = x1 - x0 + 2 * M, H = y1 - y0 + 2 * M, ox = M - x0, oy = M - y0;
  const aspect = Math.min(1.6, Math.max(0.75, W / H));
  if (W / H > aspect) { const h2 = W / aspect; oy += (h2 - H) / 2; H = h2; }
  else { const w2 = H * aspect; ox += (w2 - W) / 2; W = w2; }
  W = +W.toFixed(2); H = +H.toFixed(2);
  const pos = new Map(N.map(v => [v.id, [+(v.x + ox).toFixed(2), +(v.y + oy).toFixed(2)]]));
  panoView.cache = { key, pos, W, H, layoutMs, links: links.length, pass: res.pass, left: res.left, N,
                     L: links, ox, oy };   // L、ox、oy：布局之边与所移之量（r62-X3 弹性拖拽以同一力学之器 panoForceKit 取之）
  return { ...panoView.cache, cached: false };
}
function drawPanoGraph() {
  const NS = "http://www.w3.org/2000/svg";
  relView.detailReg = []; // 本次绘图的边→rels 注册表（供全屏克隆体重绑）
  panoSimStop();          // r62-X3：重绘即止弹性之力学、解诸钉（重绘复其定形，照旧）
  panoSim = null;
  const canvas = $("#rel-canvas");
  canvas.textContent = "";
  const people = panoPeople();
  const lay = panoLayoutFor(people);
  const W = lay.W, H = lay.H;
  panoView.full = { x: 0, y: 0, w: W, h: H };
  panoView.box = { ...panoView.full };
  panoView.stats = { n: people.length, links: lay.links, layoutMs: +lay.layoutMs.toFixed(1), cached: lay.cached, pass: lay.pass, left: lay.left, W, H };

  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 " + W + " " + H);
  svg.dataset.vbFull = "0 0 " + W + " " + H;   // 放大查看取全图之框（内嵌之视框随缩放而变）
  svg.classList.add("pano-svg");
  canvas.appendChild(svg);
  const mk = (cls) => { const g = document.createElementNS(NS, "g"); if (cls) g.setAttribute("class", cls); svg.appendChild(g); return g; };
  const stateLayer = mk(null);              // 国名淡书（最底层）
  const hitLayer = mk(null);                // 边之触区
  const edgeLayer = mk(null);
  const elabLayer = mk("pano-elabels");     // 边名（点选一人示其所连；「全部关系名」开关示全部；显隐由 panoPlaceLabels 定）
  const multiLayer = mk(null);              // 多重关系数字徽记
  const nodeLayer = mk(null);
  elabLayer.style.display = "none";          // r62-X3：显隐由 panoPlaceLabels 定（点选一人或开关开）

  relView.nodes.clear();
  for (const p of people) {
    const proto = PROTAGONISTS.find(m => m.id === p.id) || null;
    const [x, y] = lay.pos.get(p.id);
    relView.nodes.set(p.id, { p, x, y, proto, r: proto ? 15 : 8, fs: proto ? 15 : 13.5, el: null, badgeEl: null });
  }

  /* 国名淡书于其人之心（有国色、在图二人以上之国）——代旧环之扇形底晕，示国团之所在 */
  const byState = new Map();
  for (const node of relView.nodes.values()) {
    const st = panoStateKey(node.p);
    if (!STATE_FAMILY_VAR[st]) continue;
    if (!byState.has(st)) byState.set(st, []);
    byState.get(st).push(node);
  }
  for (const [st, ns] of byState) {
    if (ns.length < 2) continue;
    const t = document.createElementNS(NS, "text");
    t.setAttribute("x", (ns.reduce((s, n) => s + n.x, 0) / ns.length).toFixed(1));
    t.setAttribute("y", (ns.reduce((s, n) => s + n.y, 0) / ns.length + 14).toFixed(1));
    t.setAttribute("text-anchor", "middle");
    t.setAttribute("class", "pano-state");
    t.setAttribute("fill", familyColor(st));
    t.setAttribute("aria-hidden", "true");
    t.textContent = st;
    stateLayer.appendChild(t);
  }

  relView.edges = [];
  const pairs = groupRelPairs(rel =>
    !relView.protoOnly || isProto(rel.person_a) || isProto(rel.person_b)); // 仅主角边（只滤所绘之边，不改布局）
  for (const pair of pairs) {
    const A = relView.nodes.get(pair.a), B = relView.nodes.get(pair.b);
    if (!A || !B) continue;
    const first = pair.rels[0];
    const color = REL_COLORS[first.rel_type] || "#8A8072";
    const di = relView.detailReg.push(pair.rels) - 1;
    const open = () => { if (!panoView.moved) showRelDetail(pair.rels, null); };
    const path = document.createElementNS(NS, "path");
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", color);
    path.setAttribute("stroke-width", "1.6");
    path.setAttribute("class", "rel-edge");
    if (pairDashed(pair.rels)) path.setAttribute("stroke-dasharray", "5 4");
    const tip = document.createElementNS(NS, "title");
    tip.textContent = pairTip(pair.rels);
    path.appendChild(tip);
    path.dataset.detail = di;
    path.addEventListener("click", open);
    edgeLayer.appendChild(path);
    /* 触区：同形之透明粗线（14 单位）垫于其下，手指点得中细边；data-detail 同，放大查看之克隆体亦重绑得着 */
    const hit = document.createElementNS(NS, "path");
    hit.setAttribute("class", "pano-edge-hit");
    hit.setAttribute("fill", "none");
    hit.setAttribute("stroke", "transparent");
    hit.setAttribute("stroke-width", "14");
    hit.dataset.detail = di;
    hit.addEventListener("click", open);
    hitLayer.appendChild(hit);
    let badge = null;
    if (pair.rels.length > 1) {
      badge = edgeBadgeEl(0, 0, pair.rels.length, color, open);
      badge.dataset.detail = di;
      const btip = document.createElementNS(NS, "title");
      btip.textContent = pairTip(pair.rels);
      badge.appendChild(btip);
      multiLayer.appendChild(badge);
    }
    /* 边名：截法见 panoEdgeLabel（r62-X2 续，裁二百五十二 二3）；全文仍于点边之出处与边之悬停见之 */
    const lab = document.createElementNS(NS, "text");
    lab.setAttribute("class", "pano-elabel");
    lab.setAttribute("text-anchor", "middle");
    lab.setAttribute("fill", color);
    lab.textContent = panoEdgeLabel(pair.rels);
    elabLayer.appendChild(lab);
    const e = { a: pair.a, b: pair.b, rels: pair.rels, el: path, badge, lab, hit, A, B };
    relView.edges.push(e);
    panoPlaceEdge(e);
    /* r62-X3：悬停其边即现其名（因相交而隐者）；离开则复判 */
    for (const el of [hit, path]) {
      el.addEventListener("pointerenter", () => panoPeekLabel(e, true));
      el.addEventListener("pointerleave", () => panoPeekLabel(e, false));
    }
  }

  const badgeTop = document.createElementNS(NS, "g"); // 徽记顶层（r24a）：置于全部节点盘面之上，须为 svg 之末一 <g>
  for (const node of relView.nodes.values()) {
    const g = document.createElementNS(NS, "g");
    g.setAttribute("class", "rel-node" + (node.proto ? " proto" : ""));
    g.dataset.node = node.p.id; // 供全屏克隆体重绑：点节点→抽屉列其一度关系
    g.setAttribute("tabindex", "0");
    g.setAttribute("role", "button");
    g.setAttribute("aria-label", node.p.name + "：查看其关系");
    const c = document.createElementNS(NS, "circle");
    c.setAttribute("r", node.r);
    c.setAttribute("fill", node.proto ? node.proto.color : "#FBF7EC");
    c.setAttribute("stroke", node.proto ? "#F4EDDF" : "#7A7166");
    /* 主角节点的绢帛描边 PANO_RING_W（r24a §9.3）：国色制下同国同色，同国相邻者靠它划出盘缘 */
    c.setAttribute("stroke-width", node.proto ? PANO_RING_W : 1.4);
    g.appendChild(c);
    const label = document.createElementNS(NS, "text");
    label.setAttribute("text-anchor", "middle");
    label.textContent = node.p.name;
    g.appendChild(label);
    g.addEventListener("click", () => { if (!panoView.moved) focusRelNode(node.p.id); });
    g.addEventListener("dblclick", () => { if (node.proto) setHash(node.p.id, "timeline"); });
    g.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); focusRelNode(node.p.id); }
      else if (e.key === "Escape" && relView.focus) resetRelFocus();   // r62-X3：Esc 解点选
    });
    nodeLayer.appendChild(g);
    node.el = g;
    panoPlaceNode(node);
    if (node.proto) {
      fetchSVG(node.proto.badge).then(t => {
        const doc = new DOMParser().parseFromString(t, "image/svg+xml");
        const b = document.importNode(doc.documentElement, true);
        b.setAttribute("width", PANO_BADGE); b.setAttribute("height", PANO_BADGE);
        b.style.color = "#F4EDDF";
        b.style.strokeWidth = PANO_BADGE_SW; // CSS 胜过 SVG 呈现属性，故整枚线宽同步上调
        b.style.pointerEvents = "none";
        /* 徽记入独立顶层：若塞进各自节点之 <g>，后绘之盘面会盖住先绘者之徽记（r24a） */
        badgeTop.appendChild(b);
        node.badgeEl = b;
        panoPlaceNode(node);
        if (relView.focus) b.style.opacity = node.el && node.el.style.opacity || "";
      });
    }
  }
  svg.appendChild(badgeTop);

  // 「仅主角边」下无边可挂的配角淡出
  relView.isolated.clear();
  if (relView.protoOnly) {
    const linked = new Set();
    for (const e of relView.edges) { linked.add(e.a); linked.add(e.b); }
    for (const node of relView.nodes.values()) {
      if (!linked.has(node.p.id) && !node.proto) relView.isolated.add(node.p.id);
    }
  }
  panoBindGestures(svg);
  panoMountBar(canvas, svg);
  if (relView.focus && relView.nodes.has(relView.focus)) focusRelNode(relView.focus);
  else resetRelFocus();
  panoPlaceLabels();
}
/* 一人之位：盘心、名签（盘下，居中）、徽记 */
function panoPlaceNode(node) {
  const g = node.el;
  if (!g) return;
  const c = g.querySelector("circle"), t = g.querySelector("text");
  panoAttr(c, "cx", node.x); panoAttr(c, "cy", node.y);
  panoAttr(t, "x", node.x); panoAttr(t, "y", +(node.y + node.r + 3 + node.fs * 0.95).toFixed(2));
  if (node.badgeEl) {
    panoAttr(node.badgeEl, "x", +(node.x - PANO_BADGE / 2).toFixed(2));
    panoAttr(node.badgeEl, "y", +(node.y - PANO_BADGE / 2).toFixed(2));
  }
}
/* 放大查看之镜（r62-X3；§一百四十四 定 4「全屏内亦可弹性拖拽」）：放大查看为内嵌图之克隆体（openRelOverlay），
 * 开时以二树同序之元素对立镜（relZoom.mirror：内嵌元素 → 克隆元素）。凡全景之位与边名之显隐，俱经此二函数写之，
 * 内嵌与克隆同写——弹性之力学只一份（算于内嵌之 relView），全屏只是其镜。未开放大查看则 mirror 为 null，只写内嵌。 */
function panoAttr(el, k, v) {
  el.setAttribute(k, v);
  const m = relZoom.mirror && relZoom.mirror.get(el);
  if (m) m.setAttribute(k, v);
}
function panoShow(el, on) {
  const v = on ? "" : "none";
  el.style.display = v;
  const m = relZoom.mirror && relZoom.mirror.get(el);
  if (m) m.style.display = v;
}
/* 边名之截法（r62-X2 续；team/round61_prompts.md §一百二十九 裁二百五十二 二3）：
 *   ① 各条 rel_label 取首个「（」前之文（括注不入边名）；此对诸关系取前二、以「·」连；
 *   ② 逾 PANO_ELABEL_MAX（10）字则取前 10 字、末加「…」——截点若落在「」《》之中，退至其开符之前（不截于括中；
 *      括注已于 ① 去之，此只防引号、书名号）；截后末尾之「·」与标点一并去之，再加「…」。
 *   全文于点边之出处（showRelDetail）与边之悬停（pairTip）仍全见。 */
const PANO_ELABEL_MAX = 10;
const PANO_ELABEL_PAIRS = { "「": "」", "《": "》", "（": "）", "(": ")" };
function panoEdgeLabel(rels) {
  const full = rels.map(r => (r.rel_label || "").split("（")[0].trim()).filter(Boolean).slice(0, 2).join("·");
  const cs = [...full];
  if (cs.length <= PANO_ELABEL_MAX) return full;
  let cut = cs.slice(0, PANO_ELABEL_MAX);
  const open = [];
  cut.forEach((ch, i) => {
    if (PANO_ELABEL_PAIRS[ch]) open.push(i);
    else if (open.length && PANO_ELABEL_PAIRS[cut[open[open.length - 1]]] === ch) open.pop();
  });
  if (open.length) cut = cut.slice(0, open[0]);
  while (cut.length && /[·，、；：。,;:\s]/.test(cut[cut.length - 1])) cut.pop();
  return cut.join("") + "…";
}
/* 多重关系之圆签避盘（r62-X2 续；§一百二十九 二「另二事」之一）：
 *   圆签居边之中点，而 multiLayer 在 nodeLayer 之下——中点若落于第三人之盘或名签之下，签即被掩、其数不可见
 *   （实例：楚成王—晋文公之边，中点落宣姜盘之右上）。今沿边自中点向两端交替试位，
 *   取首个与诸盘（含绢帛描边，先求离其缘 DISC_GAP，不得则退求不交）及诸名签之框皆不交之位；线上俱不得（短边、两端相贴）则于中段离线 12／20／28 两侧试之；
 *   再不得仍居中点。〔r62-U-丙 乙段续，裁二百六十四 二〕离线之距加 36／44 二级（显示全部楚成王—子玉之签，边长 52.5，12–28 俱压楚成王之名签）；
 *   每级（DISC_GAP、0）之内既有诸位之序不变、只于其末加位：前此于离缘级得位者不移；前此须退至不交级者，或于离缘级之新位得之而移（名单见 delivery_vision_r60）。
 *   候位 17（中点两侧每 0.04 一位，至 0.18／0.82）；名签之框以字数估（同 panoLabelEm），四边各宽于排印。边名随其签而移。
 *   DODGE 为门之反证所关（tools/qa/vision_r62x1.js §三 之三）。 */
const PANO_EDGE = { DODGE: true, BADGE_R: 7.2 + 0.65 + 1.5,
                    TS: [0.5, 0.46, 0.54, 0.42, 0.58, 0.38, 0.62, 0.34, 0.66, 0.3, 0.7, 0.26, 0.74, 0.22, 0.78, 0.18, 0.82],
                    OFF: [12, -12, 20, -20, 28, -28, 36, -36, 44, -44], DISC_GAP: 8 };   // DISC_GAP：签与盘缘至少隔 8，免贴第三人之盘而误读作其人之签
function panoBadgeBlocked(x, y, R, gap) {
  for (const n of relView.nodes.values()) {
    const dr = n.r + (n.proto ? PANO_RING_W / 2 : 0.7);
    if (Math.hypot(x - n.x, y - n.y) < R + dr + gap) return true;
    const hw = panoLabelEm(n.p.name) * n.fs / 2 + 5, t = n.y + n.r + 3 - n.fs * 0.25, b = n.y + n.r + 3 + n.fs * 1.35; // 字框之估宽于排印（375 小字之排印实宽于估约 2.7，故横加 5）
    const nx = Math.max(n.x - hw, Math.min(x, n.x + hw)), ny = Math.max(t, Math.min(y, b));
    if (Math.hypot(x - nx, y - ny) < R) return true;
  }
  return false;
}
function panoEdgeAnchor(e) {
  const A = e.A, B = e.B, at = (t) => [A.x + (B.x - A.x) * t, A.y + (B.y - A.y) * t];
  if (!e.badge || !PANO_EDGE.DODGE) return at(0.5);
  const L = Math.hypot(B.x - A.x, B.y - A.y) || 1, ux = -(B.y - A.y) / L, uy = (B.x - A.x) / L;
  /* 二级：先求离盘缘 DISC_GAP 之位，不得则退求仅不相交之位（gap 0）。每级先线上，线上无一空位（短边、两端相贴，
   * 其一之名签横于线上）则于中段九位之两侧，离线 OFF 所列之距试之 */
  for (const gap of [PANO_EDGE.DISC_GAP, 0]) {
    for (const t of PANO_EDGE.TS) { const p = at(t); if (!panoBadgeBlocked(p[0], p[1], PANO_EDGE.BADGE_R, gap)) return p; }
    for (const k of PANO_EDGE.OFF) for (const t of PANO_EDGE.TS.slice(0, 9)) {
      const p = at(t), q = [p[0] + ux * k, p[1] + uy * k];
      if (!panoBadgeBlocked(q[0], q[1], PANO_EDGE.BADGE_R, gap)) return q;
    }
  }
  return at(0.5);
}
/* 一边之位：直线；多重徽记与边名居其中点（有圆签者照 panoEdgeAnchor 避盘）。边名显时之位另由 panoPlaceLabels 择之（r62-X3） */
function panoPlaceEdge(e) {
  const A = e.A, B = e.B, d = "M" + A.x + " " + A.y + " L" + B.x + " " + B.y;
  panoAttr(e.el, "d", d);
  panoAttr(e.hit, "d", d);
  const [ax, ay] = panoEdgeAnchor(e);
  e.bOff = [ax - (A.x + B.x) / 2, ay - (A.y + B.y) / 2];   // 圆签离中点之移（拖动之中 panoPlaceEdgeFast 取之）
  const mx = +ax.toFixed(2), my = +ay.toFixed(2);
  if (e.badge) {
    const c = e.badge.querySelector("circle"), t = e.badge.querySelector("text");
    panoAttr(c, "cx", mx); panoAttr(c, "cy", my);
    panoAttr(t, "x", mx); panoAttr(t, "y", +(my + 3.2).toFixed(2));
  }
  panoAttr(e.lab, "x", mx); panoAttr(e.lab, "y", +(my - (e.badge ? 10 : 4)).toFixed(2));
}
/* 拖动之中之置边（X3 续，裁二百五十七 二1）：只改线；圆签不重求避盘，保其上次离中点之移、随边中点而移；
 * 边名之位不动（由 panoPlaceLabels 隔帧择之）。止动后 panoSimTick 以 panoPlaceEdge 全数重求，静止之形与定式全同。 */
function panoPlaceEdgeFast(e) {
  const A = e.A, B = e.B, d = "M" + A.x + " " + A.y + " L" + B.x + " " + B.y;
  panoAttr(e.el, "d", d);
  panoAttr(e.hit, "d", d);
  if (!e.badge) return;
  const off = e.bOff || [0, 0], mx = +((A.x + B.x) / 2 + off[0]).toFixed(2), my = +((A.y + B.y) / 2 + off[1]).toFixed(2);
  const c = e.badge.querySelector("circle"), t = e.badge.querySelector("text");
  panoAttr(c, "cx", mx); panoAttr(c, "cy", my);
  panoAttr(t, "x", mx); panoAttr(t, "y", +(my + 3.2).toFixed(2));
}
/* ================================================================== *
 * r62-X3（team/round61_prompts.md §一百三十八 定；§一百四十三 裁二百五十五；§一百四十四 站长「照荐」；§一百四十七 裁二百五十六）
 * ------------------------------------------------------------------
 * 一、边名之显（panoPlaceLabels）：
 *   ① 点选一人（无需开关）：只示其所连诸边之名；② 「全部关系名」开关开（未点选）：示全部边名。
 *   二者俱逐条择位：候位先其上次之位，次圆签之上（有圆签者），次沿边诸位（PANO_ELAB.TS，中点起两侧交替），点选态另试离线两侧；
 *   所择之框不得与诸名签、诸盘、诸圆签（含其边自身之签，见 PANO_ELAB.OWN_BADGE）、已示之边名相交——俱不得则隐（计数；开关开时条上示「另 N 条因重叠未示」，N 即此数）。
 *   框以字数估（U+2000 以上 1em、余 0.6em），四边各宽于排印 PADX／PADY，另加以屏素计之宽（缩放即复判）。择位之序＝relView.edges 之序（定序）。
 *   隐者悬停其边即现（panoPeekLabel），离开复判；拖动之中每帧重判（panoSimTick 末），拖开即现。点空白处或 Esc 解点选。
 *   AVOID 为门之反证所关（tools/qa/vision_r62x3.js）：关之则诸名一律居中点、不避不隐。
 * 二、弹性拖拽（panoSim*）：拖一人，以布局之同一力学之器（panoForceKit：一对之力、网格、边引力、向心、国聚、国心、积分、推开，
 *   俱与 panoLayout 共用一份；n ＞ GRID_MIN 时同用网格）逐帧牵动其余；放手后被拖者钉住，余者渐稳；
 *   ⟲ 复初布局（取 panoView.cache.pos，逐位同）、解诸钉、复视野。放大查看内亦可拖（以 relZoom.mirror 镜之，力学仍只一份）。
 *   ★ 偏置（裁二百五十五 一、裁二百五十六 二取甲）：初布局非严格平衡（布局末以推开收尾，且限速未尽收敛），
 *     以初位之合力 F(x0) 为零点，逐帧施 F(x) − F(x0)——不拖则无一人动；力之式与刚度不变，偏置只定静止之处。
 *     其量（全式，2026-10-21 实测）：只主角 |F(x0)| 中位 0.49、最大 2.49；显示全部（网格）中位 0.69、最大 6.43；
 *     不加偏置、全式松弛之最大位移：只主角 3.6、显示全部 8.3，俱小于主角盘半径 15（门 vision_r62x3 §五 断只主角 ＜15，见 panoBiasProbe）。
 *     〔r62-U-丙 乙段，2026-10-25，53 人实测〕只主角 |F(x0)| 中位 0.684、最大 3.543，松弛最大 5.233；显示全部中位 0.747、最大 8.802，
 *     松弛最大 15.345（伍参；逾盘半径，门只断只主角，备查上报）。力之式与参一字未动。
 *   每帧后另以名签矩形逐对推开一遍（PUSH 1；同布局收尾之式、同一 pushAll；钉者、被拖者不动，其对手全让），拖中名签不相压。
 *     〔r62-U-丙 乙段续 38608d9 曾改每帧推满 20 遍（甲）、被推者消逆推之速（乙 CONTACT）；帧耗退二至四倍、换样即复红，
 *      裁二百六十五 一1 撤之，PUSH 复 1、CONTACT 去。〕
 *   ★ 冷却收束（r62-U-丙 乙段再续，裁二百六十五 一2、3；同布局之法「先冷却、后一次推尽」）：
 *     放手后每帧 κ 乘 DECAY（κ 自 1 起，无底；拖中 κ 恒 1 不衰），积分每帧之位移（step 之速）乘 κ——力不改，只其所致之移渐收；
 *     κ ＜ KAPPA_MIN（0.01）即止，以帧计不以毫秒：DECAY 0.93 则放手后第 ⌈ln 0.01／ln 0.93⌉＝64 帧止（慢机帧少而形同）。
 *     止时（无论何由）以同一 pushAll 推至无交只一回：容差 FIN_TOL（1e-6）、至多 FIN_MAX（800）遍；其遍数、余交、最大位移、耗时记于 sim.fin。
 *     〔r62-U-丙 乙段三续，裁二百六十六 二〕FIN_MAX 50→800，与布局收尾（panoLayout 之「pass ＜ 800」）同上限、同源；FIN_TOL 不动。50 遍推不尽（只主角须至 112、显示全部 363 遍）。
 *     COOL＝false 即去冷却（κ 恒 1，门 vision_r62x3 §八 之反证）。
 *   止之由：κ 之限（cool）；连续 CALM_FRAMES（10）帧诸人之实移俱＜V_MIN 即提早止（calm；X3 续，裁二百五十八 一2）；
 *     至迟 SETTLE_MS 必止（limit；末 FADE_MS 内速渐归零，兜底）。CALM_FRAMES、V_MIN、SETTLE_MS 三值不动（裁二百六十五 一4）。
 *     alpha（限速 2＋40·alpha）每帧乘 DECAY 照旧。弹性每帧之推开余量 PUSH_GAP 0（裁二百五十八 一1）。
 *   帧耗（X3 续，裁二百五十七 二1）：拖动之中圆签不重求避盘（随边中点移）、边名隔帧一判；止动后二者俱全数重求，静止之形不变。
 *   ELASTIC、STOP、RESET_LAYOUT、RESET_FOCUS 为门之反证所关。初布局（panoLayout）之式与序不动，诸既有之门所量不变。
 * ================================================================== */
/* RESET_DRAWER（r62-U-丙 乙段，裁二百六十一 二2 登记、裁二百六十三 七2）：浮层 ⟲ 兼收底部抽屉——浮层内点人只开抽屉，抽屉即内嵌右栏之当；
 * 门 vision_r62x3 §七 4 断之，关之为其反证。 */
const PANO_SIM = { ELASTIC: true, STOP: true, RESET_LAYOUT: true, RESET_FOCUS: true, RESET_DRAWER: true, DRAG_ALPHA: 0.3, DECAY: 0.93,
                   V_MIN: 0.03, SETTLE_MS: 2500, FADE_MS: 500, PUSH: 1, PUSH_GAP: 0, HOLE: true, CALM_FRAMES: 10, LABEL_EVERY: 2,
                   COOL: true, KAPPA_MIN: 0.01, FIN_TOL: 1e-6, FIN_MAX: 800,   // 冷却收束（裁二百六十五 一；FIN_MAX 裁二百六十六 二）：见上注
                   GRID: true };   // LABEL_EVERY：拖动之中边名每二帧一判（X3 续，裁二百五十七 二1），止动后必再判   // GRID：n ＞ GRID_MIN 时同布局用网格（裁二百五十六 二）；门 §六 关之以量逐对精算之帧耗（「前」之数），站上恒开
let panoSim = null;
function panoSimInit() {
  const C = panoView.cache;
  if (!C || !C.N || !C.L || relView.mode !== "pano") return null;
  if (panoSim && panoSim.key === C.key) return panoSim;
  const N = C.N, n = N.length, K = panoForceKit(N, C.L, null, C.ox, C.oy);
  const ids = N.map(v => v.id), idx = new Map(ids.map((id, i) => [id, i])), nodes = ids.map(id => relView.nodes.get(id));
  if (nodes.some(v => !v)) return null;
  /* 偏置：初位（定形坐标 C.pos）处之合力 */
  N.forEach((v, i) => { const p = C.pos.get(v.id); K.X[i] = p[0]; K.Y[i] = p[1]; });
  const grid = PANO_SIM.GRID && K.grid;
  K.forces(true, grid);
  const BX = Float64Array.from(K.FX), BY = Float64Array.from(K.FY);
  nodes.forEach((v, i) => { K.X[i] = v.x; K.Y[i] = v.y; });
  panoSim = { key: C.key, K, grid, n, ids, idx, nodes, BX, BY, pin: new Uint8Array(n), fix: new Uint8Array(n), drag: -1, alpha: 0, kappa: 1,
              raf: 0, running: false, releasedAt: 0, frames: [], split: [], disp: [], ticks: 0, stoppedAt: 0, calm: 0, stoppedBy: "", fin: null };
  return panoSim;
}
function panoSimGrab(id) {
  const sim = panoSimInit();
  if (!sim) return;
  const i = sim.idx.get(id);
  if (i == null) return;
  sim.drag = i;
  sim.pin[i] = 0;
  sim.alpha = PANO_SIM.DRAG_ALPHA;
  sim.kappa = 1;                      // 拖中 κ 恒 1（裁二百六十五 一2）
  sim.releasedAt = 0;
  sim.calm = 0; sim.stoppedBy = ""; sim.fin = null;
  panoSimRun();
}
function panoSimDragTo(id, x, y) {
  const sim = panoSim;
  if (!sim || sim.drag < 0 || sim.drag !== sim.idx.get(id)) return;
  sim.K.X[sim.drag] = x; sim.K.Y[sim.drag] = y; sim.K.VX[sim.drag] = 0; sim.K.VY[sim.drag] = 0;
}
function panoSimRelease(id) {
  const sim = panoSim;
  if (!sim) return;
  const i = sim.idx.get(id);
  if (i != null) { sim.pin[i] = 1; sim.K.VX[i] = 0; sim.K.VY[i] = 0; }   // 放手即钉
  sim.drag = -1;
  sim.releasedAt = performance.now();
  sim.calm = 0;
  panoSimRun();
}
function panoSimRun() {
  const sim = panoSim;
  if (!sim || sim.running) return;
  sim.running = true;
  sim.raf = requestAnimationFrame(panoSimTick);
}
function panoSimStop() {
  if (!panoSim) return;
  if (panoSim.raf) cancelAnimationFrame(panoSim.raf);
  panoSim.running = false; panoSim.raf = 0;
}
function panoSimTick() {
  const sim = panoSim;
  if (!sim || !sim.running) return;
  if (panoSimFrame(sim, performance.now(), null)) sim.raf = requestAnimationFrame(panoSimTick);
}
/* 一帧（r62-U-丙 乙段续，裁二百六十四 三）：rAF 之 panoSimTick 与测试之钩 panoSimSync 共用此一份。
 *   t0：本帧之时（rAF 取 performance.now()；钩取虚拟之钟）；tEnd：止判之时（null 则取 performance.now()，即旧式）。返真则续帧。 */
function panoSimFrame(sim, t0, tEnd) {
  const K = sim.K, n = sim.n, X = K.X, Y = K.Y, nodes = sim.nodes;
  const now = () => (tEnd == null ? performance.now() : tEnd), tr = performance.now();   // tr：帧耗之起（实钟）
  if (relView.mode !== "pano" || !nodes[0].el || !nodes[0].el.isConnected) { panoSimStop(); return false; }
  if (sim.drag >= 0) { X[sim.drag] = nodes[sim.drag].x; Y[sim.drag] = nodes[sim.drag].y; }   // 被拖者之位以指针所写为准
  let fade = 1;
  if (sim.releasedAt) {
    sim.alpha *= PANO_SIM.DECAY;
    if (PANO_SIM.COOL) sim.kappa *= PANO_SIM.DECAY;                 // 冷却：放手后每帧乘 DECAY，无底（裁二百六十五 一2）
    const el = t0 - sim.releasedAt;
    if (PANO_SIM.STOP && el > PANO_SIM.SETTLE_MS - PANO_SIM.FADE_MS) fade = Math.max(0, (PANO_SIM.SETTLE_MS - el) / PANO_SIM.FADE_MS);
  }
  if (PANO_SIM.ELASTIC) {
    sim.fix.set(sim.pin);
    if (sim.drag >= 0) sim.fix[sim.drag] = 1;
    K.forces(true, sim.grid);                                         // 同一力学：与布局后半程同式（n ＞ GRID_MIN 同用网格）
    K.step(2 + 40 * sim.alpha, sim.BX, sim.BY, sim.fix, fade * sim.kappa);   // 减偏置；每帧之位移乘 κ（冷却）
    if (K.P.LABEL) for (let pass = 0; pass < PANO_SIM.PUSH; pass++) K.pushAll(sim.grid, sim.fix, PANO_SIM.PUSH_GAP);   // 名签逐对推开（同布局收尾之式，余量取 0）
  }
  let dmax = 0;   // 本帧诸人（被拖者除外）之最大位移（备查：渐停前之颤，裁二百五十七 二3）
  for (let i = 0; i < n; i++) {
    if (i === sim.drag) continue;
    const v = nodes[i], x = +X[i].toFixed(2), y = +Y[i].toFixed(2);
    if (x !== v.x || y !== v.y) { dmax = Math.max(dmax, Math.hypot(x - v.x, y - v.y)); v.x = x; v.y = y; panoPlaceNode(v); }
  }
  if (sim.releasedAt && sim.disp.length < 4000) sim.disp.push([+(t0 - sim.releasedAt).toFixed(1), +dmax.toFixed(3)]);
  if (sim.releasedAt) sim.calm = dmax < PANO_SIM.V_MIN ? sim.calm + 1 : 0;   // 止动之判取每帧实移（X3 续，裁二百五十八 一2）
  const t1 = performance.now();
  /* 置边（X3 续，裁二百五十七 二1）：拖动之中只改线，圆签不重求避盘、随边中点移（panoPlaceEdgeFast；避盘逐盘试位，为帧耗之大宗）；
   * 两端未动者略之。止动时全数 panoPlaceEdge 重求（见下），故静止之形与定式全同 */
  for (const e of relView.edges) {
    const L = e.simAt, ax = e.A.x, ay = e.A.y, bx = e.B.x, by = e.B.y;
    if (L && L[0] === ax && L[1] === ay && L[2] === bx && L[3] === by) continue;
    panoPlaceEdgeFast(e); e.simAt = [ax, ay, bx, by];
  }
  const t2 = performance.now();
  if (sim.ticks % PANO_SIM.LABEL_EVERY === 0) panoPlaceLabels();   // 边名隔帧一判；止动后必再判（见下）
  const t3 = performance.now();
  sim.ticks++;
  if (sim.split.length < 4000) sim.split.push([+(t1 - tr).toFixed(2), +(t2 - t1).toFixed(2), +(t3 - t2).toFixed(2)]);
  if (sim.frames.length < 4000) sim.frames.push(+(performance.now() - tr).toFixed(2));
  /* 止：κ ＜ KAPPA_MIN（冷却之限，以帧计）；或连续 CALM_FRAMES 帧诸人之实移（积分与推开之后之位置变）俱＜V_MIN（提早止）；SETTLE_MS 之限兜底 */
  const calm = !PANO_SIM.ELASTIC || sim.calm >= PANO_SIM.CALM_FRAMES;
  const cool = PANO_SIM.COOL && sim.kappa < PANO_SIM.KAPPA_MIN;
  const settled = sim.releasedAt && (calm || cool || (PANO_SIM.STOP && now() - sim.releasedAt >= PANO_SIM.SETTLE_MS));
  if (settled && PANO_SIM.STOP) {
    sim.running = false; sim.raf = 0; sim.stoppedAt = now(); sim.stoppedBy = calm ? "calm" : (cool ? "cool" : "limit");
    if (PANO_SIM.ELASTIC) panoSimFinish(sim);   // 收尾推尽，只此一回（裁二百六十五 一3）
    for (const e of relView.edges) { panoPlaceEdge(e); e.simAt = [e.A.x, e.A.y, e.B.x, e.B.y]; }   // 止：全数重置（圆签避盘照定式）
    panoPlaceLabels();
    return false;
  }
  return true;
}
/* 收尾推尽（裁二百六十五 一3）：止时以同一 pushAll（余量 PUSH_GAP 0、容差 FIN_TOL）推至无交，至多 FIN_MAX 遍，只此一回；
 *   钉者不动（fix 同末帧）。推后诸人之位照帧之式写回（两位小数）、重置其盘。sim.fin＝{ pass：所用遍数（含末一遍之验）, left：末遍所见相交之对数（0＝已无交；FIN_MAX 遍未尽则 ＞0）, d：最大位移,
 *   ms：推尽之耗时（实钟，含写回；裁二百六十六 二书之） }。 */
function panoSimFinish(sim) {
  const K = sim.K, n = sim.n, X = K.X, Y = K.Y, nodes = sim.nodes;
  let pass = 0, left = 0, d = 0;
  const t0 = performance.now();
  if (K.P.LABEL) {
    sim.fix.set(sim.pin);
    const PX = Float64Array.from(X), PY = Float64Array.from(Y);
    left = 1;
    for (; pass < PANO_SIM.FIN_MAX && left; pass++) left = K.pushAll(sim.grid, sim.fix, PANO_SIM.PUSH_GAP, PANO_SIM.FIN_TOL);
    for (let i = 0; i < n; i++) {
      d = Math.max(d, Math.hypot(X[i] - PX[i], Y[i] - PY[i]));
      const v = nodes[i], x = +X[i].toFixed(2), y = +Y[i].toFixed(2);
      if (x !== v.x || y !== v.y) { v.x = x; v.y = y; panoPlaceNode(v); }
    }
  }
  sim.fin = { pass, left, d: +d.toFixed(4), ms: +(performance.now() - t0).toFixed(2) };
}
/* 测试之钩（r62-U-丙 乙段续，裁二百六十四 三；门 tools/qa/vision_r62x3.js §八 取之，站上无人调之）：
 *   不经 rAF，以虚拟之钟（每帧 dt，默认 1000/60 ms）同步推进弹性，定步可复。拖 id 之人自其今位沿直线移 (dx, dy)（viewBox 之单位）
 *   共 steps 帧（同指针之途：写 relView.nodes、panoPlaceNode、panoSimDragTo），放手，再逐帧推进至止或至 maxFrames。
 *   放手前先止 rAF 之循环（panoSimStop）；帧之式与 rAF 同一 panoSimFrame。
 *   返 { frames：放手后至止之帧数（未止为 null）, by：止之由（cool／calm／limit）, disp：放手后每帧诸人之最大位移（收尾推尽之前）,
 *        fin：收尾推尽之 { pass, left, d, ms }（见 panoSimFinish） }。 */
function panoSimSync(id, dx, dy, steps, maxFrames, dt) {
  const sim = panoSimInit();
  if (!sim) return null;
  const i = sim.idx.get(id), v = relView.nodes.get(id);
  if (i == null || !v) return null;
  panoSimStop();
  const D = dt || 1000 / 60, S = steps || 14, M = maxFrames || 600;
  let t = 0;
  sim.drag = i; sim.pin[i] = 0; sim.alpha = PANO_SIM.DRAG_ALPHA; sim.kappa = 1; sim.releasedAt = 0; sim.calm = 0; sim.stoppedBy = ""; sim.fin = null;
  sim.running = true;
  const x0 = v.x, y0 = v.y;
  for (let k = 1; k <= S; k++) {
    v.x = +(x0 + dx * k / S).toFixed(2); v.y = +(y0 + dy * k / S).toFixed(2);
    panoPlaceNode(v);
    panoSimDragTo(id, v.x, v.y);
    t += D;
    panoSimFrame(sim, t, t);
  }
  sim.pin[i] = 1; sim.K.VX[i] = 0; sim.K.VY[i] = 0; sim.drag = -1; sim.releasedAt = t; sim.calm = 0;
  const d0 = sim.disp.length;
  let f = 0, live = true;
  while (live && f < M) { t += D; f++; live = panoSimFrame(sim, t, t); }
  sim.running = live;
  if (live) panoSimStop();
  return { frames: live ? null : f, by: live ? "" : sim.stoppedBy, disp: sim.disp.slice(d0).map(a => a[1]), fin: sim.fin };
}
/* ⟲（内嵌与放大查看同）：panoResetAll 复视野、复初布局、解诸钉；panoResetFocus 解点选（r62-X3 续二，裁二百六十 一1：站长所请）。
 * 「全部关系名」「显示全部」二开关是读者所设，⟲ 不动之。 */
function panoResetFocus() {
  if (PANO_SIM.RESET_FOCUS) resetRelFocus();
}
/* ⟲：复视野；并复初布局（逐位同 panoView.cache.pos）、解诸钉 */
function panoResetAll(svg) {
  if (svg) panoSetBox(svg, panoView.full);
  if (!PANO_SIM.RESET_LAYOUT || !panoView.cache) return;
  panoSimStop();
  panoSim = null;
  for (const v of relView.nodes.values()) {
    const p = panoView.cache.pos.get(v.p.id);
    if (!p) continue;
    v.x = p[0]; v.y = p[1];
    panoPlaceNode(v);
  }
  for (const e of relView.edges) { e.lab.dataset.t = ""; e.simAt = null; panoPlaceEdge(e); }
  panoPlaceLabels();
}
/* 偏置之量与「不加偏置」之松弛（备查，门 tools/qa/vision_r62x3.js §五 取之；裁二百五十六 三）：
 *   bias：诸人于初位（panoView.cache.pos）所受之合力 |F(x0)|（全式；网格与否同布局）。
 *   drift：不减偏置、照弹性之参（alpha 自 DRAG_ALPHA 起逐步乘 DECAY，限速 2＋40·alpha）自由松弛 steps 步（不推开），诸人离初位之距。
 *   门断只主角 drift 最大 ＜ 主角盘半径 15；反证：令一人之初位外移 20 而不重算布局，须红。 */
function panoBiasProbe(steps) {
  const C = panoView.cache;
  if (!C || !C.N || !C.L) return null;
  const N = C.N, n = N.length, K = panoForceKit(N, C.L, null, C.ox, C.oy);
  N.forEach((v, i) => { const p = C.pos.get(v.id); K.X[i] = p[0]; K.Y[i] = p[1]; });
  const X0 = Float64Array.from(K.X), Y0 = Float64Array.from(K.Y);
  K.forces(true, K.grid);
  const bias = N.map((v, i) => ({ id: v.id, f: Math.hypot(K.FX[i], K.FY[i]) }));
  let alpha = PANO_SIM.DRAG_ALPHA;
  for (let s = 0; s < (steps || 600); s++) { alpha *= PANO_SIM.DECAY; K.forces(true, K.grid); K.step(2 + 40 * alpha, null, null, null, 1); }
  const drift = N.map((v, i) => ({ id: v.id, d: Math.hypot(K.X[i] - X0[i], K.Y[i] - Y0[i]) }));
  const med = (a) => { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
  const top = (a, k) => a.slice().sort((x, y) => y[k] - x[k] || (x.id < y.id ? -1 : 1)).slice(0, 5).map(o => ({ id: o.id, name: personName(o.id), v: +o[k].toFixed(3) }));
  return { n, grid: K.grid, biasMed: +med(bias.map(o => o.f)).toFixed(3), biasMax: +Math.max(...bias.map(o => o.f)).toFixed(3), biasTop: top(bias, "f"),
           driftMed: +med(drift.map(o => o.d)).toFixed(3), driftMax: +Math.max(...drift.map(o => o.d)).toFixed(3), driftTop: top(drift, "d"),
           over5: drift.filter(o => o.d > 5).length };
}

/* 边名之择位 */
/* OWN_BADGE（落笔时补，x3c_try2 截图所见：「兄·私通」居中而为其边之圆签「2」所压）：其边自身之圆签亦为障，诸候位俱然；
 * 「圆签之上」一位之基线因之上移，令其框（含四边之宽）之底恰抵圆签之顶（x3c_try3 所见：旧基线 cy−10 之框与签相交）。
 * 关之即复原型之法（自身圆签一律不计），门之反证所关。 */
const PANO_ELAB = { AVOID: true, OWN_BADGE: true, FS: 10.5, PADX: 1.5, PADY: 1.5, PX_X: 1.6, PX_Y: 0.8, CELL: 60,
                    TS: [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.2, 0.8],
                    OFF: [14, -14, 24, -24], OFF_TS: [0.5, 0.4, 0.6, 0.3, 0.7] };   // OFF：点选态另试离线两侧之位（所示者少，离线不致误属）
const panoElabEm = (t) => [...t].reduce((w, ch) => w + (ch.charCodeAt(0) < 0x2000 ? 0.6 : 1), 0);
let panoElabStats = { mode: "off", shown: 0, hidden: 0, hiddenList: [] };
function panoPlaceLabels() {
  if (relView.mode !== "pano") return;
  const layer = document.querySelector("#rel-canvas .pano-elabels");
  if (!layer) return;
  const focus = relView.focus && relView.nodes.has(relView.focus) ? relView.focus : null;
  const mode = focus ? "focus" : (panoView.edgeLabels ? "all" : "off");
  panoShow(layer, mode !== "off");
  const stats = { mode, shown: 0, hidden: 0, hiddenList: [] };
  panoElabStats = stats;
  if (mode !== "off") panoPlaceLabelsIn(layer, mode, focus, stats);
  /* 「另 N 条因重叠未示」（§一百四十四 定 2）：开关开时示之，N＝本次所隐之数（点选态则为其所连诸边中所隐者）；N 为 0 不示 */
  const hc = document.querySelector("#rel-canvas .pano-hidden");
  if (hc) {
    const txt = panoView.edgeLabels && stats.hidden > 0 ? "另 " + stats.hidden + " 条因重叠未示" : "";
    if (hc.textContent !== txt) hc.textContent = txt;
    hc.hidden = !txt;
  }
}
function panoPlaceLabelsIn(layer, mode, focus, stats) {
  /* 屏上小字之排印宽于估（实量：1440 只主角约宽 1.5 单位，375「显示全部」k≈0.26 时约宽 8.6 单位＝约 2.2 屏素），
   * 故四边另加以屏素计之宽（PX_X／PX_Y 屏素，折为单位＝屏素÷k）；k 随缩放而变，缩放后复判（panoSetBox）。 */
  const svgEl = layer.ownerSVGElement, ctm = svgEl && svgEl.getScreenCTM && svgEl.getScreenCTM();
  const k = ctm && ctm.a > 0 ? ctm.a : 1, padX = PANO_ELAB.PADX + PANO_ELAB.PX_X / k, padY = PANO_ELAB.PADY + PANO_ELAB.PX_Y / k;
  stats.k = +k.toFixed(3);
  /* 障：诸名签、诸盘、诸圆签、已示之边名（以框计；格 CELL 分桶） */
  const C = PANO_ELAB.CELL, grid = new Map();
  const add = (b) => {
    for (let gx = Math.floor(b[0] / C); gx <= Math.floor(b[2] / C); gx++)
      for (let gy = Math.floor(b[1] / C); gy <= Math.floor(b[3] / C); gy++) {
        const key = gx + "," + gy; let a = grid.get(key); if (!a) grid.set(key, a = []); a.push(b);
      }
  };
  const hits = (b, own) => {
    for (let gx = Math.floor(b[0] / C); gx <= Math.floor(b[2] / C); gx++)
      for (let gy = Math.floor(b[1] / C); gy <= Math.floor(b[3] / C); gy++) {
        const a = grid.get(gx + "," + gy); if (!a) continue;
        for (const o of a) if (o !== own && b[0] < o[2] && o[0] < b[2] && b[1] < o[3] && o[1] < b[3]) return true;
      }
    return false;
  };
  for (const nd of relView.nodes.values()) {
    const hw = panoLabelEm(nd.p.name) * nd.fs / 2 + 1 + PANO_ELAB.PX_X / k;
    add([nd.x - hw, nd.y + nd.r + 3 - nd.fs * 0.1 - PANO_ELAB.PX_Y / k, nd.x + hw, nd.y + nd.r + 3 + nd.fs * 1.3 + PANO_ELAB.PX_Y / k]);   // 名签
    const R = nd.r + (nd.proto ? PANO_RING_W / 2 : 0.7) + 1;
    add([nd.x - R, nd.y - R, nd.x + R, nd.y + R]);                                            // 盘
  }
  const badgeBox = new Map();
  for (const e of relView.edges) if (e.badge) {
    const c = e.badge.querySelector("circle"), x = +c.getAttribute("cx"), y = +c.getAttribute("cy"), R = PANO_EDGE.BADGE_R;
    const b = [x - R, y - R, x + R, y + R]; badgeBox.set(e, b); add(b);
  }
  const FS = PANO_ELAB.FS;
  const boxAt = (x, base, w) => [x - w / 2 - padX, base - FS * 0.95 - padY, x + w / 2 + padX, base + FS * 0.3 + padY];
  for (const e of relView.edges) {
    e.lab.classList.remove("peek");
    const want = mode === "all" || e.a === focus || e.b === focus;
    if (!want) { panoShow(e.lab, false); continue; }
    const text = e.lab.textContent, w = panoElabEm(text) * FS;
    if (!PANO_ELAB.AVOID) {
      const mx = (e.A.x + e.B.x) / 2, my = (e.A.y + e.B.y) / 2 - (e.badge ? 10 : 4);
      panoAttr(e.lab, "x", +mx.toFixed(2)); panoAttr(e.lab, "y", +my.toFixed(2));
      panoShow(e.lab, true); stats.shown++; continue;
    }
    /* 候位：上次之位，次圆签之上（有圆签者），次沿边诸位 */
    const prev = e.lab.dataset.t || "";
    const cands = [];
    if (prev && (mode === "focus" || !prev.includes("@"))) cands.push(prev === "badge" || prev.includes("@") ? prev : +prev);
    if (e.badge && prev !== "badge") cands.push("badge");
    for (const t of PANO_ELAB.TS) if (String(t) !== prev) cands.push(t);
    if (mode === "focus") for (const o of PANO_ELAB.OFF) for (const t of PANO_ELAB.OFF_TS) { const c = t + "@" + o; if (c !== prev) cands.push(c); }
    const len = Math.hypot(e.B.x - e.A.x, e.B.y - e.A.y) || 1, ux = -(e.B.y - e.A.y) / len, uy = (e.B.x - e.A.x) / len;
    let placed = null;
    for (const c of cands) {
      let x, base;
      if (c === "badge") { const bb = badgeBox.get(e); x = (bb[0] + bb[2]) / 2; base = PANO_ELAB.OWN_BADGE ? bb[1] - FS * 0.3 - padY - 0.01 : (bb[1] + bb[3]) / 2 - 10; }
      else if (typeof c === "string") { const [t, o] = c.split("@").map(Number); x = e.A.x + (e.B.x - e.A.x) * t + ux * o; base = e.A.y + (e.B.y - e.A.y) * t + uy * o + FS * 0.33; }
      else { x = e.A.x + (e.B.x - e.A.x) * c; base = e.A.y + (e.B.y - e.A.y) * c - 4; }
      const b = boxAt(x, base, w);
      if (!hits(b, PANO_ELAB.OWN_BADGE ? null : badgeBox.get(e))) { placed = { c, x, base, b }; break; }
    }
    if (!placed) {
      panoShow(e.lab, false); stats.hidden++;
      stats.hiddenList.push(personName(e.a) + "—" + personName(e.b) + "「" + text + "」");
      continue;
    }
    e.lab.dataset.t = String(placed.c);
    panoAttr(e.lab, "x", +placed.x.toFixed(2)); panoAttr(e.lab, "y", +placed.base.toFixed(2));
    panoShow(e.lab, true); stats.shown++;
    add(placed.b);
  }
}
/* 悬停其边：因相交而隐者即现（移至层顶）；离开复判 */
function panoPeekLabel(e, on) {
  if (relView.mode !== "pano" || !e.lab) return;
  const focus = relView.focus;
  const active = focus ? (e.a === focus || e.b === focus) : panoView.edgeLabels;
  if (!active) return;
  if (on) {
    if (e.lab.style.display !== "none") return;
    const mx = (e.A.x + e.B.x) / 2, my = (e.A.y + e.B.y) / 2 - (e.badge ? 10 : 4);
    e.lab.setAttribute("x", +mx.toFixed(2)); e.lab.setAttribute("y", +my.toFixed(2));
    e.lab.style.display = ""; e.lab.classList.add("peek");
    e.lab.parentNode.appendChild(e.lab);
  } else if (e.lab.classList.contains("peek")) {
    panoPlaceLabels();
  }
}
/* 条上之小注（§一百四十四 定 1，取 a，一字不改） */
const PANO_NOTE = "点人物看其关系名；拖动人物可拉开";
/* 放大查看之提示句（全景；裁二百五十七 二4，375 宽不逾二行，门 vision_r62x3 §四 断之） */
const PANO_OVERLAY_HINT = "拖空白处平移 · 拖人物可拉开 · 滚轮/双指缩放 · 点连线/节点看关系";
/* 视框：宽限于全图之 0.12–1.5 倍；平移不出全图过远 */
function panoSetBox(svg, b) {
  const F = panoView.full;
  const w = Math.min(F.w * 1.5, Math.max(F.w * 0.12, b.w)), h = w * F.h / F.w;
  const x = Math.min(F.w - w * 0.25, Math.max(-w * 0.75, b.x)), y = Math.min(F.h - h * 0.25, Math.max(-h * 0.75, b.y));
  panoView.box = { x, y, w, h };
  svg.setAttribute("viewBox", x + " " + y + " " + w + " " + h);
  panoPlaceLabels();   // r62-X3：缩放则屏素之宽随之，边名复判
}
function panoToSvg(svg, cx, cy) {
  const r = svg.getBoundingClientRect(), b = panoView.box;
  return [b.x + (cx - r.left) / r.width * b.w, b.y + (cy - r.top) / r.height * b.h];
}
function panoZoomAt(svg, k, cx, cy) {
  const [sx, sy] = panoToSvg(svg, cx, cy), r = svg.getBoundingClientRect(), b = panoView.box;
  const w = b.w * k, h = b.h * k;
  panoSetBox(svg, { x: sx - (cx - r.left) / r.width * w, y: sy - (cy - r.top) / r.height * h, w, h });
}
/* 手势：按人拖人（鼠标、单指）；拖底平移（鼠标；触屏单指纵滑仍滚页）；Ctrl／⌘＋滚轮、双指缩放（常滚归页，见下）。
 * 拖动越 4px 即记 moved，其后之 click 不触高亮、不开出处。 */
function panoBindGestures(svg) {
  const ptr = new Map();
  let mode = null, start = null;
  svg.addEventListener("pointerdown", (e) => {
    ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    panoView.moved = false;
    const nodeEl = e.target.closest && e.target.closest(".rel-node");
    if (ptr.size === 2) {
      const p = [...ptr.values()];
      mode = "pinch";
      start = { box: { ...panoView.box }, d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y),
                mid: panoToSvg(svg, (p[0].x + p[1].x) / 2, (p[0].y + p[1].y) / 2) };
      for (const id of ptr.keys()) { try { svg.setPointerCapture(id); } catch { /* 已释 */ } }
    } else if (nodeEl) {
      mode = "node"; start = { id: nodeEl.dataset.node, x: e.clientX, y: e.clientY };
    } else if (e.pointerType !== "touch") {
      mode = "pan"; start = { box: { ...panoView.box }, x: e.clientX, y: e.clientY };
    } else mode = null;
  });
  svg.addEventListener("pointermove", (e) => {
    if (!ptr.has(e.pointerId)) return;
    ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const r = svg.getBoundingClientRect();
    if (mode === "pinch" && ptr.size === 2) {
      const p = [...ptr.values()], d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      if (d < 10) return;
      panoView.moved = true;
      const w = start.box.w * start.d / d, h = w * panoView.full.h / panoView.full.w;
      const mx = (p[0].x + p[1].x) / 2, my = (p[0].y + p[1].y) / 2;
      panoSetBox(svg, { x: start.mid[0] - (mx - r.left) / r.width * w, y: start.mid[1] - (my - r.top) / r.height * h, w, h });
    } else if (mode === "node") {
      if (!panoView.moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 4) return;
      if (!panoView.moved) { panoView.moved = true; try { svg.setPointerCapture(e.pointerId); } catch { /* 已释 */ } panoSimGrab(start.id); }
      const node = relView.nodes.get(start.id), [x, y] = panoToSvg(svg, e.clientX, e.clientY);
      node.x = +x.toFixed(2); node.y = +y.toFixed(2);
      panoPlaceNode(node);
      for (const ed of relView.edges) if (ed.a === start.id || ed.b === start.id) panoPlaceEdgeFast(ed);   // 止动后全数重求
      panoSimDragTo(start.id, node.x, node.y);   // r62-X3：余者由 panoSimTick 逐帧牵动
    } else if (mode === "pan") {
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!panoView.moved && Math.hypot(dx, dy) < 4) return;
      if (!panoView.moved) { panoView.moved = true; try { svg.setPointerCapture(e.pointerId); } catch { /* 已释 */ } }
      panoSetBox(svg, { x: start.box.x - dx / r.width * start.box.w, y: start.box.y - dy / r.height * start.box.h,
                        w: start.box.w, h: start.box.h });
    }
  });
  const lift = (e) => {
    ptr.delete(e.pointerId);
    if (mode === "node" && panoView.moved) panoSimRelease(start.id);   // r62-X3：放手即钉，余者渐稳
    if (ptr.size === 0) { mode = null; setTimeout(() => { panoView.moved = false; }, 30); }
    else if (mode === "pinch") mode = null;
  };
  svg.addEventListener("pointerup", lift);
  svg.addEventListener("pointercancel", lift);
  /* r62-X3：点空白处（未拖）解点选——点选一人即示其边名，须有退路 */
  svg.addEventListener("click", (e) => {
    if (panoView.moved || !relView.focus) return;
    if (e.target === svg) resetRelFocus();
  });
  /* 滚轮（r62-X2 续；裁二百五十二 二5，照站之先例——地图内嵌不拦滚轮，见 bindPanZoom 与 bindZoomGesture 之 wheel）：
   *   内嵌图常滚归页，不拦、不缩；Ctrl／⌘＋滚轮方缩放（触控板捏合于 Chromium／Firefox 即以 ctrlKey 之 wheel 至）。
   *   放大查看之克隆体另由 bindZoomGesture 绑，滚轮即缩放，照旧。
   *   缩放之比随 deltaY 连续（捏合之 deltaY 小而密，固定一步 0.85 则过疾）：鼠标一格（±100）约 0.85／1.17，与旧步同。 */
  svg.addEventListener("wheel", (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    const dy = e.deltaY * (e.deltaMode === 1 ? 33 : (e.deltaMode === 2 ? 400 : 1));
    panoZoomAt(svg, Math.exp(Math.max(-100, Math.min(100, dy)) * 0.0016), e.clientX, e.clientY);
  }, { passive: false });
}
/* 条上小注（r62-U-丙 乙段，裁二百六十一 三登记）：照 setOverlayHint 之法，以「；」分段——「；」随前段，各段入 .hint-seg（nowrap），
 * 段间置 <wbr> 为折行之机；段内不折、只于「；」后折行（682 开关开时旧折于「可｜拉开」词中）。textContent 与旧一字不差。 */
function setNoteSegs(el, text) {
  el.textContent = "";
  const segs = text.split("；");
  segs.forEach((seg, i) => {
    if (i) el.appendChild(document.createElement("wbr"));
    const sp = document.createElement("span");
    sp.className = "hint-seg";
    sp.textContent = seg + (i < segs.length - 1 ? "；" : "");
    el.appendChild(sp);
  });
}
/* 图下之条（在图框内、svg 之下）：「全部关系名」开关（r62-X3 由「边名」改名，§一百四十四 定 5）＋「另 N 条因重叠未示」＋小注＋缩放三钮。
 * 随图重绘而重建；以人为中心时图框清空，条亦随去。点选一人即示其关系名，无需开关；开关开则示全部，相交者先隐（见 panoPlaceLabels）。 */
function panoMountBar(canvas, svg) {
  const bar = document.createElement("div");
  bar.className = "pano-bar";
  /* r62-X3 续二（裁二百六十 一2）：条为容器（container-type: inline-size），其内一行为 flex；
   * 小注与「另 N 条」之另起一行以条（即图框）之宽为准，不以视窗之宽——两栏而框窄时亦折，开关不竖排 */
  const row = document.createElement("div");
  row.className = "pano-row";
  bar.appendChild(row);
  const lab = document.createElement("label");
  lab.className = "rel-filter";
  const cb = document.createElement("input");
  cb.type = "checkbox";
  cb.id = "pano-elabel";
  cb.checked = panoView.edgeLabels;
  cb.addEventListener("change", () => {
    panoView.edgeLabels = cb.checked;
    panoPlaceLabels();     // r62-X3：开则示全部关系名，相交者先隐（悬停其边即现）
  });
  lab.appendChild(cb);
  lab.appendChild(document.createTextNode("全部关系名"));
  row.appendChild(lab);
  /* r62-X3：开关旁「另 N 条因重叠未示」（N 照实，panoPlaceLabels 写之）与小注；图框窄时二者另起一行（容器查询，见 styles.css .pano-bar） */
  const aside = document.createElement("span");
  aside.className = "pano-aside";
  const hid = document.createElement("span");
  hid.className = "pano-hidden";
  hid.hidden = true;
  aside.appendChild(hid);
  const note = document.createElement("span");
  note.className = "pano-note";
  setNoteSegs(note, PANO_NOTE);
  aside.appendChild(note);
  row.appendChild(aside);
  const mid = () => { const r = svg.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  for (const [txt, aria, fn] of [["＋", "放大", () => panoZoomAt(svg, 0.8, ...mid())],
                                 ["－", "缩小", () => panoZoomAt(svg, 1.25, ...mid())],
                                 ["⟲", "复位视野、布局与点选", () => { panoResetAll(svg); panoResetFocus(); }]]) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pano-zoom";
    b.textContent = txt;
    b.setAttribute("aria-label", aria);
    b.addEventListener("click", fn);
    row.appendChild(b);
  }
  canvas.appendChild(bar);
}
const personName = (id) => (PEOPLE[id] ? PEOPLE[id].name : id);

function focusRelNode(pid) {
  relView.focus = pid;
  const neighbors = new Set([pid]);
  const mine = [];
  for (const edge of relView.edges) {
    const hit = edge.a === pid || edge.b === pid;
    edge.el.style.opacity = hit ? "0.95" : "0.06";
    edge.el.setAttribute("stroke-width", hit ? "2.6" : "1.2");
    if (edge.badge) edge.badge.style.opacity = hit ? "1" : "0.08";
    if (edge.lab) edge.lab.style.opacity = hit ? "1" : "0.08"; // 全景边名随其边（r62-X2）
    if (hit) {
      mine.push(...edge.rels);
      neighbors.add(edge.a);
      neighbors.add(edge.b);
    }
  }
  for (const node of relView.nodes.values()) {
    const op = neighbors.has(node.p.id) ? "1" : "0.22";
    node.el.style.opacity = op;
    if (node.badgeEl) node.badgeEl.style.opacity = op; // 徽记已移出 <g>，须同步淡出（r24a）
    node.el.classList.toggle("focused", node.p.id === pid);
  }
  showRelDetail(mine, pid);
  panoPlaceLabels();   // r62-X3：点选一人即示其所连诸边之名
}
function resetRelFocus() {
  relView.focus = null;
  /* r62-X3 续二：放大查看开时（relZoom.mirror 非空），克隆体系于点选之态克隆而来，亦同解（浮层 ⟲ 所需） */
  const both = (el, f) => { if (!el) return; f(el); const m = relZoom.mirror && relZoom.mirror.get(el); if (m) f(m); };
  for (const edge of relView.edges) {
    both(edge.el, (el) => { el.style.opacity = ""; el.setAttribute("stroke-width", "1.6"); });
    both(edge.badge, (el) => { el.style.opacity = ""; });
    both(edge.lab, (el) => { el.style.opacity = ""; });
  }
  for (const node of relView.nodes.values()) {
    const op = relView.isolated.has(node.p.id) ? "0.25" : "";
    both(node.el, (el) => { el.style.opacity = op; el.classList.remove("focused"); });
    both(node.badgeEl, (el) => { el.style.opacity = op; }); // 同上
  }
  panoPlaceLabels();   // r62-X3
  const panel = $("#rel-panel");
  panel.textContent = "";
  const h3 = document.createElement("h3");
  h3.textContent = "关系详情";
  panel.appendChild(h3);
  const p = document.createElement("p");
  p.className = "map-status";
  p.textContent = "点人物节点，高亮其一度关系；点连线看出处。";
  panel.appendChild(p);
}
function relDetailTitle(rels, pid) {
  if (pid) return personName(pid) + " 的一度关系（" + rels.length + "）";
  if (rels.length > 1) return personName(rels[0].person_a) + " — " + personName(rels[0].person_b) +
    "（" + rels.length + " 重关系）";
  return "这条关系";
}
/* 关系详情正文（姓名行＋小传＋关系列表＋并线说明），不含标题与操作按钮。
 * 内嵌右侧卡片（#rel-panel）与全屏底部抽屉共用此函数，确保两处内容严格一致：
 * 多重关系全部列出、rel_label、可靠度、依据（source_note）。 */
function relDetailBody(rels, pid, beforeNav) {
  const frag = document.createDocumentFragment();
  if (pid && PEOPLE[pid]) {
    // 人物详情姓名行：完整形式（如 管仲 → 姬姓管氏，名夷吾，字仲）
    const nl = nameLineNode(PEOPLE[pid], "small");
    if (nl) frag.appendChild(nl);
  }
  if (pid && PEOPLE[pid] && PEOPLE[pid].short_bio) {
    const bio = document.createElement("p");
    bio.className = "rel-bio";
    bio.textContent = PEOPLE[pid].short_bio;
    frag.appendChild(bio);
  }
  const ul = document.createElement("ul");
  ul.className = "rel-list";
  for (const rel of rels) {
    const li = document.createElement("li");
    const line = document.createElement("div");
    line.textContent = personName(rel.person_a) + " ·" + rel.rel_label + "· " + personName(rel.person_b);
    li.appendChild(line);
    const meta = document.createElement("div");
    meta.className = "rel-meta";
    const chip = document.createElement("span");
    chip.className = "chip";
    chip.style.borderColor = REL_COLORS[rel.rel_type];
    chip.style.color = REL_COLORS[rel.rel_type];
    chip.textContent = rel.rel_type;
    meta.appendChild(chip);
    addChip(meta, "可靠度 " + rel.reliability, "rel-" + rel.reliability);
    if (rel.source_note) {
      const note = document.createElement("span");
      note.className = "rel-note";
      /* r53 ⚑H 扩施 `relations.source_note`（②款七栏之一，65 对星号／47 对反引号）：
       * 此处是本栏**唯一之文本流落点**（内嵌右卡与全屏抽屉共用本函数，故两处同施）；
       * 另有三处落在 SVG `<title>` 元素内（`pairTip()` 与 ego 节点提示），
       * 那是 tooltip、装不了元素节点，**本件不治**，已列于 `docs/delivery_vision_r53.md` §三之 title 清单。 */
      note.appendChild(mdInlineFrag(rel.source_note));
      meta.appendChild(note);
    }
    li.appendChild(meta);
    ul.appendChild(li);
  }
  frag.appendChild(ul);
  if (!pid && rels.length > 1) {
    // 并线规则随卡注明：同对人物合并为一线，虚线含义在此交代（图例只留提示）
    const note = document.createElement("p");
    note.className = "rel-pair-note";
    note.textContent = "两人的多重关系在图上并为一线、以数字徽记标记；连线虚线表示所列关系可靠度皆为中/低，实线表示至少一条为 high。";
    frag.appendChild(note);
  }
  if (pid && PEOPLE[pid]) frag.appendChild(relEventsNode(pid, beforeNav));
  return frag;
}
/* 「所系之事」（r61-N；裁二百二十二 ①-3：补「点二级只见关系、不见其事」之缺）。
 * 内嵌右卡与全屏抽屉同经 relDetailBody 而至，故两处同形；beforeNav 只在抽屉一路传入（先退全屏再跳）。
 * ★ 二级：列其所挂之事——年、题、presence 之签，按全站同一 evtCompare（year_bce, sort_key, id）排；
 *   条数＝其 event_people 行数。⚠ personEvents 以事去重，而 validate.py **不禁**同一（事, 人）二行——今库重对为 0
 *   （2026-10-14 实测）；他日若有，此处并为一条而资料库人物签之事数计二，tools/qa/vision_r61n.js 断二数相等，当场报差。
 *   点一事落编年并展开其卡
 *   （goSearchEvent，全站搜索事件组之落法，不另立）。
 * ★ 一级：**只书其数、不列**——一级之事自有时间线（含原文、地图之亲至轨迹），抽屉再列一遍是第二份呈现，
 *   日后两处必分叉；且一级挂链多至数十条，抽屉会被它淹掉而关系反居其后。其时间线之钮已在操作行，不重设。
 * ★ presence 之签：形同时间线 eventChipsNode 之 personal 签（亲至 rel-high；「相关」rel-low），字取数据之值；
 *   「不在」照 conventions §6（v1.27 c）「前端展示暂同相关」取 rel-low。提示之语照 eventPeopleNode 既有之注：
 *   「相关」＝史文无其在场明文——**不得写成或暗示「不在场」**（§6／§7）。
 *   〔r61-U：PRESENCE_TIP 一表与在场之谓词 isPresent 已移至文件前部「presence 三值」一节，全站共用。〕 */
function relEventsNode(pid, beforeNav) {
  const evts = personEvents(pid);
  const sec = document.createElement("section");
  sec.className = "rel-evts";
  sec.dataset.pid = pid;
  const h4 = document.createElement("h4");
  h4.textContent = "所系之事（" + evts.length + "）";
  sec.appendChild(h4);
  if (isProto(pid)) {
    sec.classList.add("is-proto");
    const p = document.createElement("p");
    p.className = "rel-evts-note";
    p.textContent = "一级人物之事按年铺于其时间线，亲至者并落其地图。";
    sec.appendChild(p);
    return sec;
  }
  if (!evts.length) return sec;
  const ul = document.createElement("ul");
  ul.className = "rel-evt-list";
  for (const e of evts) {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button";
    b.className = "rel-evt";
    b.dataset.eid = e.id;
    b.dataset.presence = e.presence;
    const y = document.createElement("span");
    y.className = "rel-evt-year";
    y.textContent = yearLabel(e.year_bce);
    const t = document.createElement("span");
    t.className = "rel-evt-title";
    t.textContent = e.title;
    b.appendChild(y);
    b.appendChild(t);
    addChip(b, e.presence, isPresent(e.presence) ? "rel-high" : "rel-low");
    b.lastChild.title = PRESENCE_TIP[e.presence] || e.presence;
    b.addEventListener("click", () => { if (beforeNav) beforeNav(); goSearchEvent(e.id, null); });
    li.appendChild(b);
    ul.appendChild(li);
  }
  sec.appendChild(ul);
  return sec;
}
function showRelDetail(rels, pid) {
  rels = sortRelsByType(rels);
  const panel = $("#rel-panel");
  panel.textContent = "";
  const h3 = document.createElement("h3");
  h3.textContent = relDetailTitle(rels, pid);
  panel.appendChild(h3);
  panel.appendChild(relDetailBody(rels, pid));
  const acts = document.createElement("p");
  acts.className = "rel-actions";
  // 并观入口（r16）：两人关系卡（pid 为空的成对卡）、且二人皆主角 → 「并观其迹」
  if (!pid && rels.length && bothProto(rels[0].person_a, rels[0].person_b)) {
    const cbtn = document.createElement("button");
    cbtn.type = "button";
    cbtn.className = "cmp-enter";
    cbtn.textContent = "并观其迹 →";
    cbtn.addEventListener("click", () => goCompare(rels[0].person_a, rels[0].person_b));
    acts.appendChild(cbtn);
  }
  if (pid && relView.mode === "pano") {
    const center = document.createElement("button");
    center.type = "button";
    center.textContent = "◎ 以 " + personName(pid) + " 为中心";
    center.addEventListener("click", () => relRecenter(pid));
    acts.appendChild(center);
  }
  if (pid && PROTAGONISTS.some(m => m.id === pid)) {
    const go = document.createElement("button");
    go.type = "button";
    go.textContent = "查看 " + personName(pid) + " 的时间线 →";
    go.addEventListener("click", () => setHash(pid, "timeline"));
    acts.appendChild(go);
  }
  if (relView.mode === "pano") {
    const clear = document.createElement("button");
    clear.type = "button";
    clear.textContent = "清除高亮";
    clear.addEventListener("click", resetRelFocus);
    acts.appendChild(clear);
  }
  panel.appendChild(acts);
  // r62-W：留页名单中人（单人之卡），加「时间线／地图」之链
  if (pid && isRetained(pid) && hasPersonPage(pid)) panel.appendChild(pageLinksNode(pid, "rel-page-links"));
}
/* 全屏放大态：点边/点节点 → 底部抽屉（复用地图抽屉的开合/下滑/遮罩/ESC 三件套）。
 * 内容与内嵌右侧卡片一致；仅保留「查看时间线」这一不与全屏冲突的操作（先退出全屏再跳转）。 */
function showRelDetailDrawer(rels, pid) {
  rels = sortRelsByType(rels);
  const wrap = document.createElement("div");
  wrap.appendChild(relDetailBody(rels, pid, () => { closeDrawer(); closeRelOverlay(); }));
  const acts = document.createElement("p");
  acts.className = "rel-actions";
  // 并观入口（r16）：全屏抽屉内的成对卡同样提供「并观其迹」（先退出全屏再进并观）
  if (!pid && rels.length && bothProto(rels[0].person_a, rels[0].person_b)) {
    const cbtn = document.createElement("button");
    cbtn.type = "button";
    cbtn.className = "cmp-enter";
    cbtn.textContent = "并观其迹 →";
    cbtn.addEventListener("click", () => { closeDrawer(); closeRelOverlay(); goCompare(rels[0].person_a, rels[0].person_b); });
    acts.appendChild(cbtn);
  }
  if (pid && PROTAGONISTS.some(m => m.id === pid)) {
    const go = document.createElement("button");
    go.type = "button";
    go.textContent = "查看 " + personName(pid) + " 的时间线 →";
    go.addEventListener("click", () => { closeDrawer(); closeRelOverlay(); setHash(pid, "timeline"); });
    acts.appendChild(go);
  }
  if (acts.childNodes.length) wrap.appendChild(acts);
  // r62-W：留页名单中人，抽屉同设「时间线／地图」之链（先退全屏再跳）
  if (pid && isRetained(pid) && hasPersonPage(pid)) wrap.appendChild(pageLinksNode(pid, "rel-page-links", () => { closeDrawer(); closeRelOverlay(); }));
  openDrawer(relDetailTitle(rels, pid), wrap);
}

/* ---------- 全站搜索（r11）：一框检索人物/地点/事件/原文/文献，纯前端包含匹配 ----------
 * 匹配口径：小写化＋去空格的包含匹配；字段间以「|」隔断，避免跨字段误连。
 * 直达语义：人物（主角）→时间线，人物（非主角）→其 ego 关系图；地点→地图并高亮；
 * 事件→编年定位展开；原文→编年卡内定位到引文块；**文献→资料库·来源页并展开该条**。
 *
 * 第五组「文献」（r27 补入）——起因是一个可检验的缺口：**孙武**。《左传》《国语》零明文，
 * 依 conventions §2 T 层通例不立 `people` 行（r27 裁定 2），其名只存于 `E228.summary` 与
 * `S011.notes`；而全站搜索此前四组里没有一组覆盖 `sources`，于是 `notes` 里那句
 * 「《孙子》作者不见于经传」搜不到——**本库特意写下的那条分层说明，读者只能靠翻资料库撞见**。
 * 资料库自己的搜索框（libRows）本就逐字段查、包含 notes，缺的只是全站这一框，故补一组即可。 */
const searchNorm = (s) => (s || "").toLowerCase().replace(/\s+/g, "");
const SEARCH_GROUPS = [
  { key: "people", name: "人物" },
  { key: "places", name: "地点" },
  { key: "events", name: "事件" },
  { key: "passages", name: "原文" },
  { key: "sources", name: "文献" },
];
const SEARCH_LIMIT = 8; // 每组先显 8 条，「更多」展开
let SEARCH_INDEX = [];
let PLACE_PROTOS = new Map(); // place_id → 在此地有事件的主角（按主角序）
const search = { opts: [], active: -1, expanded: new Set(), timer: 0 };

const protoRank = (pid) => {
  const i = PROTAGONISTS.findIndex(m => m.id === pid);
  return i < 0 ? 99 : i;
};
/* ⚠ 旧函数 `protoForEvent(eid)`（「这条事件该归哪位主角的时间线」）已于 r25 随事件落点改制退役：
 * 它存在的唯一理由是「事件没有自己的落点，须临时挑一位主角当宿主」，而挑法本身只能是猜——
 * 当前人物语境优先、否则主角序中首个亲至者。编年视图给出全库事件的正式落点后，这道猜测不再需要。
 * 由编年卡的挂链人物签回人物线时，人是读者点的，不必替他挑（见 goEventPerson）。 */

/* 编年卡「所系人物」签的落点：主角 → 其时间线**并定位到同一条事件**（往返精确到事，不只到人）；
 * 非主角无时间线，落其 ego 关系图（同 goSearchPerson 的既有语义）。
 * r62-W 续命（裁二百四十九 一，§一百十六）：留页名单中人（RETAINED_PAGES）有时间线，照一级之式入之并定位此事——
 *   判据由 isProto 改为 hasPersonPage（一级或留页、且在库）；签之样式（徽、国色、is-proto）不动，仍照二级。 */
function goEventPerson(pid, eid) {
  if (!hasPersonPage(pid)) { goSearchPerson(pid); return; }
  pendingSpot = { view: "timeline", type: "event", eid };
  setHash(pid, "timeline");
}

function buildSearchIndex() {
  PLACE_PROTOS = new Map();
  const evPlace = Object.fromEntries(DATA.events.map(e => [e.id, e.place_id]));
  for (const l of DATA.event_people) {
    if (!isProto(l.person_id) || !PEOPLE[l.person_id]) continue;
    const plid = evPlace[l.event_id];
    if (!plid) continue;
    if (!PLACE_PROTOS.has(plid)) PLACE_PROTOS.set(plid, []);
    const arr = PLACE_PROTOS.get(plid);
    if (!arr.includes(l.person_id)) arr.push(l.person_id);
  }
  for (const arr of PLACE_PROTOS.values()) arr.sort((a, b) => protoRank(a) - protoRank(b));

  SEARCH_INDEX = [];
  for (const p of DATA.people) {
    SEARCH_INDEX.push({
      group: "people",
      text: searchNorm([p.name, p.alt_names, p.xing, p.shi, p.ming, p.zi].filter(Boolean).join("|")),
      label: p.name,
      sub: [nameLineText(p, false), p.state, isProto(p.id) ? "主角" : ""].filter(Boolean).join(" · "),
      go: () => goSearchPerson(p.id),
    });
    /* r62-W：留页名单中人另出二条——「<名> · 时间线」「<名> · 地图」，直入其人物页（主条之落法不改：二级照旧入其关系页）。
     * 检索文本同其主条，故搜其名、别名即三条相随；入人物组之计数。 */
    if (isRetained(p.id)) {
      for (const [v, t] of [["timeline", "时间线"], ["map", "地图"]]) {
        SEARCH_INDEX.push({
          group: "people",
          text: searchNorm([p.name, p.alt_names, p.xing, p.shi, p.ming, p.zi].filter(Boolean).join("|")),
          label: p.name + " · " + t,
          sub: "留页 · 旧为一级",
          pageView: v, pid: p.id,
          go: () => setHash(p.id, v),
        });
      }
    }
  }
  for (const pl of DATA.places) {
    SEARCH_INDEX.push({
      group: "places",
      text: searchNorm([pl.ancient_name, pl.modern_location].filter(Boolean).join("|")),
      label: pl.ancient_name,
      sub: [pl.state, pl.modern_location || "地望不详"].filter(Boolean).join(" · "),
      go: () => goSearchPlace(pl.id),
    });
  }
  /* r25：**全库事件一律入索引**，不再要求有主角挂链。
   * 旧码此处有一行 `if (!protoForEvent(e.id)) continue;`——因为当时事件唯一的落点是主角时间线，
   * 无主角挂链者搜出来也无处可去，故索引干脆跳过它们；r24a 走查实测这使当时全部无挂链事件
   * 一概全站不可达（含 E205 齐太史书「崔杼弑其君」、E206 弭兵之会），
   * 上报后领队裁定甲案。r25 编年视图既已给出全库事件的落点，此处的过滤便随之取消。 */
  for (const e of DATA.events) {
    const pl = e.place_id ? PLACES[e.place_id] : null;
    SEARCH_INDEX.push({
      group: "events",
      // 事发地古名/今地一并入检索文本：搜「临淄」应见发生于临淄之事
      text: searchNorm([e.title, e.summary, pl && pl.ancient_name, pl && pl.modern_location]
        .filter(Boolean).join("|")),
      label: e.title,
      sub: [yearLabel(e.year_bce), e.lu_reign, e.category, pl && pl.ancient_name]
        .filter(Boolean).join(" · "),
      go: () => goSearchEvent(e.id, null),
    });
  }
  for (const q of DATA.passages) {   // 同上：引文亦不再按「其事有无主角」筛，落点同为编年
    const src = SOURCES[q.source_id];
    const evt = EVENTS[q.event_id];
    const snippet = q.quote_original.length > 24 ? q.quote_original.slice(0, 24) + "…" : q.quote_original;
    SEARCH_INDEX.push({
      group: "passages",
      text: searchNorm([q.quote_original, q.modern_note].filter(Boolean).join("|")),
      label: snippet,
      sub: [(src ? src.title : q.source_id) + (q.quote_type && q.quote_type !== "原文" ? "（" + q.quote_type + "）" : ""),
            evt ? yearLabel(evt.year_bce) + " " + evt.title : ""].filter(Boolean).join(" · "),
      go: () => goSearchEvent(q.event_id, q.id),
    });
  }
  /* 文献组：来源行的书名/篇章/性质/**说明**一并入检索文本。
   * `notes` 是本库对该源之分层与用法的编者说明（如 S011 注明「《孙子》作者不见于经传」），
   * 是「查无此人而有说明可读」这一路读者动线的唯一落点，故不可漏。 */
  for (const s of DATA.sources) {
    SEARCH_INDEX.push({
      group: "sources",
      text: searchNorm([s.title, s.work, s.section, s.author, s.category, s.source_type, s.notes]
        .filter(Boolean).join("|")),
      label: s.title,
      sub: [srcTypeOf(s.id), s.section, s.category].filter(Boolean).join(" · "),
      go: () => goSearchSource(s.id),
    });
  }
}

/* 文献直达：落资料库「来源」页并展开该条（不预填资料库自己的检索框——
 * 预填会把列表筛成一行，读者反而看不见它在全部文献中的位置）。落锚由 consumeLibSpot 完成。 */
function goSearchSource(sid) {
  pendingSpot = { view: "library", type: "source", sid };
  setHash(null, "library", "sources", "");
}
function goSearchPerson(pid) {
  if (isProto(pid) && PEOPLE[pid]) { setHash(pid, "timeline"); return; }
  setHash(null, "relations", null, null, pid); // r61-V：址记其人（旧式落 `#/relations`＋pendingSpot，后退即失其人）
}
function goSearchPlace(plid) {
  const cands = PLACE_PROTOS.get(plid) || [];
  /* r28 裁定 15：**全库无事目落其上之地**（如甬东），旧码一路退到名册首位主角——
   * 读者从首页搜「甬东」，却站到了文姜的地图上，宿主与其地全无干系。
   * 改在退到名册首位之前先试**该地所属国之主角**：越地落越人、郑地落郑人，一眼知其所以然。
   * 国名解析复用编年国色签的同一口径（按字符序取首个可识别的国色家族名，故「共/卫」得卫、
   * 「齐鲁间」得齐），不另立一套。**只插这一项**：有事目之地、以及读者已在某人页内搜索
   * （personCtx 尚在）两种既有路径的落点一字未变。 */
  let hostByPlaceState = null;   // 名字避开 buildPersonGroups 内既有的 byState（分组用），二者无关
  if (!cands.length) {
    const raw = (PLACES[plid] || {}).state || "";
    let key = null;
    for (const ch of raw) { if (STATE_FAMILY_VAR[ch]) { key = ch; break; } }
    if (key) hostByPlaceState = (PROTAGONISTS.find(m => PEOPLE[m.id] && panoStateKey(PEOPLE[m.id]) === key) || {}).id;
  }
  const pid = (personCtx && cands.includes(personCtx) ? personCtx : cands[0]) ||
              personCtx || hostByPlaceState || (PROTAGONISTS.find(m => PEOPLE[m.id]) || {}).id;
  if (!pid) return;
  pendingSpot = { view: "map", type: "place", placeId: plid };
  setHash(pid, "map");
}
/* 事件／原文命中一律落编年（r25）。
 * 旧行为是落「某位主角的时间线」，须先由 protoForEvent 猜一位主角作宿主——那本是权宜：
 * 事件当时没有自己的落点。编年既已是全库事件的正式落点，语义就该统一：
 * **事件属于编年，人物线是它的一个视角**。挂链人物由卡内徽记签给出，一点即回其人物线，
 * 通路未失、且不再有「这条事件归谁」的猜测。 */
function goSearchEvent(eid, qid) {
  if (!EVENTS[eid]) return;
  pendingSpot = qid
    ? { view: "chronicle", type: "quote", eid, qid }
    : { view: "chronicle", type: "event", eid };
  setHash(null, "chronicle");
}

function initSearch() {
  buildSearchIndex();
  const box = $("#site-search");
  const input = $("#global-search");
  const pop = $("#search-pop");
  const toggle = $("#search-toggle");
  const isNarrow = () => window.matchMedia("(max-width: 680px)").matches;

  const openPop = () => {
    pop.hidden = false;
    input.setAttribute("aria-expanded", "true");
  };
  const closePop = () => {
    pop.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    search.opts = [];
    search.active = -1;
  };
  const collapseNarrow = () => {
    if (isNarrow()) {
      box.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
    }
  };

  toggle.addEventListener("click", () => {
    const open = box.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
    if (open) input.focus();
    else closePop();
  });

  const markActive = () => {
    search.opts.forEach((el, i) => {
      el.classList.toggle("active", i === search.active);
      el.setAttribute("aria-selected", String(i === search.active));
    });
    const cur = search.opts[search.active];
    if (cur) {
      input.setAttribute("aria-activedescendant", cur.id);
      cur.scrollIntoView({ block: "nearest" });
    } else {
      input.removeAttribute("aria-activedescendant");
    }
  };
  const choose = (go) => {
    closePop();
    collapseNarrow();
    input.blur();
    go();
  };

  function runSearch(raw) {
    const q = searchNorm(raw);
    if (!q) { closePop(); return; }
    pop.textContent = "";
    search.opts = [];
    search.active = -1;
    let optSeq = 0, total = 0;
    for (const g of SEARCH_GROUPS) {
      const hits = SEARCH_INDEX.filter(en => en.group === g.key && en.text.includes(q));
      if (!hits.length) continue;
      total += hits.length;
      const head = document.createElement("div");
      head.className = "search-ghead";
      head.setAttribute("role", "presentation");
      head.textContent = g.name + " · " + hits.length;
      pop.appendChild(head);
      const showAll = search.expanded.has(g.key);
      for (const en of (showAll ? hits : hits.slice(0, SEARCH_LIMIT))) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "search-opt";
        b.id = "sr-opt-" + (optSeq++);
        b.setAttribute("role", "option");
        b.setAttribute("aria-selected", "false");
        if (en.pageView) { b.dataset.pview = en.pageView; b.dataset.pid = en.pid; }   // r62-W 留页之条
        const lab = document.createElement("strong");
        lab.textContent = en.label;
        b.appendChild(lab);
        if (en.sub) {
          const sub = document.createElement("span");
          sub.className = "search-sub";
          sub.textContent = en.sub;
          b.appendChild(sub);
        }
        b.addEventListener("click", () => choose(en.go));
        pop.appendChild(b);
        search.opts.push(b);
      }
      if (!showAll && hits.length > SEARCH_LIMIT) {
        const more = document.createElement("button");
        more.type = "button";
        more.className = "search-opt search-more";
        more.id = "sr-opt-" + (optSeq++);
        more.setAttribute("role", "option");
        more.setAttribute("aria-selected", "false");
        more.textContent = "更多（还有 " + (hits.length - SEARCH_LIMIT) + " 条）→";
        more.addEventListener("click", () => {
          const keep = search.opts.indexOf(more);
          search.expanded.add(g.key);
          runSearch(raw);
          search.active = Math.min(keep, search.opts.length - 1);
          markActive();
          input.focus();
        });
        pop.appendChild(more);
        search.opts.push(more);
      }
    }
    if (!total) {
      const em = document.createElement("div");
      em.className = "search-empty";
      em.textContent = SEARCH_EMPTY;
      pop.appendChild(em);
    }
    openPop();
  }

  input.addEventListener("input", () => {
    clearTimeout(search.timer);
    search.timer = setTimeout(() => {
      search.expanded.clear();
      runSearch(input.value);
    }, 200); // 输入防抖 200ms
  });
  input.addEventListener("focus", () => {
    if (searchNorm(input.value)) runSearch(input.value);
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closePop();
      collapseNarrow();
      return;
    }
    if (pop.hidden || !search.opts.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const n = search.opts.length;
      search.active = e.key === "ArrowDown"
        ? (search.active + 1) % n
        : (search.active - 1 + n) % n;
      markActive();
    } else if (e.key === "Enter") {
      e.preventDefault();
      (search.opts[Math.max(search.active, 0)] || search.opts[0]).click();
    }
  });
  document.addEventListener("pointerdown", (e) => {
    if (box.contains(e.target)) return;
    closePop();
    if (isNarrow() && !searchNorm(input.value)) collapseNarrow();
  });
}

/* ---------- 分享卡生成器（r11）：canvas 运行时合成，零依赖 ----------
 * 构图：青铜双线框＋回纹带（几何抽象，非纹理贴图）＋站名＋主角色签＋
 * 邀请语（SHARE_COPY.invite）＋站点二维码（assets/share/qr.png）＋域名。
 * 两版尺寸：1080×1440（3:4 竖图）与 1080×1080（方图）。 */
const SHARE_SERIF = '"Songti SC","Noto Serif CJK SC","STSong","SimSun",serif';
const SHARE_SANS = 'system-ui,"PingFang SC","Microsoft YaHei",sans-serif';
const shareView = { w: 1080, h: 1440, qr: null, qrFailed: false };
const shareDialog = { close: () => {}, isOpen: () => false };

function showToast(el, msg) {
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(el._toastTimer);
  el._toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}
async function copySiteLink(toastEl) {
  let ok = true;
  try {
    await navigator.clipboard.writeText(SITE_URL);
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = SITE_URL;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      ok = document.execCommand("copy");
      ta.remove();
    } catch { ok = false; }
  }
  showToast(toastEl, ok ? SHARE_COPY.copied : "复制未成——链接是 " + SITE_URL);
}

function loadShareQR() {
  return new Promise((resolve) => {
    if (shareView.qr || shareView.qrFailed) return resolve(shareView.qr);
    const im = new Image();
    im.onload = () => { shareView.qr = im; resolve(im); };
    im.onerror = () => { shareView.qrFailed = true; resolve(null); };
    im.src = "assets/share/qr.png";
  });
}
/* 手动字距逐字绘制（canvas letterSpacing 兼容性不齐），居中于 cx */
function drawSpacedLine(ctx, text, cx, y, spacing) {
  const chars = [...text];
  const widths = chars.map(ch => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  let x = cx - total / 2;
  chars.forEach((ch, i) => {
    ctx.fillText(ch, x, y);
    x += widths[i] + spacing;
  });
}
/* 中文换行：超宽即断，标点不落行首 */
function wrapCJK(ctx, text, maxW) {
  const NO_HEAD = "，。、；：？！——…»」』）·";
  const lines = [];
  let cur = "";
  for (const ch of text) {
    if (cur && ctx.measureText(cur + ch).width > maxW && !NO_HEAD.includes(ch)) {
      lines.push(cur);
      cur = ch;
    } else cur += ch;
  }
  if (cur) lines.push(cur);
  return lines;
}
/* 涡纹徽记（甲版 brand mark，与 favicon.svg / 站头同一形）——零依赖几何绘制。
 * 双同心 3/4 弧＋中心点，box 为 64 视口映射后的边长（px），居中于 (cx,cy)。 */
function drawSpiralMark(ctx, cx, cy, box, color) {
  const s = box / 64;                 // 64 视口 → box px
  const TOP = -Math.PI / 2, LEFT = Math.PI; // 顶点起、左点止，顺时针 270°
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.lineWidth = 5 * s;
  ctx.beginPath();
  ctx.arc(cx, cy, 20 * s, TOP, LEFT, false); // 外弧 r=20
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 10 * s, TOP, LEFT, false); // 内弧 r=10
  ctx.stroke();
  ctx.beginPath();
  ctx.fillStyle = color;
  ctx.arc(cx, cy, 2.6 * s, 0, Math.PI * 2); // 中心点
  ctx.fill();
  ctx.restore();
}
/* 回纹带（雷纹钥匙纹）——「青铜的线」，单元几何绘制 */
function drawMeanderBand(ctx, cx, y, width, u, color) {
  const step = u * 1.5;
  const n = Math.max(1, Math.floor(width / step));
  let x = cx - (n * step - (step - u)) / 2;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2, u / 8);
  ctx.lineCap = "butt";
  ctx.lineJoin = "miter";
  for (let i = 0; i < n; i++) {
    ctx.beginPath();
    ctx.moveTo(x, y + u);
    ctx.lineTo(x, y);
    ctx.lineTo(x + u, y);
    ctx.lineTo(x + u, y + u * 0.7);
    ctx.lineTo(x + u * 0.32, y + u * 0.7);
    ctx.lineTo(x + u * 0.32, y + u * 0.36);
    ctx.lineTo(x + u * 0.64, y + u * 0.36);
    ctx.stroke();
    x += step;
  }
  ctx.restore();
}

function drawShareCard() {
  const canvas = $("#share-canvas");
  const W = shareView.w, H = shareView.h;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const square = H <= W;

  // 绢帛底＋青铜双线框
  ctx.fillStyle = "#F4EDDF";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(68, 118, 107, 0.9)";
  ctx.lineWidth = 3;
  ctx.strokeRect(30, 30, W - 60, H - 60);
  ctx.lineWidth = 1.2;
  ctx.strokeRect(44, 44, W - 88, H - 88);

  const L = square
    ? { band: 88, mark: 150, markBox: 60, title: 268, titleSize: 104, ticks: 320, invite: 428, inviteSize: 40, qrTop: 500, qrBox: 380, domain: 944, bandBottom: H - 92 }
    : { band: 118, mark: 200, markBox: 76, title: 356, titleSize: 122, ticks: 424, invite: 556, inviteSize: 50, qrTop: 716, qrBox: 430, domain: 1240, bandBottom: H - 156 };

  drawMeanderBand(ctx, W / 2, L.band, W * 0.5, 26, "rgba(68, 118, 107, 0.6)");
  drawMeanderBand(ctx, W / 2, L.bandBottom, W * 0.5, 26, "rgba(68, 118, 107, 0.6)");

  // 涡纹徽记（甲版 brand mark，居站名之上，暖赭；与 favicon / 站头 / og-card 同一形）
  drawSpiralMark(ctx, W / 2, L.mark, L.markBox, "#B4652F");

  // 站名
  ctx.fillStyle = "#2E2A24";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = "700 " + L.titleSize + "px " + SHARE_SERIF;
  drawSpacedLine(ctx, "经纬春秋", W / 2, L.title, L.titleSize * 0.16);

  /* 国色家族色点一行（r22 由「每主角一枚色签」改为「每国色家族一枚色点」）。
   * 改动理由是构图承重、非排版微调，勿改回按人计：旧法一行宽 = 40×主角数 − 14，随主角数线性增长——
   * 23 主角时 906px（距内框净宽 992px 仅余 43px），26 主角时 1026px，起点 x=27 已越出外框 x=30。
   * 按国色家族计数后，增长源由「主角数」变为「国色家族数」：新增主角不再加宽，唯新立国色家族才 +1 枚，
   * 而家族数增长远慢于主角数（一国可容数位主角，添人多半不添族；实数以 STATE_FAMILY_VAR 为准）。
   * 按 dotGap=44 现算，家族数一行宽＝44×(族数−1)+20，现行族数下远小于内框净宽 992px，余量充裕。
   * 色序与色值同源 STATE_FAMILY_VAR / familyColor()——与首页分区、关系全景阵营底晕共用同一份，不另写。 */
  const fams = Object.keys(STATE_FAMILY_VAR);
  const dotR = 10, dotGap = 44;
  let tx = W / 2 - ((fams.length - 1) * dotGap) / 2;
  for (const st of fams) {
    ctx.fillStyle = familyColor(st) || "#B4652F";
    ctx.beginPath();
    ctx.arc(tx, L.ticks + 4, dotR, 0, Math.PI * 2);
    ctx.fill();
    tx += dotGap;
  }

  // 邀请语（N2）：一行放不下时优先在「——」处分行，再退一般换行
  ctx.fillStyle = "#2E2A24";
  ctx.font = "400 " + L.inviteSize + "px " + SHARE_SERIF;
  const invite = SHARE_COPY.invite;
  const maxW = W - 240;
  const spacing = L.inviteSize * 0.1;
  const fits = (t) => ctx.measureText(t).width + spacing * Math.max(0, [...t].length - 1) <= maxW;
  let lines;
  if (fits(invite)) lines = [invite];
  else if (invite.includes("——")) {
    const cut = invite.indexOf("——") + 2;
    lines = [invite.slice(0, cut), invite.slice(cut)];
    if (!lines.every(fits)) lines = wrapCJK(ctx, invite, maxW);
  } else lines = wrapCJK(ctx, invite, maxW);
  lines.forEach((ln, i) => {
    drawSpacedLine(ctx, ln, W / 2, L.invite + i * L.inviteSize * 1.62, spacing);
  });

  // 二维码：生绢衬块＋整数倍缩放绘制（关平滑，保模块锐利可扫）
  const box = L.qrBox;
  const bx = W / 2 - box / 2, by = L.qrTop;
  ctx.fillStyle = "#FBF7EC";
  ctx.fillRect(bx, by, box, box);
  ctx.strokeStyle = "#DCD2BC";
  ctx.lineWidth = 2;
  ctx.strokeRect(bx, by, box, box);
  if (shareView.qr) {
    const im = shareView.qr;
    const scale = Math.max(1, Math.floor((box - 48) / im.width));
    const qs = im.width * scale;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(im, Math.round(W / 2 - qs / 2), Math.round(by + box / 2 - qs / 2), qs, qs);
    ctx.imageSmoothingEnabled = true;
  } else {
    ctx.fillStyle = "#7A7166";
    ctx.font = "400 32px " + SHARE_SANS;
    ctx.textAlign = "center";
    ctx.fillText("扫码请访问 " + SITE_DOMAIN, W / 2, by + box / 2);
    ctx.textAlign = "left";
  }

  // 域名
  ctx.fillStyle = "#7A7166";
  ctx.font = "400 " + (square ? 32 : 36) + "px " + SHARE_SANS;
  drawSpacedLine(ctx, SITE_DOMAIN, W / 2, L.domain, 2);
}

/* 支持本站·收款码弹层（r18，Xu 裁定：仅支付宝单通道）。
 * 主入口＝首页底部分享行首位「支持本站」；次级入口＝关于页安静一行。同一弹层：
 * 桌面居中 #support-overlay、手机复用底部抽屉 openDrawer；卡内为收款码＋配句（一字不改）。
 * 收款码为本地资产（assets/support/alipay-qr.png），非外链，遵站点零运行时依赖红线。 */
const SUPPORT_BLESSING = "感恩支持，庭燎之光，以待君子"; // 配句一字不改，不另加任何说明文字
const supportDialog = { close: () => {}, isOpen: () => false };
function supportContentNode() {
  const wrap = document.createElement("div");
  wrap.className = "support-body";
  const img = document.createElement("img");
  img.className = "support-qr";
  img.src = "assets/support/alipay-qr.png";
  img.alt = "支付宝收款码·经纬春秋";
  img.width = 240; img.height = 240;
  const p = document.createElement("p");
  p.className = "support-blessing";
  p.textContent = SUPPORT_BLESSING;
  wrap.appendChild(img); wrap.appendChild(p);
  return wrap;
}
function initSupport() {
  const overlay = $("#support-overlay");
  const closeBtn = $("#support-close");
  if (!overlay || !closeBtn) return;
  let lastFocus = null;
  const openDesktop = () => {
    lastFocus = document.activeElement;
    overlay.hidden = false;
    document.body.classList.add("no-scroll");
    closeBtn.focus();
  };
  const closeDesktop = () => {
    if (overlay.hidden) return;
    overlay.hidden = true;
    document.body.classList.remove("no-scroll");
    if (lastFocus && lastFocus.isConnected) lastFocus.focus();
  };
  supportDialog.close = closeDesktop;
  supportDialog.isOpen = () => !overlay.hidden;
  const open = () => {
    if (window.matchMedia("(max-width: 680px)").matches) openDrawer("支持本站·支付宝扫一扫", supportContentNode());
    else openDesktop();
  };
  $("#btn-support").addEventListener("click", open);
  const sl = $("#support-link"); if (sl) sl.addEventListener("click", open);
  closeBtn.addEventListener("click", closeDesktop);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) closeDesktop(); });
  overlay.addEventListener("keydown", (e) => { if (e.key === "Tab") { e.preventDefault(); closeBtn.focus(); } });
}
function initShare() {
  const overlay = $("#share-overlay");
  const closeBtn = $("#share-close");
  let lastFocus = null;

  const hasShareAPI = typeof navigator.share === "function";
  if (hasShareAPI) {
    $("#btn-web-share").hidden = false;
    $("#btn-share-native").hidden = false;
  }

  const openShare = async () => {
    lastFocus = document.activeElement;
    overlay.hidden = false;
    document.body.classList.add("no-scroll");
    await loadShareQR();
    drawShareCard();
    closeBtn.focus();
  };
  const closeShare = () => {
    if (overlay.hidden) return;
    overlay.hidden = true;
    document.body.classList.remove("no-scroll");
    if (lastFocus && lastFocus.isConnected) lastFocus.focus();
  };
  shareDialog.close = closeShare;
  shareDialog.isOpen = () => !overlay.hidden;

  $("#btn-share-card").addEventListener("click", openShare);
  closeBtn.addEventListener("click", closeShare);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) closeShare(); });
  // 简易焦点圈定（对话框内 Tab 循环）
  overlay.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    const f = overlay.querySelectorAll("button:not([hidden])");
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  document.querySelectorAll(".share-sizes button").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".share-sizes button").forEach(b =>
        b.setAttribute("aria-pressed", String(b === btn)));
      const [w, h] = btn.dataset.size.split("x").map(Number);
      shareView.w = w;
      shareView.h = h;
      drawShareCard();
    });
  });

  $("#btn-share-download").addEventListener("click", () => {
    const name = "chunqiu-share-" + shareView.w + "x" + shareView.h + ".png";
    $("#share-canvas").toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      showToast($("#share-toast"), "分享卡已下载");
    }, "image/png");
  });
  $("#btn-share-copy").addEventListener("click", () => copySiteLink($("#share-toast")));
  $("#btn-copy-link").addEventListener("click", () => copySiteLink($("#footer-toast")));

  const nativeShare = (withImage) => async () => {
    const data = { title: "经纬春秋", text: SHARE_COPY.invite, url: SITE_URL };
    try {
      if (withImage) {
        const blob = await new Promise(res => $("#share-canvas").toBlob(res, "image/png"));
        if (blob) {
          const file = new File([blob], "chunqiu-share.png", { type: "image/png" });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title: data.title, text: data.text });
            return;
          }
        }
      }
      await navigator.share(data);
    } catch { /* 用户取消或环境受限：静默 */ }
  };
  if (hasShareAPI) {
    $("#btn-share-native").addEventListener("click", nativeShare(true));
    $("#btn-web-share").addEventListener("click", nativeShare(false));
  }
}

/* ---------- 启动 ---------- */
/* ---------- 首访三步引导（r14，Xiangtao 反馈四）：一次性 spotlight，localStorage 记忆 ----------
 * 步骤：①首页高亮齐国「点一个国，选一个人」；②文姜时间线实际展开首卡「每张卡都能点开」；
 * ③高亮人物子导航「三面看一个人」。跳过/开始探索后记 localStorage，关于页可重看。 */
/* r54-1（任务书 §二之 1）：此键自 r14 起只记「见过与否」，而其唯一写入之处在 endTour()——
 * 故凡**未走完**者（读者重载、切页、关标签、径自不理）一律不留记，下次再访导览又覆到地图上。
 * ★ 实测（2026-09-26，1440×900 无头 Chromium，本机 python -m http.server 同源）：
 *   点「跳过」→ 键得 "1"；Esc → 键得 "1"；走完三步 → 键得 "1"；**中途重载 → 键仍为 `null` 且导览复现**。
 *   即：任务书 §二之 1 所书「略过之后仍为 null」于「跳过」一钮不复现，其病实在「未走完即无记」
 *   （与 §一之表所书「未走完即无记」一致）。详见 docs/delivery_vision_r54.md §验收偏差上报。
 * 治法：键之值由一态改记「走到哪一步、是否走完」，且**逐步落记**（不俟走完）。
 *   旧值 `"1"`（r14–r53 所写）一律读作「已走完」，向后兼容；解析不出者同断为已走完——
 *   宁可少弹一次，不可把读者的旧记当没有。 */
const TOUR_KEY = "chunqiu_tour_v1";
const tour = { active: false, i: 0, steps: null, prevFocus: null };
/* 读所记之进度：null＝一无所记（真首访）；{ step, done }＝走到第 step 步（0 基）、是否走完。
 * localStorage 不可用（隐私模式）时一律当作已走完，与 r14 之 tourSeen() 同——不自动打扰。 */
function tourRead() {
  let raw;
  try { raw = localStorage.getItem(TOUR_KEY); } catch { return { step: -1, done: true }; }
  if (raw == null) return null;
  if (raw === "1") return { step: -1, done: true };       // r14–r53 之旧值
  try {
    const o = JSON.parse(raw);
    if (o && typeof o === "object") {
      const step = Number.isInteger(o.step) ? o.step : -1;
      return { step, done: !!o.done };
    }
  } catch { /* 非本站所写／已损：落回已走完 */ }
  return { step: -1, done: true };
}
function tourWrite(step, done) {
  try { localStorage.setItem(TOUR_KEY, JSON.stringify({ v: 1, step, done: !!done })); }
  catch { /* 隐私模式：本会话内不复弹 */ }
}
function tourSeen() { return tourRead() != null; }
function tourMarkSeen() { tourWrite(tour.steps ? tour.i : -1, true); }
function tourStepDefs() {
  return [
    // 第一步强制首页地图模式（用户可能停在列表模式，此处显式归位再取位）
    { go: () => { homeMode = "map"; setHash(null, "home"); },
      find: () => document.querySelector('.home-state[data-state="齐"]'),
      label: "第一步 / 三", text: "择一国，选一人" },
    { go: () => setHash("P_WENJIANG", "timeline"),
      prep: () => { const d = $("#timeline-list").querySelector("details"); if (d) d.open = true; },
      find: () => $("#timeline-list").querySelector("details"),
      label: "第二步 / 三", text: "点每张卡，出处、可靠度均可呈现" },
    { go: () => setHash("P_WENJIANG", "timeline"),
      find: () => $("#person-nav"),
      label: "第三步 / 三", text: "时间线、地图、关系，三面看一人" },
  ];
}
/* from：自第几步起（0 基）。未给或越界一律自首步起。首页「继续导览」按钮以此接上前次之进度。 */
function startTour(from) {
  tour.active = true;
  tour.steps = tourStepDefs();
  tour.i = Number.isInteger(from) && from > 0 && from < tour.steps.length ? from : 0;
  tour.prevFocus = document.activeElement;
  showTourStep();
}
function showTourStep() {
  const step = tour.steps[tour.i];
  /* ★ r54-1 §二之 1：逐步落记（done=false）。写在这里而不在 endTour——
   * 「未走完即无记」之病正出于只在收尾写一次；读者中途离去，此记已落。 */
  tourWrite(tour.i, false);
  syncTourEntry();
  step.go(); // 导航到该步视图（幂等：已在则原地 render）
  // render 或异步 hashchange 后目标才出现，rAF 轮询直至就绪
  waitForEl(step.find, () => {
    if (step.prep) step.prep();
    requestAnimationFrame(() => placeTour(step));
  });
}
/* 「已布局」＝元素存在且有真实盒（非 display:none）。目标视图仍隐藏时其子元素虽在 DOM
 * 但 getBoundingClientRect() 为 0×0，据此把「已渲染出真实位置」与「仅存在于隐藏视图」区分开。 */
function elLaidOut(el) {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}
function waitForEl(find, cb, tries) {
  tries = tries == null ? 60 : tries;
  // 根因：切视图经 setHash→location.hash→hashchange→render 为异步，且旧视图子元素仍留在 DOM。
  // 仅判「元素存在」会命中隐藏视图里的残留元素（rect 0×0）→定位落到左上角。故须等其真正布局出盒。
  if (elLaidOut(find()) || tries <= 0) { cb(); return; }
  requestAnimationFrame(() => waitForEl(find, cb, tries - 1));
}
function placeTour(step) {
  const overlay = $("#tour");
  overlay.hidden = false;
  const last = tour.i === tour.steps.length - 1;
  $("#tour-step").textContent = step.label;
  $("#tour-text").textContent = step.text;
  $("#tour-next").textContent = last ? "开始探索" : "下一步";
  const el = step.find();
  const hole = $("#tour-hole");
  /* r54-4（裁七十二取乙）：浮卡之位改由 CSS 全权定（侧置／窄屏下置），此处不再写其 top/left。
   * ★ 故「元素缺席」之兜底亦不必再把卡搬到屏心——卡本就在一个固定的位上，只须去其孔。
   *   旧版此处写 `pop.style.left/top/transform` 三笔行内样式，写下即盖过 CSS 之位，故一并去之。 */
  if (!elLaidOut(el)) {           // 元素缺席或仍无真实盒（超时兜底）：只去其孔，卡照在其固定之位
    hole.style.display = "none";
    $("#tour-next").focus();
    return;
  }
  el.scrollIntoView({ block: "center", behavior: "instant" });
  requestAnimationFrame(() => { drawTourHole(el); $("#tour-next").focus(); });
}
function drawTourHole(el) {
  const r = el.getBoundingClientRect();
  const pad = 6;
  const hole = $("#tour-hole");
  hole.style.display = "block";
  hole.style.top = Math.max(2, r.top - pad) + "px";
  hole.style.left = Math.max(2, r.left - pad) + "px";
  hole.style.width = Math.min(r.width + pad * 2, window.innerWidth - 6) + "px";
  hole.style.height = (r.height + pad * 2) + "px";
  /* r54-4（裁七十二取乙）：此处原有四行按高亮孔算浮卡之 top／left（「就近落位」），已去——
   * 正是那四行使卡落在孔旁而压住地图（375px 实测遮 54.1%）。卡之位今全在 styles.css 之 .tour-pop。
   * ★ 本函数遂只管孔，不管卡；resize／scroll 之 repositionTour 亦只重画孔（卡是 fixed，不须重排）。 */
}
function tourNext() {
  if (!tour.active) return;
  if (tour.i >= tour.steps.length - 1) { endTour(); return; }
  tour.i++;
  showTourStep();
}
function endTour() {
  tour.active = false;
  $("#tour").hidden = true;
  tourMarkSeen();
  syncTourEntry();
  // 完成或跳过后一律返回首页默认态（清人物语境，收起子导航），并轻提示「选一个人开始」。
  // 重看引导（关于页入口）走同一路径，落点一致。
  personCtx = null;
  setHash(null, "home");
  showEndTip();
}
/* 收尾轻提示：底部居中安静一行，约 3.4 秒后淡出（role=status 供读屏播报） */
function showEndTip() {
  const tip = $("#tour-endtip");
  if (!tip) return;
  tip.hidden = false;
  requestAnimationFrame(() => tip.classList.add("show"));
  clearTimeout(tip._timer);
  tip._timer = setTimeout(() => {
    tip.classList.remove("show");
    setTimeout(() => { if (!tip.classList.contains("show")) tip.hidden = true; }, 320);
  }, 3400);
}
function repositionTour() {
  if (!tour.active) return;
  const step = tour.steps[tour.i];
  const el = step && step.find();
  if (el) drawTourHole(el);
}
/* 首页常驻之导览入口（r54-1 §二之 3）：其文随所记之进度变——
 * 一无所记／已走完＝「初次导览 →」；走到第 N 步而未走完＝「继续导览 · 第 N 步 →」。
 * ★ 此按钮是「不自动弹」之后唯一常驻的明路，故其存在不系于任何存储状态：
 *   localStorage 不可用时其文照出，点之照走（那正是旧版一向不弹导览、首页又无入口之缺）。 */
const TOUR_STEP_ORD = ["一", "二", "三", "四", "五"];
function syncTourEntry() {
  const btn = $("#home-tour-entry");
  if (!btn) return;
  const rec = tourRead();
  const total = (tour.steps || tourStepDefs()).length;
  const mid = rec && !rec.done && rec.step >= 0 && rec.step < total - 1;
  btn.dataset.resume = mid ? String(rec.step) : "";
  btn.textContent = mid
    ? "继续导览 · 第" + (TOUR_STEP_ORD[rec.step] || (rec.step + 1)) + "步 →"
    : "初次导览 · " + (TOUR_STEP_ORD[total - 1] || total) + "步 →";
}

/* ---------- 首页引言（r54-1 §三「首页之言」） ----------
 * 三句：是什么（HTML 内静态一句）／有多大（本函数注入，数自 DATA.meta）／凭什么（本函数注入）。
 * ★ 一个数也不写死：句二四数俱取 DATA.meta.tables，年代取 year_range_bce 经 yearLabel 成文
 *   ——与页脚 #footer-stats、头部 #site-frontier 同一口径、同一来源，故新事入库即自涨。
 * ★ 不走 innerHTML（红线六）：只以 createTextNode／createElement 建节点。 */
/* ---------- 屏10 晋中军将历任（#/tenures，r60-A；料取 `site/data/office_tenures.json`） ----------
 * 一条时间轴＋逐任之卡：每卡其人（连人物）、起止之年、职名之字面（`title_text`）。
 * ★ 三栏（title_evidence／title_certainty／certainty）是我们判其可信之具，不是读者要读的东西：
 *   `title_certainty` 之括注全文一字不入本页；`certainty` 不入本页；
 *   唯 `title_evidence === "推"`（职名无明文、系由旁证推得者）之任，卡上缀一小记号「职名系推」，
 *   点开一句话并链回仓库——此记号之字与样式（`.tn-infer`）只属 office_tenures 之职名之别，
 *   与 r60-B 之「核对状态」记号（verify_status）二物，类名、字面俱不相犯。
 * ★ 起止之年一律照库显示，不自改、不作任期之判断；其在轴上之位亦一律取库中年。
 * ★ 数据照库：不手写一任之史料；任数、首尾之年皆跑时自数。 */
const TENURE_REPO_URL = "https://github.com/QuinnyXu/chunqiu/blob/main/data/csv/office_tenures.csv";
const TENURE_INFER_NOTE = "晋之史文无此任之职名明文，其任系由旁人之口与自述推得，故记作「推」。";
function renderTenures() {
  const host = $("#tn-body");
  if (!host) return;
  host.textContent = "";
  const rows = (DATA.office_tenures || []).slice();
  const intro = $("#tn-intro");
  if (!rows.length) {
    intro.textContent = "";
    const p = document.createElement("p");
    p.className = "tn-note tn-err";
    p.textContent = "任期表未载入。";
    host.appendChild(p);
    return;
  }
  const mk = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const yrs = (r) => r.start_year_bce === r.end_year_bce
    ? yearLabel(r.start_year_bce)
    : yearLabel(r.start_year_bce) + "—" + yearLabel(r.end_year_bce);
  const lo = Math.min(...rows.map(r => r.start_year_bce));   // 最早（如 -632）
  const hi = Math.max(...rows.map(r => r.end_year_bce));     // 最晚（如 -509）
  const span = hi - lo;
  const pct = (y) => ((y - lo) / span * 100);
  const isInfer = (r) => r.title_evidence === "推";
  const nInfer = rows.filter(isInfer).length;
  intro.textContent = "晋国中军将之历任，自" + yearLabel(lo) + "至" + yearLabel(hi) + "，库中共 " + rows.length +
    " 任，依先后排列。各任之年与职名照史文所书；其中 " + nInfer +
    " 任之职名史文无明文、系由旁证推得，卡上另作记号。";

  // 一、时间轴：一条总带，段宽按年；一年之任亦有最小宽度，段点之即跳至其卡
  const axis = mk("div", "tn-axis");
  axis.setAttribute("role", "group");
  axis.setAttribute("aria-label", "历任时间轴，" + yearLabel(lo) + "至" + yearLabel(hi));
  const strip = mk("div", "tn-strip");
  const cardOf = {};
  rows.forEach(r => {
    const name = (PEOPLE[r.person_id] || {}).name || r.person_id;
    const b = mk("button", "tn-seg" + (isInfer(r) ? " is-infer" : ""));
    b.type = "button";
    b.style.left = pct(r.start_year_bce) + "%";
    b.style.width = "max(" + (pct(r.end_year_bce) - pct(r.start_year_bce)) + "%, 6px)";
    const lab = name + " " + yrs(r) + (isInfer(r) ? "（职名系推）" : "");
    b.title = lab;
    b.setAttribute("aria-label", lab + "，跳至其卡");
    b.addEventListener("click", () => {
      const c = cardOf[r.id];
      if (c) { c.scrollIntoView({ block: "center", behavior: "smooth" }); c.focus({ preventScroll: true }); }
    });
    strip.appendChild(b);
  });
  axis.appendChild(strip);
  const ticks = mk("div", "tn-ticks");
  ticks.setAttribute("aria-hidden", "true");
  for (let y = Math.ceil(lo / 20) * 20; y <= hi; y += 20) {
    const t = mk("span", "tn-tick", yearLabel(y));
    t.style.left = pct(y) + "%";
    ticks.appendChild(t);
  }
  axis.appendChild(ticks);
  host.appendChild(axis);

  // 二、逐任之卡
  const ol = mk("ol", "tn-list");
  rows.forEach((r, i) => {
    const li = mk("li", "tn-card" + (isInfer(r) ? " is-infer" : ""));
    li.id = "tn-" + r.id;
    li.tabIndex = -1;
    cardOf[r.id] = li;
    const head = mk("div", "tn-head");
    head.appendChild(mk("span", "tn-ord", "第 " + (i + 1) + " 任"));
    const pe = PEOPLE[r.person_id];
    const a = mk("a", "tn-person", pe ? pe.name : r.person_id);
    /* r62-W 续命（裁二百四十九 一）：有人物页者（一级或留页，hasPersonPage）入其时间线；余者入其关系页。
     * 留页之人不经 goSearchPerson（其主条照旧入关系页，搜索之义不改），故此处自判。 */
    const tnPage = hasPersonPage(r.person_id);
    a.href = tnPage ? buildHash(r.person_id, "timeline") : buildHash(null, "relations", null, null, r.person_id);
    a.title = tnPage ? "查看其人物（时间线）" : "查看其人物（关系图）";
    a.addEventListener("click", (ev) => {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button === 1) return;
      ev.preventDefault();
      if (tnPage) setHash(r.person_id, "timeline"); else goSearchPerson(r.person_id);
    });
    head.appendChild(a);
    head.appendChild(mk("span", "tn-years", yrs(r)));
    li.appendChild(head);
    li.appendChild(mk("p", "tn-title", r.title_text));
    if (isInfer(r)) {
      const wrap = mk("div", "tn-infer-wrap");
      const btn = mk("button", "tn-infer", "职名系推");
      btn.type = "button";
      btn.setAttribute("aria-expanded", "false");
      const note = mk("p", "tn-infer-note");
      note.id = "tn-note-" + r.id;
      note.hidden = true;
      note.appendChild(document.createTextNode(TENURE_INFER_NOTE));
      const lk = mk("a", null, "依据见仓库之任期表 →");
      lk.href = TENURE_REPO_URL;
      lk.target = "_blank";
      lk.rel = "noopener";
      note.appendChild(lk);
      btn.setAttribute("aria-controls", note.id);
      btn.addEventListener("click", () => {
        const open = note.hidden;
        note.hidden = !open;
        btn.setAttribute("aria-expanded", String(open));
      });
      wrap.appendChild(btn);
      wrap.appendChild(note);
      li.appendChild(wrap);
    }
    // 卡内小带：本任在全表轴上之位（与总带同一刻度）
    const mini = mk("div", "tn-mini");
    mini.setAttribute("aria-hidden", "true");
    const mb = mk("span", "tn-mini-bar" + (isInfer(r) ? " is-infer" : ""));
    mb.style.left = pct(r.start_year_bce) + "%";
    mb.style.width = "max(" + (pct(r.end_year_bce) - pct(r.start_year_bce)) + "%, 4px)";
    mini.appendChild(mb);
    li.appendChild(mini);
    ol.appendChild(li);
  });
  host.appendChild(ol);
  const foot = mk("p", "tn-foot", "每任之起止依据与出处，见");
  const fa = mk("a", null, "仓库之任期表");
  fa.href = TENURE_REPO_URL; fa.target = "_blank"; fa.rel = "noopener";
  foot.appendChild(fa);
  foot.appendChild(document.createTextNode("。"));
  host.appendChild(foot);
}

function renderHomeLede() {
  const t = (DATA.meta && DATA.meta.tables) || {};
  const yr = (DATA.meta && DATA.meta.year_range_bce) || {};
  const size = $("#home-lede-size");
  if (size) {
    /* 年代不入本句——头部时间双标（#site-frontier）已载其事，此处只答「有多大」之四数。 */
    size.textContent = "今收事件 " + t.events + " 条、人物 " + t.people + " 位、地望 " +
      t.places + " 处、引文 " + t.passages + " 条。";
  }
  const why = $("#home-lede-why");
  if (why) {
    why.textContent = "";
    why.appendChild(document.createTextNode(
      "每条皆注出处与可靠度，亲至与相关分判，后出叙事另层，无出处者不入库"));
    why.appendChild(document.createTextNode("。"));
  }
  /* 第四句「往哪走」——编年之径（r54-4 之 1，裁七十一取甲）。
   * ★ 二数俱跑时自数据取（chronCounts()，与编年页自述同一处），本函数内一个数字字面也没有。
   * ★ 其形是**一条真链**（<a href="#/chronicle">），不是按钮：读者可中键新开、可复制其址，
   *   且无 JS 时亦为可用之链——故不走 setHash 之按钮式（那是视图内之动作，此处是「入另一屏」）。
   * ★ 裁七十一之「丁之分工」：全库条数由导航钮承担（本轮未落，见交付文档之验收偏差上报），
   *   而「M 条只此一处可见」这句最要紧的话由本行承担——故本行二数俱带，不因丁之未落而减。 */
  const chron = $("#home-lede-chron");
  if (chron) {
    /* 二数之出处与主导航之数同为 chronCounts()（见 syncNavChronCount）——
     * 站上今有二处报「全库条数」（此句与导航钮），**其数只能有一个出处**。 */
    const c = chronCounts();
    chron.textContent = "";
    const a = document.createElement("a");
    a.className = "hl-chron";
    a.href = "#/chronicle";
    a.textContent = "编年 · 全库 " + c.total + " 条按年铺开，其中 " + c.orphan + " 条只此一处可见 →";
    chron.appendChild(a);
  }
}

/* ---------- 主导航「编年」钮之全库条数（r54-4b；裁七十一之丁，站长 2026-09-26 裁「丁可落」） ----------
 * 其所治者与引言第四句同一病之另一面：导航是读者第二眼唯一稳定之物，钮上只有「编年」二字时
 * 它是一个**标签**；带一个数它才成「有内容之门」（裁七十一语）。
 * ★ 数不写死：取 `chronCounts().total`——与引言第四句、编年页自述**同一出处**（今站上三处报此数）。
 * ★ 其落之代价实测为零（走查门 §七之四：nav 高／flex 行数／headerH／地图顶，落其数前后一字不变）；
 *   裁七十一之条件「375px 下导航栏不换行」之严读**不成立而与丁无关**（`.main-nav` 于 ≤680px
 *   早有 `flex-wrap: wrap`，落丁之前已 2 行），站长遂裁「丁可落」。其实录见 docs/delivery_vision_r54.md。
 * ★ 并补一条读屏之文：钮内只见「编年 265」，读屏读作「编年二百六十五」易含混，
 *   故以 `aria-label` 明其义为「编年 · 全库 N 条」。
 * ★ 本函数只在 boot() 内调一次：`render()` 于主导航只改 `aria-current`，不动其文，故不须每次重写。 */
function syncNavChronCount() {
  const span = $("#nav-chron-count");
  if (!span) return;
  const n = chronCounts().total;
  span.textContent = String(n);
  const btn = span.closest("button");
  if (btn) btn.setAttribute("aria-label", "编年 · 全库 " + n + " 条");
}

async function boot() {
  try { localStorage.removeItem("cq_play_speed"); } catch { /* r18 速度定稿：清理旧速度档记忆键 */ }
  const names = ["people", "events", "event_people", "places", "passages", "sources",
                 "background", "archaeology", "relations", "office_tenures", "verify_marks", "meta"];
  const results = await Promise.all(names.map(fetchJSON));
  names.forEach((n, i) => { DATA[n] = results[i]; });
  PEOPLE = byId(DATA.people);
  vsFillLedgerNotes(); // r60-B：账本覆盖之数跑时自数（须在 PEOPLE 赋值之后：补语核小传）
  PLACES = byId(DATA.places);
  SOURCES = byId(DATA.sources);
  EVENTS = byId(DATA.events);
  fillMapLegend();      // r61-V：地图图例「相关」「不在」二行之释语（取 PRESENCE_TIP）
  resolveProtoColors(); // 国色制：按人物所属国从 styles.css :root 读入国色（须在 PEOPLE 赋值之后）
  const mapResp = await fetch("assets/map/base_map.svg");
  baseMapText = await mapResp.text();

  document.querySelectorAll(".main-nav button").forEach(btn => {
    btn.addEventListener("click", () => {
      const v = btn.dataset.view;
      if (v === "relations") setHash(personCtx, "relations"); // 已选人→其 ego 图，未选人→全景
      else if (v === "chronicle") setHash(null, "chronicle");  // 编年是全局视图，不带人物语境
      else if (v === "library") setHash(null, "library", state.tab, state.q);
      else if (v === "about") setHash(null, "about");
      else setHash(null, "home");
    });
  });
  // 首页 地图/列表 模式切换：记忆走 hash（#/?home=list），不用 Web Storage
  $("#home-mode-toggle").addEventListener("click", () => {
    homeMode = homeMode === "list" ? "map" : "list";
    setHash(null, "home");
  });
  // 人物子导航：时间线 | 地图 | 关系 | ✕ 换人
  document.querySelectorAll("#person-nav button[data-pview]").forEach(btn => {
    btn.addEventListener("click", () => { if (personCtx) setHash(personCtx, btn.dataset.pview); });
  });
  $("#pn-exit").addEventListener("click", () => {
    personCtx = null; // 清人物语境，回选人页
    setHash(null, "home");
  });
  // 编年「清除筛选」：两组 chips 一并归零（筛选是内存浏览态，不入 hash——分享链接一律给全表）
  $("#chron-clear").addEventListener("click", () => {
    chronView.states.clear();
    chronView.cats.clear();
    renderChronicle();
  });
  document.querySelectorAll(".lib-tabs button").forEach(btn => {
    btn.addEventListener("click", () => setHash(null, "library", btn.dataset.tab, state.q));
  });
  $("#lib-search").addEventListener("input", (e) => {
    state.q = e.target.value;
    history.replaceState(null, "", buildHash(null, "library", state.tab, state.q));
    renderLibList();
  });
  $("#home-library-entry").addEventListener("click", () => setHash(null, "library", state.tab, state.q));
  // 全景入口：人数动态注入（R13 + 规模数字动态化）
  $("#home-relations-entry").textContent = "全景关系图谱 · " + DATA.meta.tables.people + " 人 →";
  $("#home-relations-entry").addEventListener("click", () => setHash(null, "relations")); // 该入口明确指向全景
  $("#home-about-entry").addEventListener("click", () => setHash(null, "about"));
  { // 晋中军将历任之入口（r60-A）：其数跑时自数，HTML 内不写数
    const te = $("#home-tenures-entry");
    if (te) {
      te.textContent = "晋之中军将 · 历任 " + (DATA.office_tenures || []).length + " 任 →";
      te.addEventListener("click", () => setHash(null, "tenures"));
    }
  }
  $("#home-guide-entry").addEventListener("click", () => { // 关于页「初识春秋」小节
    const go = () => { const s = $("#guide-start"); if (s) s.scrollIntoView({ block: "start" }); };
    if (state.view === "about") { go(); return; }
    window.addEventListener("hashchange", () => requestAnimationFrame(go), { once: true });
    setHash(null, "about");
  });
  $("#timeline-relations-entry").addEventListener("click", () => setHash(state.person, "relations"));
  // 关系图工具条
  $("#btn-rel-back").addEventListener("click", () => {
    if (relView.stack.length) {
      relView.center = relView.stack.pop();
      relView.mode = "ego";
      drawRel();
      relSyncHash();
    }
  });
  $("#btn-rel-mode").addEventListener("click", () => {
    if (relView.mode === "ego") relView.mode = "pano";
    else {
      if (!relView.center) {
        const m = PROTAGONISTS.find(mm => mm.id === state.person) ||
                  PROTAGONISTS.find(mm => PEOPLE[mm.id]);
        relView.center = m ? m.id : null;
      }
      relView.mode = relView.center ? "ego" : "pano";
    }
    drawRel();
    relSyncHash();
  });
  $("#rel-proto-only").addEventListener("change", (e) => {
    relView.protoOnly = e.target.checked;
    if (relView.mode === "pano") drawRel();
  });
  /* 「显示全部」：主角环 ⇄ 全库全环（r24a-2 裁定 ②b）。
   * 切换后焦点若已不在环上，drawPanoGraph 末尾的 nodes.has(focus) 判断会自动回落到无焦点态。 */
  $("#rel-show-all").addEventListener("change", (e) => {
    relView.showAll = e.target.checked;
    if (relView.mode === "pano") drawRel();
  });
  $("#btn-rel-zoom").addEventListener("click", openRelOverlay);
  $("#btn-overlay-close").addEventListener("click", closeOverlay);
  // 并观入口「＋ 添加对照人物」：单人地图与并观两视图各一份，开关式（r24a 裁定 1b）
  initComparePicker("#btn-compare", "#compare-pick");
  initComparePicker("#cmp-btn-compare", "#cmp-compare-pick");
  $("#home-compare-link").addEventListener("click", () => goCompare("P_WENJIANG", "P_QIXIANG"));
  $("#cmp-sheet-toggle").addEventListener("click", () => {
    const on = document.body.classList.toggle("cmp-sheet-open");
    $("#cmp-sheet-toggle").setAttribute("aria-expanded", String(on));
    $("#cmp-sheet-toggle").textContent = on ? "收起交会 ▼" : "交会一览 ▲";
  });
  // 抽屉：X / 点外区域 / 下滑手势 / ESC
  $("#drawer-close").addEventListener("click", closeDrawer);
  $("#drawer-backdrop").addEventListener("click", closeDrawer);
  window.addEventListener("resize", () => { if (drawer.open) drawerBackdropHole(); });   // 幕之孔随视窗重求（r62-U-丙 乙段续）
  const grip = $("#place-drawer");
  grip.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".drawer-content")) return; // 内容区滚动优先
    drawer.dragY = e.clientY;
  });
  grip.addEventListener("pointermove", (e) => {
    if (drawer.dragY == null) return;
    const dy = e.clientY - drawer.dragY;
    grip.style.transform = dy > 0 ? "translateY(" + dy + "px)" : "";
  });
  const endDrag = (e) => {
    if (drawer.dragY == null) return;
    const dy = e.clientY - drawer.dragY;
    drawer.dragY = null;
    grip.style.transform = "";
    if (dy > 60) closeDrawer();
  };
  grip.addEventListener("pointerup", endDrag);
  grip.addEventListener("pointercancel", endDrag);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (tour.active) { endTour(); return; }        // 引导优先：Esc 跳过
      if (supportDialog.isOpen()) supportDialog.close();
      else if (shareDialog.isOpen()) shareDialog.close();
      else if (drawer.open) closeDrawer();
      else if (mapState.overlay || relZoom.active || cmpZoom.active) closeOverlay();
      return;
    }
    // 引导蒙层焦点圈定：Tab 在 跳过/下一步 间循环（Enter 由聚焦按钮原生触发→下一步）
    if (tour.active && e.key === "Tab") {
      const f = [$("#tour-skip"), $("#tour-next")];
      const idx = f.indexOf(document.activeElement);
      e.preventDefault();
      const to = e.shiftKey ? (idx <= 0 ? f.length - 1 : idx - 1) : (idx >= f.length - 1 ? 0 : idx + 1);
      f[to].focus();
    }
  });
  // 首访引导：按钮 + 关于页重看入口 + 视口变化时重定位高亮孔
  $("#tour-next").addEventListener("click", tourNext);
  $("#tour-skip").addEventListener("click", endTour);
  $("#tour-replay").addEventListener("click", () => {
    try { localStorage.removeItem(TOUR_KEY); } catch { /* 隐私模式 */ }
    startTour();
  });
  /* 首页常驻之导览入口（r54-1 §二之 3）：有未走完之记则自该步接上，否则自首步起。 */
  $("#home-tour-entry").addEventListener("click", (e) => {
    const r = e.currentTarget.dataset.resume;
    startTour(r === "" ? 0 : Number(r));
  });
  window.addEventListener("resize", repositionTour);
  window.addEventListener("scroll", () => { hideCardPop(); repositionTour(); }, { passive: true });
  // 自管滚动复位：关掉浏览器自动 restoration（其异步补回旧位置正是「切视图不回顶」的 bug 源）
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  // popstate 先于 hashchange 派发：标记本次 render 为历史回溯，按 scrollMem 恢复
  window.addEventListener("popstate", () => { navByPop = true; });
  window.addEventListener("hashchange", render);

  initSearch();
  initShare();
  initSupport();

  const m = DATA.meta;
  $("#footer-stats").textContent =
    "数据 " + m.generated_at + " 生成 · 事件 " + m.tables.events + " · 人物 " + m.tables.people +
    " · 地点 " + m.tables.places + " · 摘录 " + m.tables.passages +
    " · 背景 " + m.tables.background + " · 考古 " + m.tables.archaeology +
    " · 年代 " + yearLabel(m.year_range_bce.min) + "—" + yearLabel(m.year_range_bce.max);
  // 头部时间双标·进度标（考订前沿）：取 year_range_bce.max 经 yearLabel() 格式化，HTML 内不写死。
  // 「春秋 · 前770—前476」为纪年时段定义（静态），此处只注入随数据推进的「已考订至前XXX」。
  $("#site-frontier").textContent = "已考订至" + yearLabel(m.year_range_bce.max);
  /* 页脚品牌语的人数：取「实际可进者」而非数据侧主角数，见 protoRoster() 注释。
   * 两侧一致时二者本就相等；不一致时本行只肯报小的那个，多的由 warn 报账。 */
  const roster = protoRoster();
  $("#brand-caption").textContent = "分享给同好——" + roster.enterable.length + " 条人物线，择一而入。";
  renderHomeLede();   // 首页引言（r54-1 §三）：数俱自 DATA.meta，故须在 DATA 就位之后
  syncNavChronCount();// 主导航「编年」钮之全库条数（r54-4b 之丁）：同须俟 DATA 就位
  syncTourEntry();    // 首页导览入口之文（r54-1 §二之 3）
  render();
  // 首访三步引导：仅一无所记者、且落在首页视图（深链入站者不打扰）。
  // ★ r54-1 §二之 1：自本轮起「走到第一步」即落记，故中途离去者下次不再被覆——
  //   其明路改由首页常驻之 #home-tour-entry 承担。
  if (!tourSeen() && state.view === "home") startTour();
}
// 浏览器内自启动；Node（无 document，供 tools/test_binguan_play.js 脱离浏览器驱动引擎）不自启
if (typeof document !== "undefined" && typeof document.querySelector === "function") {
  boot().catch(err => {
    $("#footer-stats").textContent = "加载失败：" + err.message + "（请经 http 访问并确认已运行 tools/csv_to_json.py）";
  });
}

/* 测试钩子（r17b）：仅 Node 下暴露引擎与映射，供 tools/test_binguan_play.js 用合成 Δt 驱动状态机、
 * 断言交会锚触发帧两标记确在交会地。不影响浏览器运行（浏览器无 module）。 */
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    loadData(d) { Object.assign(DATA, d); PEOPLE = byId(d.people); PLACES = byId(d.places);
      SOURCES = byId(d.sources); EVENTS = byId(d.events); },
    project, buildTraj, detectMeetings, cmpComputeModel, cmpBuildSyncs, cmpBuildWaypoints,
    cmpPositionAt, cmpClockYearAt, comparePlayCfg, playerFrame, playerStart, playerStop,
    cmp, player, PLACESref: () => PLACES,
  };
}
