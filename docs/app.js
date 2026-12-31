const $ = (id) => document.getElementById(id),
  esc = (v) =>
    String(v ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;"),
  icon = (n) => '<i data-lucide="' + n + '"></i>',
  paint = () => lucide.createIcons();
const labels = [
    "Tổng quan",
    "Quản lý hồ sơ",
    "Quy trình xử lý",
    "Lịch công việc",
    "Scan AI, OCR & PDF",
    "Báo cáo thống kê",
    "Tài khoản",
    "Hướng dẫn",
  ],
  icons = [
    "layout-dashboard",
    "folder-open",
    "workflow",
    "calendar-days",
    "scan-text",
    "chart-no-axes-combined",
    "settings",
    "circle-help",
  ];
const steps = [
    "Tiếp nhận",
    "Thẩm định",
    "Phê duyệt",
    "Cập nhật địa chính",
    "Trả kết quả",
  ],
  colors = ["#a31b28", "#ad6108", "#93462b", "#aa690e", "#07805c"],
  roles = [
    "Bộ phận một cửa",
    "Chuyên viên nghiệp vụ",
    "Người có thẩm quyền",
    "Bộ phận địa chính",
    "Bộ phận trả kết quả",
  ];
const checks = [
  [
    "Đối chiếu thành phần hồ sơ theo thủ tục",
    "Ghi nhận thông tin thửa đất và ngày hẹn",
  ],
  [
    "Kiểm tra thông tin địa chính và giấy tờ",
    "Ghi nhận kết quả xác minh và nghĩa vụ tài chính nếu có",
  ],
  [
    "Kiểm tra thẩm quyền và dự thảo kết quả",
    "Xác nhận đã có quyết định hoặc kết quả ký hợp lệ",
  ],
  [
    "Đối chiếu nội dung biến động",
    "Xác nhận việc cập nhật và lưu hồ sơ theo thủ tục",
  ],
  [
    "Đối chiếu người nhận và điều kiện trả kết quả",
    "Ghi nhận biên nhận bàn giao",
  ],
];
const types = [
  "Đăng ký biến động",
  "Cấp đổi Giấy chứng nhận",
  "Tách thửa đất",
  "Chuyển nhượng quyền sử dụng đất",
  "Đăng ký thế chấp",
  "Hợp thửa đất",
  "Cấp lại Giấy chứng nhận",
  "Đăng ký đất đai lần đầu",
  "Thủ tục khác",
];
const date = (d = 0) => {
    let t = new Date();
    t.setDate(t.getDate() + d);
    return new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Asia/Ho_Chi_Minh",
    }).format(t);
  },
  fmt = (d) => d.split("-").reverse().join("/"),
  today = date();
let state = {},
  rows = [],
  session = "",
  key0 = location.hash.slice(1),
  lastSeen = Date.now();
const roleNames = { lead: "Lãnh đạo", front: "Một cửa", expert: "Chuyên viên" };
const job = ["front", "expert", "lead", "expert", "front"];
const canWork = (r) =>
  !r.done && state.role === (r.wait ? "front" : job[r.step]);
const isLocal =
  location.hostname === "127.0.0.1" &&
  location.protocol === "http:" &&
  location.port === "5712";
let page = 0,
  filter = "",
  term = "",
  kind = "",
  offset = 0,
  day = "",
  timer;
const code = (r) =>
    "HS-" + r.created.slice(0, 4) + "-" + String(r.id).padStart(4, "0"),
  late = (r) => !r.done && r.due < date(),
  urgent = (r) => !r.done && r.due <= date(2),
  stage = (r) =>
    r.done ? "Hoàn thành" : r.wait ? "Chờ bổ sung" : steps[r.step];
const badge = (s, c) =>
    '<span class="pill dot" style="--c:' + c + '">' + s + "</span>",
  statusTag = (r) =>
    badge(stage(r), r.wait ? "#bc4c17" : r.done ? "#07805c" : colors[r.step]);
const btn = (s, fn, i = "", cls = "outline") =>
  '<button class="' +
  cls +
  '" onclick="' +
  fn +
  '">' +
  (i ? icon(i) : "") +
  s +
  "</button>";
const options = (list, v) =>
  list
    .map(
      (x) =>
        "<option " + (x === v ? "selected" : "") + ">" + esc(x) + "</option>",
    )
    .join("");
function menu(on) {
  document.body.classList.toggle("show", on);
}
function go(p, f = "") {
  menu(false);
  dlg.close();
  page = p;
  filter = p === 3 ? 5 : f;
  term = kind = day = "";
  offset = 0;
  render();
  scrollTo(0, 0);
}
function pop(title, html) {
  dlg.innerHTML =
    '<div class="head"><h2>' +
    title +
    '</h2><button aria-label="Đóng" onclick="dlg.close()">' +
    icon("x") +
    "</button></div>" +
    html;
  dlg.showModal();
  paint();
}
function notify(s) {
  toast.textContent = s;
  clearTimeout(timer);
  timer = setTimeout(() => (toast.textContent = ""), 3100);
}
const logo =
  '<svg viewBox="0 0 48 52" fill="none" stroke="#f5cc7c" stroke-linejoin="round"><path d="M3 24l13-6 15 6 13-6v24l-13 6-15-6-13 6zM16 18v24m15-18v24M4 34l12-6 15 6 13-6"/><path fill="#f5cc7c" d="M24 31C22 27 13 18 13 13a11 11 0 0 1 22 0q0 5-11 18Z"/><circle cx="24" cy="13" r="5" fill="#710e19"/></svg>';
function render() {
  window.disposeStudio?.();
  document.body.className = "";
  side.innerHTML =
    '<div class="brand">' +
    logo +
    "<div><small>VĂN PHÒNG</small>Đăng ký đất đai · 2.0</div></div>" +
    labels
      .map(
        (n, i) =>
          [
            "<label>KHÔNG GIAN LÀM VIỆC</label>",
            "",
            "",
            "",
            "<label>TIỆN ÍCH</label>",
            "",
            '<div class="spacer"></div>',
            "",
          ][i] + btn(n, "go(" + i + ")", icons[i], page === i ? "active" : ""),
      )
      .join("");
  bar.innerHTML =
    '<button class="mobile" aria-label="Mở trình đơn" onclick="menu(true)">' +
    icon("menu") +
    "</button>" +
    '<label class="search">' +
    icon("search") +
    '<input type="search" aria-label="Tìm hồ sơ" id="query" placeholder="Tìm mã hồ sơ, người nộp, số thửa..." value="' +
    esc(term) +
    '" oninput="search(this.value)"><kbd>/</kbd></label><button class="' +
    (rows.some(urgent) ? "bell" : "") +
    '" aria-label="Thông báo" onclick="alerts()">' +
    icon("bell") +
    '</button><button class="account" onclick="go(6)"><span class="avatar">' +
    esc(
      state.user
        .split(/ +/)
        .slice(-2)
        .map((x) => x[0])
        .join(""),
    ) +
    "</span><span>" +
    esc(state.user) +
    "<small>" +
    roleNames[state.role] +
    "</small></span>" +
    icon("chevron-down") +
    '</button><button aria-label="Đăng xuất" title="Đăng xuất" onclick="logout()">' +
    icon("log-out") +
    "</button>";
  $("main").innerHTML =
    '<div class="head"><h1>' +
    (page ? labels[page] : "Tổng quan công việc") +
    '</h1><div class="tools">' +
    (page < 2
      ? btn(fmt(date()), "go(3)", "calendar-days") +
        (state.role === "front"
          ? btn("Scan AI", "go(4)", "scan-line", "gold") + btn("Tiếp nhận hồ sơ", "edit()", "plus", "primary")
          : btn("Cập nhật", "refresh()", "refresh-cw", "primary"))
      : "") +
    "</div></div>" +
    [
      () => stats() + flow() + table(),
      table,
      processView,
      calendarView,
      () => '<div class="public localStudio" id="landStudio">' + pdfView() + "</div>",
      report,
      settings,
      help,
    ][page]() +
    "<footer><small>" +
    "SQLite · Máy cá nhân · " +
    (state.role === "expert" ? "Hồ sơ được giao" : "Toàn bộ hồ sơ") +
    "</small>" +
    btn("Làm mới", "refresh()", "refresh-cw", "link") +
    "</footer>";
  if (page === 4) mountStudio($("landStudio"));
  if ($("list")) draw();
  paint();
}
function alerts() {
  pop(
    "Thông báo hạn xử lý",
    '<div class="stack">' +
      ["Quá hạn", "Sắp đến hạn"]
        .map((s, i) =>
          btn(
            s +
              " · " +
              rows.filter(i ? (r) => urgent(r) && !late(r) : late).length +
              " hồ sơ",
            "go(1," + (i ? 8 : 7) + ")",
            "clock",
          ),
        )
        .join("") +
      "<small>Sắp đến hạn gồm hôm nay và hai ngày tiếp theo.</small></div>",
  );
}
function search(s) {
  if (page !== 1) {
    go(1);
    $("query").value = s;
    $("query")?.focus();
  }
  term = s;
  offset = 0;
  draw();
}
document.addEventListener("keydown", (e) => {
  if (
    e.key === "/" &&
    !dlg.open &&
    !["INPUT", "TEXTAREA"].includes(e.target.tagName)
  ) {
    e.preventDefault();
    $("query")?.focus();
  }
  if (e.key === "Escape") menu(false);
});
function stats() {
  return (
    '<div class="stats">' +
    ["Tổng hồ sơ", "Đang xử lý", "Đã hoàn thành", "Quá hạn"]
      .map((n, i) => {
        let c = ["#a31b28", "#c87a0a", "#069267", "#d9434b"][i],
          a = rows.filter([() => true, (r) => !r.done, (r) => r.done, late][i]),
          bins = Array.from(
            { length: 12 },
            (_, j) => a.filter((r) => r.created === date(j - 11)).length,
          ),
          pts = bins
            .map(
              (v, j) => j * 10 + "," + (36 - (31 * v) / Math.max(1, ...bins)),
            )
            .join(" ");
        return (
          '<button class="stat" onclick="go(1,' +
          ["''", 5, 6, 7][i] +
          ')" style="--c:' +
          c +
          '"><div><span class="ico">' +
          icon(["folder", "clock-3", "circle-check-big", "triangle-alert"][i]) +
          "</span>" +
          n +
          "</div><strong>" +
          a.length +
          '</strong><svg class="spark" viewBox="0 0 110 40" preserveAspectRatio="none"><title>Phân bố theo ngày tiếp nhận trong 12 ngày qua</title><defs><linearGradient id="g' +
          i +
          '" x2="0" y2="1"><stop stop-color="' +
          c +
          '" stop-opacity=".24"/><stop offset="1" stop-color="' +
          c +
          '" stop-opacity="0"/></linearGradient></defs><polygon points="0,40 ' +
          pts +
          ' 110,40" fill="url(#g' +
          i +
          ')"/><polyline points="' +
          pts +
          '" stroke="' +
          c +
          '" stroke-linejoin="round" fill="none" stroke-width="2.3"/></svg></button>'
        );
      })
      .join("") +
    "</div>"
  );
}
function art(i) {
  let sheet =
    '<path fill="white" d="M27 10h31l11 11v43H27Z"/><path d="M58 10v12h11M35 28h19M35 36h23M35 44h18M35 52h13"/>';
  return (
    '<svg class="art" viewBox="0 0 96 76" stroke="#771223" stroke-width="2.3" fill="none" stroke-linejoin="round" stroke-linecap="round"><ellipse cx="48" cy="41" rx="39" ry="32" fill="#fff1d6" stroke="none"/><path d="M11 65h74M8 33h6m-3-3v6M78 15h6m-3-3v6" stroke="#e3ad8a"/>' +
    [
      '<path fill="#be5547" d="M16 61V20h22l6 7h30v34Z"/>' +
        sheet +
        '<path fill="#f5cb76" d="M17 63l7-26h60l-8 26Z"/><path d="M39 46h19"/>',
      sheet +
        '<circle cx="60" cy="44" r="15" fill="#ffe7bb"/><path d="M52 42q2-7 9-7" stroke="white" stroke-width="3"/><path fill="#f5c268" d="M68 56l5-5 13 12-5 5Z"/>',
      sheet +
        '<path d="M37 54l4-12 26-28 9 8-27 28Z" fill="#f4c772"/><path d="M41 42l8 8m13-30 9 8M37 54l6-2"/><circle cx="68" cy="54" r="13" fill="#a82c29"/><path d="M62 54l4 4 8-9" stroke="white"/>',
      '<path d="M15 27l22-9 21 9 22-9v39l-22 9-21-9-22 9Z" fill="#fbdeb4"/><path d="M37 18v39m21-30v39M16 47l21-10 21 10 21-10M26 23v19m42 1v18"/><path fill="#ffcd72" d="M49 44Q34 27 34 20a15 15 0 0 1 30 0q0 7-15 24Z"/><circle cx="49" cy="20" r="6" fill="white"/>',
      '<path d="M18 33h60v30H18z" fill="#e49970"/>' +
        sheet +
        '<path d="M18 34l30 18 30-18v30H18Z" fill="#ffda90"/><path d="M18 64l23-16m37 16L55 48"/><circle cx="49" cy="28" r="12" fill="#b34334"/><path d="M43 28l4 4 8-9" stroke="white"/>',
    ][i] +
    "</svg>"
  );
}
function flow() {
  return (
    '<section class="panel"><div class="head"><h2>Quy trình xử lý hồ sơ</h2>' +
    (page ? "" : btn("Xem chi tiết", "go(2)", "workflow", "link")) +
    '</div><div class="flow">' +
    steps
      .map(
        (s, i) =>
          '<button class="step" onclick="go(1,' +
          i +
          ')">' +
          art(i) +
          s +
          '<span class="pill" style="--c:' +
          colors[i] +
          '">' +
          rows.filter((r) => !r.done && r.step === i).length +
          " hồ sơ</span></button>",
      )
      .join("") +
    "</div></section>"
  );
}
function processView() {
  return (
    flow() +
    '<section class="panel pad"><h2>Hướng dẫn theo bước</h2><p class="muted">Quy trình minh họa. Đối chiếu thủ tục và phân công tại đơn vị trước khi sử dụng.</p>' +
    steps
      .map(
        (s, i) =>
          "<details open><summary>" +
          s +
          " · " +
          esc(state.roles[i]) +
          "</summary><ol>" +
          state.checks[i].map((t) => "<li>" + esc(t) + "</li>").join("") +
          "</ol>" +
          btn("Xem hồ sơ", "go(1," + i + ")", "folder-open", "link") +
          "</details>",
      )
      .join("") +
    '<p class="note">Nếu thiếu giấy tờ, chọn Yêu cầu bổ sung trong hồ sơ. Khi nhận đủ, chọn Đã bổ sung để tiếp tục tại cùng bước. Hồ sơ cần xem xét lại có thể trả về bước trước.</p></section>'
  );
}
const filters = [
  ...steps,
  "Đang xử lý",
  "Đã hoàn thành",
  "Quá hạn",
  "Sắp đến hạn",
  "Chờ bổ sung",
];
const norm = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replaceAll("đ", "d");
function matches() {
  return rows.filter(
    (r) =>
      (!day || day === r.due) &&
      (!kind || kind === r.type) &&
      norm(
        [code(r), r.name, r.type, r.area, r.plot, r.owner].join(" "),
      ).includes(norm(term.trim())) &&
      (filter === "" ||
        [
          ...steps.map((_, i) => !r.done && r.step === i),
          !r.done,
          r.done,
          late(r),
          urgent(r) && !late(r),
          r.wait,
        ][filter]),
  );
}
function table() {
  return (
    '<section class="panel"><div class="head"><h2>' +
    (page === 3
      ? "Hồ sơ theo hạn xử lý"
      : page
        ? "Danh sách hồ sơ"
        : "Hồ sơ gần đây") +
    '</h2><div class="tools"><select aria-label="Trạng thái" onchange="filter=this.selectedIndex?this.selectedIndex-1:\'\';offset=0;draw()">' +
    options(["Tất cả trạng thái", ...filters], filters[filter]) +
    "</select>" +
    (page === 1
      ? btn("Bộ lọc", "moreFilters()", "list-filter") +
        btn("Xuất CSV", "csv()", "download")
      : page === 3
        ? ""
        : btn("Xem tất cả", "go(1,filter)", "", "link")) +
    '</div></div><div id="list"></div></section>'
  );
}
function moreFilters() {
  pop(
    "Bộ lọc hồ sơ",
    '<form onsubmit="event.preventDefault();kind=typeFilter.selectedIndex?typeFilter.value:\'\';day=dateFilter.value;offset=0;dlg.close();draw()"><label>Thủ tục<select id="typeFilter">' +
      options(["Tất cả thủ tục", ...types], kind) +
      '</select></label><label>Hạn xử lý<input type="date" id="dateFilter" value="' +
      day +
      '"></label><button class="primary">Áp dụng</button></form>',
  );
}
function draw() {
  let a = matches(),
    size = page ? 10 : 5;
  if (offset >= a.length) offset = 0;
  $("list").innerHTML =
    ((day || kind) && page === 1
      ? btn(
          esc([kind, fmt(day)].filter(Boolean).join(" · ")),
          "kind=day='';draw()",
          "x",
          "link",
        )
      : "") +
    "<table><thead><tr>" +
    ["Mã hồ sơ", "Người nộp", "Loại thủ tục", "Hạn xử lý", "Trạng thái", ""]
      .map((x) => "<th>" + x + "</th>")
      .join("") +
    "</tr></thead><tbody>" +
    a
      .slice(offset, offset + size)
      .map(
        (r) =>
          '<tr onclick="detail(' +
          r.id +
          ')"><td>' +
          code(r) +
          "</td><td>" +
          esc(r.name) +
          "</td><td>" +
          esc(r.type) +
          '</td><td class="' +
          (late(r) ? "red" : "") +
          '">' +
          fmt(r.due) +
          (late(r) ? " · Quá hạn" : "") +
          "</td><td>" +
          statusTag(r) +
          '</td><td><button aria-label="Mở ' +
          code(r) +
          '">' +
          icon("chevron-right") +
          "</button></td></tr>",
      )
      .join("") +
    "</tbody></table><footer>" +
    (a.length
      ? offset +
        1 +
        " – " +
        Math.min(offset + size, a.length) +
        " / " +
        a.length +
        " hồ sơ"
      : "Không có hồ sơ phù hợp") +
    '<div class="row"><button aria-label="Trước" ' +
    (!offset ? "disabled" : "") +
    ' onclick="offset-=' +
    size +
    ';draw()">' +
    icon("chevron-left") +
    '</button><button aria-label="Sau" ' +
    (offset + size >= a.length ? "disabled" : "") +
    ' onclick="offset+=' +
    size +
    ';draw()">' +
    icon("chevron-right") +
    "</button></div></footer>";
  paint();
}
const find = (id) => rows.find((r) => r.id === id);
const field = (title, k, v = "", type = "text") =>
  "<label>" +
  title +
  '<input required maxlength="100" pattern=".*\\S.*" name="' +
  k +
  '" type="' +
  type +
  '" value="' +
  esc(v) +
  '"></label>';
function edit(id) {
  let r = find(id) || { due: "" };
  if (!state.staff.length)
    return notify("Lãnh đạo cần tạo tài khoản chuyên viên trước.");
  pop(
    id ? "Chỉnh sửa " + code(r) : "Tiếp nhận hồ sơ",
    '<form id="entry"><p class="note">Nhập hạn xử lý theo phiếu hẹn. Đối chiếu dữ liệu OCR với bản gốc.</p>' +
      field("Họ tên người nộp", "name", r.name) +
      '<label>Loại thủ tục<select name="type">' +
      options(types, r.type) +
      '</select></label><div class="grid">' +
      field("Tờ bản đồ", "map", r.map) +
      field("Số thửa", "plot", r.plot) +
      field("Xã / Phường", "area", r.area) +
      '<label>Diện tích (m²)<input name="surface" maxlength="32" inputmode="decimal" pattern="[0-9]+([.,][0-9]+)*" value="' + esc(r.surface) + '"></label>' +
      field("Hạn xử lý", "due", r.due, "date") +
      "</div>" +
      staffSelect(r) +
      '<label>Ghi chú<textarea name="note" maxlength="2000">' +
      esc(r.note) +
      '</textarea></label><button class="primary">' +
      (id ? "Lưu thay đổi" : "Tạo hồ sơ") +
      "</button></form>",
  );
  $("entry").onsubmit = async (e) => {
    e.preventDefault();
    e.target.querySelector("button").disabled = true;
    let x = await write(id ? "edit" : "create", {
      id,
      version: r.version,
      ...Object.fromEntries(new FormData(e.target)),
    });
    if (x) {
      go(0);
      detail(x.id);
    } else e.target.querySelector("button").disabled = false;
  };
}
function staffSelect(r) {
  return (
    '<label>Chuyên viên phụ trách<select required name="ownerId" ' +
    (r.step > 0 ? "disabled" : "") +
    '><option value="">Chọn chuyên viên</option>' +
    state.staff
      .map(
        (p) =>
          '<option value="' +
          p.id +
          '" ' +
          (p.id === r.ownerId ? "selected" : "") +
          ">" +
          esc(p.name + " · " + p.login) +
          "</option>",
      )
      .join("") +
    "</select></label>"
  );
}
function detail(id) {
  let r = find(id);
  pop(
    code(r),
    '<div class="stack"><div class="head">' +
      statusTag(r) +
      '<span class="' +
      (late(r) ? "red" : "") +
      '">Hạn xử lý ' +
      fmt(r.due) +
      '</span></div><div class="note"><h3>' +
      esc(r.name) +
      "</h3>" +
      esc(r.type) +
      "<br>Thửa " +
      esc(r.plot) +
      " · Tờ " +
      esc(r.map) +
      " · " +
      esc(r.area) +
      (r.surface ? " · " + esc(r.surface) + " m²" : "") +
      "<br>Tiếp nhận " +
      fmt(r.created) +
      " · " +
      esc(r.owner) +
      "<br>" +
      esc(r.note) +
      "</div>" +
      (!canWork(r)
        ? r.done
          ? ""
          : '<p class="note">Đang chờ ' +
            roleNames[r.wait ? "front" : job[r.step]] +
            " xử lý. " +
            esc(r.wait) +
            "</p>"
        : "<h3>" +
          steps[r.step] +
          " · " +
          esc(state.roles[r.step]) +
          "</h3>" +
          (r.wait
            ? '<p class="red">' + esc(r.wait) + "</p>"
            : state.checks[r.step]
                .map(
                  (x) =>
                    '<label><input type="checkbox"> ' + esc(x) + "</label>",
                )
                .join("")) +
          '<textarea id="memo" placeholder="Ghi chú xử lý hoặc lý do yêu cầu bổ sung, trả lại"></textarea><div id="error" class="red"></div><div class="tools">' +
          btn(
            r.wait ? "Đã bổ sung" : r.step === 4 ? "Hoàn thành" : "Chuyển bước",
            "move(" + id + ",1)",
            "check",
            "primary",
          ) +
          (r.wait
            ? ""
            : btn("Yêu cầu bổ sung", "move(" + id + ",0)") +
              (r.step ? btn("Trả lại", "move(" + id + ",-1)") : "")) +
          "</div>") +
      '<div class="tools">' +
      (state.role === "lead" && !r.done
        ? btn("Phân công lại", "assign(" + id + ")", "users", "link")
        : "") +
      (r.done || state.role !== "front" || (r.step !== 0 && !r.wait)
        ? ""
        : btn("Sửa thông tin", "edit(" + id + ")", "pencil", "link")) +
      btn("In phiếu theo dõi", "window.print()", "printer", "link") +
      "</div><details open><summary>Lịch sử xử lý</summary>" +
      r.log.map((x) => "<p>" + esc(x) + "</p>").join("") +
      (r.sample ? "<p>Hồ sơ minh họa</p>" : "") +
      "</details></div>",
  );
}
async function move(id, d) {
  let r = find(id),
    memo = $("memo").value.trim(),
    checked = !dlg.querySelector("input:not(:checked)");
  if (d <= 0 && !memo) return ($("error").textContent = "Vui lòng ghi lý do.");
  if (d === 1 && !checked)
    return ($("error").textContent = "Cần xác nhận đầy đủ danh mục kiểm tra.");
  if (await write("move", { id, version: r.version, d, memo, checked }))
    detail(id);
}
function assign(id) {
  const r = find(id);
  pop(
    "Phân công " + code(r),
    '<form id="change">' +
      staffSelect(r) +
      '<button class="primary">Lưu phân công</button></form>',
  );
  $("change").onsubmit = async (e) => {
    e.preventDefault();
    if (
      await write("assign", {
        id,
        version: r.version,
        ownerId: e.target.ownerId.value,
      })
    )
      detail(id);
  };
}
function calendarView() {
  return (
    '<section class="panel pad"><h2>Lịch hẹn trả kết quả</h2><div class="tools" style="margin-top:14px">' +
    Array.from({ length: 7 }, (_, i) =>
      btn(
        (i ? fmt(date(i)).slice(0, 5) : "Hôm nay") +
          " · " +
          rows.filter((r) => !r.done && r.due === date(i)).length,
        "pick(" + i + ")",
      ),
    ).join("") +
    '<input id="dueDay" type="date" aria-label="Ngày hẹn" value="' +
    day +
    '" onchange="day=this.value;offset=0;draw()"></div></section>' +
    table()
  );
}
function pick(i) {
  day = date(i);
  $("dueDay").value = day;
  offset = 0;
  draw();
}
function report() {
  return (
    stats() +
    '<section class="panel pad"><div class="head"><h2>Thống kê theo thủ tục</h2>' +
    btn("Xuất CSV", "csv()", "download") +
    "</div>" +
    types
      .map((t) => {
        let a = rows.filter((r) => r.type === t);
        return (
          "<details><summary>" +
          t +
          " · " +
          a.length +
          "</summary><p>Hoàn thành " +
          a.filter((r) => r.done).length +
          " · Đang xử lý " +
          a.filter((r) => !r.done).length +
          " · Quá hạn " +
          a.filter(late).length +
          "</p></details>"
        );
      })
      .join("") +
    "</section>"
  );
}
function download(data, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function csv() {
  download(
    "\ufeff" +
      [
        [
          "Mã",
          "Người nộp",
          "Thủ tục",
          "Thửa",
          "Tờ",
          "Địa bàn",
          "Diện tích (m²)",
          "Phụ trách",
          "Tiếp nhận",
          "Hạn",
          "Trạng thái",
          "Quá hạn",
        ],
        ...matches().map((r) => [
          code(r),
          r.name,
          r.type,
          r.plot,
          r.map,
          r.area,
          r.surface || "",
          r.owner,
          fmt(r.created),
          fmt(r.due),
          stage(r),
          late(r) ? "Có" : "Không",
        ]),
      ]
        .map((a) =>
          a
            .map(
              (v) =>
                '"' +
                String(v)
                  .replace(/^([\s=+@-])/, "'$1")
                  .replaceAll('"', '""') +
                '"',
            )
            .join(","),
        )
        .join("\r\n"),
    "HoSo.csv",
  );
}
function pdfView() {
  return (
    scanPanel() +
    ('<section class="panel pad stack"><h2>Ghép, trích trang và xoay PDF</h2><p>Tệp được xử lý ngay trên thiết bị. Chỉ dùng bản sao chưa ký số vì thao tác sẽ tạo tài liệu mới.</p><input type="file" id="files" accept=".pdf" multiple onchange="addFiles()"><div id="queue" class="stack"></div><div id="message" role="status"></div>' +
      btn("Tạo và tải PDF", "makePDF()", "download", "primary") +
      "</section>")
  );
}

function addFiles() {
  for (let f of $("files").files) {
    let d = document.createElement("div");
    d.className = "note stack";
    d.file = f;
    d.innerHTML =
      "<b>" +
      esc(f.name) +
      '</b><div class="tools"><input aria-label="Trang" placeholder="Tất cả hoặc 1-3,5"><select aria-label="Xoay">' +
      options(["0°", "90°", "180°", "270°"]) +
      "</select>" +
      btn(
        "Lên",
        "let p=this.closest(&quot;.note&quot;);if(p.previousElementSibling)queue.insertBefore(p,p.previousElementSibling)",
      ) +
      btn("Xóa", "this.closest(&quot;.note&quot;).remove()") +
      "</div>";
    $("queue").append(d);
  }
  $("files").value = "";
}
async function makePDF() {
  const msg = $("message");
  msg.textContent = "Đang xử lý…";
  try {
    let out = await PDFLib.PDFDocument.create();
    for (let d of $("queue").children) {
      let doc = await PDFLib.PDFDocument.load(await d.file.arrayBuffer()),
        n = doc.getPageCount(),
        sel = d.querySelector("input").value.trim() || "1-" + n,
        ids = [];
      for (let s of sel.split(",")) {
        let m = s.trim().match(/^(\d+)(?:-(\d+))?$/),
          a = +m?.[1],
          b = +(m?.[2] ?? a);
        if (!(a >= 1 && a <= b && b <= n)) throw Error();
        for (let i = a; i <= b; i++) ids.push(i - 1);
      }
      for (let p of await out.copyPages(doc, ids)) {
        p.setRotation(
          PDFLib.degrees(
            (p.getRotation().angle +
              parseInt(d.querySelector("select").value)) %
              360,
          ),
        );
        out.addPage(p);
      }
    }
    if (!out.getPageCount()) return (msg.textContent = "Hãy chọn tệp PDF.");
    download(await out.save(), "TaiLieu.pdf");
    msg.textContent = "Đã tạo PDF gồm " + out.getPageCount() + " trang.";
  } catch {
    msg.textContent =
      "Kiểm tra phạm vi trang và bảo đảm tệp PDF hợp lệ, không có mật khẩu.";
  }
}
async function api(action, data = {}) {
  const response = await fetch("/" + action, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + session,
    },
    body: JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) {
    if (response.status === 401 && session) lock();
    throw Error(result.error);
  }
  return result;
}
function showError(e) {
  const target = dlg.open ? dlg : $("main");
  let msg = target.querySelector("[role=alert]");
  if (!msg) {
    msg = document.createElement("p");
    msg.setAttribute("role", "alert");
    msg.className = "red note";
    target.prepend(msg);
  }
  msg.textContent = e.message;
  msg.scrollIntoView({ block: "nearest" });
}
async function refresh() {
  try {
    const t = session,
      result = await api("list");
    if (!t || session !== t) return;
    state = { roles, checks, ...result, ...result.config };
    rows = state.records;
    render();
    return true;
  } catch (e) {
    showError(e);
  }
}
async function write(a, b) {
  try {
    let x = await api(a, b);
    if (await refresh()) return x;
  } catch (e) {
    showError(e);
  }
}
function lock() {
  window.disposeStudio?.();
  session = "";
  state = {};
  rows = [];
  dlg.close();
  dlg.innerHTML = side.innerHTML = bar.innerHTML = "";
  page = offset = 0;
  filter = term = kind = day = "";
  loginPage(false);
}
function logout() {
  api("logout").catch(() => {});
  lock();
}
for (const event of ["keydown", "pointerdown", "wheel"])
  document.addEventListener(event, () => {
    lastSeen = Date.now();
  });
setInterval(() => {
  if (session && Date.now() - lastSeen > 1800000) logout();
}, 10000);
const brand =
  '<div class="brand">' +
  logo +
  "<div><small>VĂN PHÒNG</small>Đăng ký đất đai</div></div>";
const password =
  '<label>Mật khẩu<input type="password" name="pass" minlength="12" maxlength="128" autocomplete="new-password" placeholder="Tối thiểu 12 ký tự" required></label>';
const loginField =
  '<label>Tên đăng nhập<input name="login" autocomplete="username" pattern="[A-Za-z0-9._\\-]{3,40}" placeholder="Ví dụ vanthu01" required></label>';
function loginPage(first) {
  document.body.className = "gate";
  $("main").innerHTML =
    '<section class="welcome"><div class="cover">' +
    brand +
    '<h1>Quản lý hồ sơ đất đai</h1><p>Theo dõi từng bước từ tiếp nhận hồ sơ đến bàn giao kết quả.</p><img src="office.svg" alt=""></div><div class="auth"><strong>PHIÊN BẢN 2.0</strong><h2>' +
    (first ? "Khởi tạo tài khoản" : "Đăng nhập") +
    "</h2><p>" +
    (first
      ? "Tạo tài khoản lãnh đạo đầu tiên để quản lý nhân sự và phân công hồ sơ."
      : "Sử dụng tài khoản được cấp trên máy này.") +
    '</p><form id="authForm">' +
    (first ? field("Họ và tên", "name") : "") +
    loginField +
    (first
      ? password
      : '<label>Mật khẩu<input name="pass" type="password" required autocomplete="current-password"></label>') +
    '<p role="alert" class="red" hidden></p><button class="primary">' +
    (first ? "Tạo tài khoản lãnh đạo" : "Đăng nhập") +
    '</button><div class="row muted">' +
    icon("hard-drive") +
    " Dữ liệu lưu trên máy cá nhân</div></form></div></section>";
  paint();
  $("authForm").onsubmit = async (e) => {
    e.preventDefault();
    let form = e.target,
      b = Object.fromEntries(new FormData(form)),
      button = form.querySelector("button");
    button.disabled = true;
    try {
      if (first) {
        await api("setup", { ...b, key: key0 });
        key0 = "";
        history.replaceState(null, "", location.pathname);
      }
      session = (await api("login", b)).token;
      lastSeen = Date.now();
      await refresh();
    } catch (err) {
      let p = form.querySelector("p");
      p.hidden = false;
      p.textContent = err.message;
      button.disabled = false;
    }
  };
}
function settings() {
  let admin = state.role === "lead";
  return (
    '<section class="panel pad"><div class="head"><h2>' +
    esc(state.user) +
    "</h2>" +
    badge(roleNames[state.role], "#941728") +
    '</div><div class="tools">' +
    btn("Đổi mật khẩu", "changePass()", "key-round") +
    btn("Đăng xuất", "logout()", "log-out") +
    (admin
      ? btn("Danh mục kiểm tra", "configure()", "list-checks") +
        btn("Sao lưu SQLite", "backup()", "database-backup")
      : "") +
    '</div><p id="backupMsg"></p></section>' +
    (admin
      ? '<section class="panel pad stack"><div class="head"><h2>Quản lý tài khoản</h2>' +
        btn("Thêm tài khoản", "addAccount()", "user-plus", "primary") +
        '</div><p class="muted">Tạo ít nhất một chuyên viên và một tài khoản Một cửa trước khi tiếp nhận hồ sơ.</p>' +
        state.users
          .map(
            (u) =>
              '<div class="profile"><b>' +
              esc(u.name) +
              "<small>" +
              esc(u.login) +
              "</small></b>" +
              badge(roleNames[u.role], u.active ? "#176b53" : "#a23a26") +
              (u.id === state.uid
                ? "Bạn"
                : btn(u.active ? "Khóa" : "Mở khóa", "toggle(" + u.id + ")")) +
              "</div>",
          )
          .join("") +
        "</section>"
      : "")
  );
}
function configure() {
  pop(
    "Nội dung kiểm tra từng bước",
    '<form id="cfg"><p class="note">Thay đổi áp dụng cho toàn bộ hồ sơ. Quyền chuyển bước vẫn theo vai trò cố định.</p>' +
      steps
        .map(
          (name, i) =>
            "<details open><summary>" +
            name +
            '</summary><div class="stack">' +
            field("Bộ phận", "r" + i, state.roles[i]) +
            state.checks[i]
              .map((v, j) =>
                field("Kiểm tra " + (j + 1), "c" + i + j, v).replace(
                  'maxlength="100"',
                  'maxlength="180"',
                ),
              )
              .join("") +
            "</div></details>",
        )
        .join("") +
      '<button class="primary">Lưu danh mục</button></form>',
  );
  $("cfg").onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    if (
      await write("config", {
        roles: steps.map((_, i) => f.get("r" + i)),
        checks: steps.map((_, i) => [0, 1].map((j) => f.get("c" + i + j))),
      })
    )
      dlg.close();
  };
}
function addAccount() {
  pop(
    "Thêm tài khoản",
    '<form id="person">' +
      field("Họ tên", "name") +
      loginField +
      '<label>Vai trò<select name="role"><option value="front">Một cửa</option><option value="expert">Chuyên viên</option><option value="lead">Lãnh đạo</option></select></label>' +
      password +
      '<button class="primary">Tạo tài khoản</button></form>',
  );
  $("person").onsubmit = async (e) => {
    e.preventDefault();
    if (await write("add", Object.fromEntries(new FormData(e.target))))
      dlg.close();
  };
}
function changePass() {
  pop(
    "Đổi mật khẩu",
    '<form id="change"><label>Mật khẩu hiện tại<input name="old" type="password" required autocomplete="current-password"></label>' +
      password.replace("Mật khẩu", "Mật khẩu mới") +
      '<button class="primary">Lưu mật khẩu</button></form>',
  );
  $("change").onsubmit = async (e) => {
    e.preventDefault();
    if (await write("password", Object.fromEntries(new FormData(e.target)))) {
      dlg.close();
      notify("Đã đổi mật khẩu");
    }
  };
}
async function toggle(id) {
  if (confirm("Thay đổi trạng thái truy cập của tài khoản này?"))
    await write("toggle", { id });
}
async function backup() {
  try {
    let x = await api("backup");
    $("backupMsg").textContent = "Đã lưu trong thư mục data/" + x.filename;
  } catch (e) {
    showError(e);
  }
}
function help() {
  return '<section class="panel pad stack"><h2>Phối hợp xử lý hồ sơ</h2><p><b>Lãnh đạo</b> tạo tài khoản trong mục Tài khoản, phân công lại hồ sơ, ghi nhận phê duyệt và sao lưu.</p><p><b>Một cửa</b> nhập thông tin, chọn chuyên viên, ghi ngày theo phiếu hẹn, tiếp nhận bổ sung và trả kết quả.</p><p><b>Chuyên viên</b> chỉ thấy hồ sơ được phân công, thực hiện thẩm định và xác nhận cập nhật địa chính.</p><p>Chọn từng bước để lọc hồ sơ. Yêu cầu bổ sung chuyển việc cho Một cửa rồi quay về bước đang xử lý. Trả lại chuyển về bước liền trước. Ghi lý do trong ô ghi chú.</p><p>Nhấn Làm mới để xem thay đổi từ tài khoản khác. Phiên tự khóa sau 30 phút không hoạt động hoặc khi tải lại trang.</p><p>OCR đọc ảnh hoặc từng trang PDF. Kiểm tra dấu tiếng Việt, họ tên, số tờ, số thửa và diện tích trên bản gốc trước khi lưu.</p><p class="note">Quy trình minh họa. Hệ thống ghi nhận công việc nội bộ, chưa ký số hoặc ghi vào cơ sở dữ liệu địa chính chính thức. Tệp SQLite và bản sao lưu chưa được mã hóa ở cấp ứng dụng.</p></section>';
}
function scanPanel() {
  return (
    '<section class="panel pad stack"><div class="head"><h2>Nhận dạng văn bản tiếng Việt</h2>' +
    badge("OCR tại thiết bị", "#08745b") +
    '</div><p>Chọn ảnh rõ nét hoặc tài liệu PDF. Với PDF, nhập số trang cần đọc.</p><div class="tools"><input id="scanFile" aria-label="Tài liệu OCR" type="file" accept=".jpg,.jpeg,.png,.webp,.pdf"><label>Trang <input type="number" id="pageNo" min="1" value="1" style="width:84px"></label>' +
    btn("Nhận dạng", "scan()", "scan-text", "primary") +
    '</div><div role="status" id="progress" class="muted"></div><div class="scanGrid"><canvas id="scanPreview" hidden></canvas><label>Văn bản có thể hiệu chỉnh<textarea id="scanText" placeholder="Kết quả nhận dạng"></textarea></label></div><p class="muted">Đối chiếu với tài liệu gốc trước khi sử dụng. Kết quả sẽ mất khi chuyển màn hình.</p><div class="tools">' +
    btn("Tải TXT", "exportText()", "download") +
    btn("Chuẩn hóa nhãn", "cleanLabels()", "spell-check") +
    btn("Xem bản OCR gốc", "rawText()", "file-text") +
    (state.role === "front"
      ? btn("Điền vào hồ sơ mới", "fromScan()", "file-plus")
      : "") +
    "</div></section>"
  );
}
function rawText() {
  const txt = $("scanText").original;
  if (!txt) return notify("Chưa có bản OCR gốc");
  pop(
    "Văn bản nhận dạng ban đầu",
    '<textarea rows="14" readonly>' + esc(txt) + "</textarea>",
  );
}
function cleanLabels() {
  const txt = $("scanText");
  txt.value = txt.value
    .replace(/thửa đ[ấốâaơ]t số/gi, "Thửa đất số")
    .replace(/tờ b[ảỏa]n đồ số/gi, "Tờ bản đồ số")
    .replace(/họ v[àòờa] tên/gi, "Họ và tên")
    .replace(
      /văn phòng đ[ăốỡ]ng ký đ[ấố]t đ[ơa]i/gi,
      "Văn phòng Đăng ký đất đai",
    );
}
function exportText() {
  if (!$("scanText").value.trim()) return notify("Chưa có văn bản");
  download("\ufeff" + $("scanText").value, "VanBan-OCR.txt");
}
function fromScan() {
  if (state.role !== "front" || !$("scanText")) return;
  const text = $("scanText").value;
  if (!text.trim()) return notify("Chưa có văn bản");
  const { fields, conflicts } = extractLandFields(text, types);
  edit();
  const form = $("entry");
  if (!dlg.open || !form) return;
  const f = form.elements;
  f.type.add(new Option("Chọn thủ tục", ""), 0);
  f.type.required = true;
  f.type.value = "";
  for (const [key, value] of Object.entries(fields)) {
    f.namedItem(key).value = value;
    f.namedItem(key).classList.add("suggested");
  }
  const note = form.querySelector("p");
  note.textContent = "OCR gợi ý " + Object.keys(fields).length +
    " trường màu vàng. Đối chiếu bản gốc trước khi lưu vào máy." +
    (conflicts.length ? " Có nhiều giá trị khác nhau. Hãy nhập thủ công các trường còn trống." : "");
  const review = document.createElement("details");
  review.innerHTML = "<summary>Xem nội dung OCR để đối chiếu</summary><pre></pre>";
  review.querySelector("pre").textContent = text;
  note.after(review);
  form.querySelector("button").textContent = "Lưu hồ sơ vào máy";
}
async function scan(prepared = false) {
  const file = $("scanFile").files[0],
    canvas = $("scanPreview"),
    msg = $("progress"),
    txt = $("scanText"),
    button = msg.previousElementSibling.querySelector("button");
  if (!prepared && (!file || file.size > 40 * 1024 * 1024))
    return (msg.textContent = "Chọn tệp không quá 40 MB.");
  if (txt.value && !confirm("Thay thế nội dung OCR hiện có?")) return;
  let worker, doc, img;
  button.disabled = true;
  msg.textContent = "Đang chuẩn bị tài liệu…";
  txt.value = txt.original = "";
  canvas.hidden = true;
  try {
    const ctx = canvas.getContext("2d"),
      url = new URL("vendor/", location.href).href;
    if (prepared) {
      canvas.width = prepared.width;
      canvas.height = prepared.height;
      ctx.drawImage(prepared, 0, 0);
    } else if (/\.pdf$/i.test(file.name)) {
      const pdf = await import("./vendor/pdf.min.mjs");
      pdf.GlobalWorkerOptions.workerSrc = url + "pdf.worker.min.mjs";
      doc = await pdf.getDocument({
        data: await file.arrayBuffer(),
        isEvalSupported: false,
      }).promise;
      let n = Number($("pageNo").value);
      if (!Number.isInteger(n) || n < 1 || n > doc.numPages)
        throw Error(
          "Tài liệu có " + doc.numPages + " trang. Hãy chọn lại trang.",
        );
      let page = await doc.getPage(n),
        v = page.getViewport({ scale: 1 }),
        viewport = page.getViewport({
          scale: Math.min(2.5, 2900 / Math.max(v.width, v.height)),
        });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvasContext: ctx, viewport }).promise;
    } else {
      img = await createImageBitmap(file);
      let factor = Math.min(1.5, 2500 / Math.max(img.width, img.height));
      canvas.width = img.width * factor;
      canvas.height = img.height * factor;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    }
    canvas.hidden = false;
    msg.textContent = "Đang nạp bộ nhận dạng tiếng Việt…";
    worker = await Tesseract.createWorker("vie", 1, {
      workerPath: url + "worker.min.js",
      workerBlobURL: false,
      corePath: url + "tesseract-core-lstm.wasm.js",
      langPath: url.slice(0, -1),
      gzip: false,
      cacheMethod: "none",
      logger: (x) => {
        if (x.status === "recognizing text")
          msg.textContent = "Đang đọc " + Math.round(x.progress * 100) + "%";
      },
    });
    let { data } = await worker.recognize(canvas);
    if (!txt.isConnected) return;
    txt.value = txt.original = data.text.trim();
    msg.textContent = txt.value
      ? "Đã nhận dạng " +
        txt.value.length +
        " ký tự · Độ tin cậy ước tính " +
        data.confidence +
        "%"
      : "Chưa nhận dạng được chữ. Thử ảnh khác rõ hơn.";
    if (txt.value && state.role === "front" && !dlg.open && !$("recognition")?.hidden)
      fromScan();
  } catch (e) {
    msg.textContent = e.message.startsWith("Tài liệu có")
      ? e.message
      : "Không đọc được tài liệu. Kiểm tra định dạng, mật khẩu PDF và các tệp trong thư mục vendor.";
  } finally {
    button.disabled = false;
    await worker?.terminate();
    await doc?.destroy();
    img?.close();
  }
}
if (isLocal)
  api("status")
    .then((x) => loginPage(x.setup))
    .catch(() => {
      $("main").textContent =
        "Hãy chạy KHOI-DONG.cmd trong thư mục đã giải nén.";
    });
else {
  document.body.className = "public";
  $("main").innerHTML =
    brand +
    '<section class="panel pad stack"><h1>Tiện ích văn phòng 2.0</h1><p>Chế độ trang tĩnh chỉ cung cấp OCR và xử lý PDF. Để đăng nhập và quản lý hồ sơ, chạy KHOI-DONG.cmd trong bộ cài trên máy cá nhân.</p>' +
    (location.protocol === "file:"
      ? "<b>OCR cần khởi chạy qua máy chủ cục bộ hoặc GitHub Pages.</b>"
      : "") +
    "</section>" +
    pdfView();
  paint();
}
