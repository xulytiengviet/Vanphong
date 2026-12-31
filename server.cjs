// Máy chủ cá nhân, không mở cổng ra mạng LAN.
const http = require("node:http"),
  fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto"),
  { DatabaseSync } = require("node:sqlite");
const dir = path.join(__dirname, "data"),
  port = process.env.VP_TEST ? Number(process.env.VP_PORT || 5712) : 5712,
  host = "127.0.0.1:" + port,
  base = "http://" + host;
fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
const db = new DatabaseSync(path.join(dir, "vanphong.sqlite"));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS config(id INTEGER PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,login TEXT UNIQUE, name TEXT,role TEXT,salt TEXT,hash BLOB,active INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS cases(id INTEGER PRIMARY KEY AUTOINCREMENT, owner INTEGER REFERENCES users, version INTEGER DEFAULT 1, body TEXT);
CREATE TABLE IF NOT EXISTS history(id INTEGER PRIMARY KEY,case_id INTEGER REFERENCES cases, actor INTEGER REFERENCES users, event TEXT,stamp TEXT);`);
const q = (s) => db.prepare(s),
  accounts = () =>
    q("SELECT id,login,name,role,active FROM users ORDER BY id").all(),
  empty = () => !q("SELECT id FROM users LIMIT 1").get();
const sessions = new Map(),
  attempts = new Map(),
  token = () => crypto.randomBytes(32).toString("hex"),
  setup = token(),
  names = [
    "Tiếp nhận",
    "Thẩm định",
    "Phê duyệt",
    "Cập nhật địa chính",
    "Trả kết quả",
  ],
  duty = ["front", "expert", "lead", "expert", "front"];
const date = () =>
  new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const guard = (
  ok,
  msg = "Tài khoản không có quyền thực hiện thao tác này.",
  status = 403,
) => {
  if (!ok) throw Object.assign(new Error(msg), { status });
};
function str(v, max = 100, optional = false) {
  guard(
    typeof v === "string" && v.length <= max && (optional || v.trim()),
    "Kiểm tra các trường bắt buộc và độ dài thông tin.",
    400,
  );
  return v.trim();
}
function hash(pass, salt) {
  return crypto.scryptSync(pass, salt, 64, {
    N: 32768,
    r: 8,
    p: 3,
    maxmem: 64 * 1024 * 1024,
  });
}
function newPass(pass) {
  guard(
    typeof pass === "string" && pass.length >= 12 && pass.length <= 128,
    "Mật khẩu cần từ 12 đến 128 ký tự.",
    400,
  );
  let salt = token();
  return [salt, hash(pass, salt)];
}
function add(b, role) {
  let login = str(b.login, 40).toLowerCase();
  guard(
    /^[a-z0-9._-]{3,40}$/.test(login) &&
      ["front", "expert", "lead"].includes(role),
    "Tên đăng nhập hoặc vai trò không hợp lệ.",
    400,
  );
  guard(
    !q("SELECT id FROM users WHERE login=?").get(login),
    "Tên đăng nhập đã tồn tại.",
    409,
  );
  q("INSERT INTO users(login,name,role,salt,hash) VALUES(?,?,?,?,?)").run(
    login,
    str(b.name),
    role,
    ...newPass(b.pass),
  );
}
function journal(id, u, event) {
  q("INSERT INTO history(case_id,actor,event,stamp) VALUES(?,?,?,?)").run(
    id,
    u.id,
    event,
    new Date().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }),
  );
}
function list(u) {
  const people = accounts(),
    staff = people
      .filter((x) => x.role === "expert" && x.active)
      .map(({ id, name, login }) => ({ id, name, login }));
  const rs = q("SELECT * FROM cases WHERE ? OR owner=? ORDER BY id DESC").all(
    +(u.role !== "expert"),
    u.id,
  );
  const logs = q(
    "SELECT h.event,h.stamp,u.name,u.login FROM history h JOIN users u ON h.actor=u.id WHERE case_id=? ORDER BY h.id DESC",
  );
  return {
    config: JSON.parse(
      q("SELECT value FROM config WHERE id=1").get()?.value || "null",
    ),
    user: u.name,
    role: u.role,
    login: u.login,
    uid: u.id,
    staff,
    users: u.role === "lead" ? people : [],
    records: rs.map((x) => ({
      ...JSON.parse(x.body),
      id: x.id,
      ownerId: x.owner,
      owner: people.find((p) => p.id === x.owner).name,
      version: x.version,
      log: logs
        .all(x.id)
        .map(
          (l) => l.stamp + " · " + l.name + " (" + l.login + ") · " + l.event,
        ),
    })),
  };
}
function fields(b) {
  let f = {};
  for (let k of ["name", "type", "map", "plot", "area", "due"])
    f[k] = str(b[k]);
  guard(
    /^\d{4}-\d\d-\d\d$/.test(f.due) &&
      Number.isFinite(Date.parse(f.due)) &&
      new Date(f.due).toISOString().startsWith(f.due),
    "Ngày hẹn không hợp lệ.",
    400,
  );
  f.surface = str(b.surface || "", 32, true);
  guard(!f.surface || /^\d+(?:[.,]\d+)*$/.test(f.surface), "Diện tích không hợp lệ.", 400);
  f.note = str(b.note || "", 2000, true);
  return f;
}
function owner(b) {
  let x = q(
    "SELECT id FROM users WHERE id=? AND role='expert' AND active=1",
  ).get(Number(b.ownerId));
  guard(x, "Hãy chọn chuyên viên đang hoạt động.", 400);
  return x.id;
}
function update(a, b, u) {
  let id = Number(b.id),
    lead = u.role === "lead",
    front = u.role === "front";
  if (a === "create") {
    guard(front);
    id = Number(
      q("INSERT INTO cases(owner,body) VALUES(?,?)").run(
        owner(b),
        JSON.stringify({
          ...fields(b),
          created: date(),
          step: 0,
          done: false,
          wait: "",
        }),
      ).lastInsertRowid,
    );
    journal(id, u, "Tiếp nhận hồ sơ");
    return { id };
  }
  let x = q("SELECT * FROM cases WHERE id=?").get(id);
  guard(x && (lead || front || x.owner === u.id));
  guard(
    x.version === b.version,
    "Hồ sơ đã thay đổi. Tải lại dữ liệu trước khi tiếp tục.",
    409,
  );
  let r = JSON.parse(x.body),
    msg = "",
    staff = x.owner;
  guard(!r.done);
  if (a === "edit") {
    guard(front && (r.step === 0 || r.wait));
    Object.assign(r, fields(b));
    if (r.step === 0) staff = owner(b);
    msg = "Cập nhật thông tin tiếp nhận · Hẹn " + r.due;
  } else if (a === "assign") {
    guard(lead);
    staff = owner(b);
    msg =
      "Phân công lại cho " +
      q("SELECT name FROM users WHERE id=?").get(staff).name;
  } else {
    guard(a === "move" && u.role === (r.wait ? "front" : duty[r.step]));
    let m = str(b.memo || "", 2000, true),
      d = b.d;
    guard(
      [-1, 0, 1].includes(d) && (d === 1 || m),
      "Cần ghi lý do trả lại hoặc bổ sung.",
      400,
    );
    let old = names[r.step];
    if (r.wait) {
      guard(d === 1);
      r.wait = "";
      msg = "Đã nhận bổ sung · " + old;
    } else if (d === 0) {
      r.wait = m;
      msg = old + " · Yêu cầu bổ sung";
    } else if (d === -1) {
      guard(r.step > 0);
      msg = old + " → " + names[--r.step];
    } else {
      guard(b.checked === true, "Cần hoàn tất danh mục kiểm tra.", 400);
      if (r.step === 4) {
        r.done = true;
        msg = "Đã trả kết quả";
      } else msg = old + " → " + names[++r.step];
    }
    if (m) msg += " · " + m;
  }
  q("UPDATE cases SET owner=?,body=?,version=version+1 WHERE id=?").run(
    staff,
    JSON.stringify(r),
    id,
  );
  journal(id, u, msg);
  return { id };
}
function api(a, b, t) {
  if (a === "status") return { setup: empty() };
  if (a === "setup") {
    guard(
      empty() && b.key === setup,
      "Hãy mở liên kết khởi tạo trong cửa sổ máy chủ.",
    );
    add(b, "lead");
    return {};
  }
  if (a === "login") {
    let login = str(b.login, 40).toLowerCase(),
      now = Date.now(),
      fail = (attempts.get(login) || []).filter((n) => n > now - 300000);
    guard(fail.length < 6, "Sai nhiều lần. Thử lại sau 5 phút.", 429);
    let u = q("SELECT * FROM users WHERE login=? AND active=1").get(login);
    if (
      !u ||
      typeof b.pass !== "string" ||
      b.pass.length > 128 ||
      !crypto.timingSafeEqual(hash(b.pass, u.salt), u.hash)
    ) {
      attempts.set(login, [...fail, now]);
      guard(false, "Sai thông tin đăng nhập hoặc tài khoản bị khóa.", 401);
    }
    attempts.delete(login);
    let v = token();
    sessions.set(v, { id: u.id, time: now });
    return { token: v };
  }
  let session = sessions.get(t);
  guard(
    session && session.time > Date.now() - 1800000,
    "Phiên đã hết hạn. Vui lòng đăng nhập lại.",
    401,
  );
  session.time = Date.now();
  let u = q("SELECT id,login,role,name FROM users WHERE id=? AND active=1").get(
    session.id,
  );
  guard(u, "Tài khoản đã khóa.", 401);
  if (a === "logout") {
    sessions.delete(t);
    return {};
  }
  if (a === "list") return list(u);
  if (a === "password") {
    let old = q("SELECT salt,hash FROM users WHERE id=?").get(u.id);
    guard(
      typeof b.old === "string" &&
        crypto.timingSafeEqual(hash(b.old, old.salt), old.hash),
      "Mật khẩu hiện tại chưa đúng.",
    );
    q("UPDATE users SET salt=?,hash=? WHERE id=?").run(
      ...newPass(b.pass),
      u.id,
    );
    for (let [k, v] of sessions)
      if (v.id === u.id && k !== t) sessions.delete(k);
    return {};
  }
  if (a === "config") {
    guard(u.role === "lead");
    guard(
      Array.isArray(b.roles) &&
        b.roles.length === 5 &&
        Array.isArray(b.checks) &&
        b.checks.length === 5,
    );
    const roles = b.roles.map((v) => str(v)),
      checks = b.checks.map((line) => {
        guard(Array.isArray(line) && line.length === 2);
        return line.map((v) => str(v, 180));
      });
    q("INSERT OR REPLACE INTO config VALUES(1,?)").run(
      JSON.stringify({ roles, checks }),
    );
    return {};
  }
  if (["add", "toggle", "backup"].includes(a)) {
    guard(u.role === "lead");
    if (a === "add") add(b, b.role);
    if (a === "toggle") {
      guard(Number.isInteger(b.id) && b.id !== u.id);
      q("UPDATE users SET active=1-active WHERE id=?").run(b.id);
      for (let [k, v] of sessions) if (v.id === b.id) sessions.delete(k);
    }
    if (a === "backup") {
      let filename = "backup-" + Date.now() + ".sqlite";
      q("VACUUM INTO ?").run(path.join(dir, filename));
      return { filename };
    }
    return {};
  }
  db.exec("BEGIN IMMEDIATE");
  try {
    let result = update(a, b, u);
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
const mime = {
  html: "text/html; charset=utf-8",
  js: "text/javascript",
  mjs: "text/javascript",
  css: "text/css",
  svg: "image/svg+xml",
  ttf: "font/ttf",
  wasm: "application/wasm",
  tflite: "application/octet-stream",
  traineddata: "application/octet-stream",
};
http
  .createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; worker-src 'self' blob:; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'",
    );
    try {
      guard(req.headers.host === host);
      if (req.method === "POST") {
        guard(
          req.headers.origin === base &&
            req.headers["content-type"] === "application/json",
        );
        let raw = "";
        req.setEncoding("utf8");
        for await (let part of req) {
          raw += part;
          guard(raw.length <= 32000, "Dữ liệu quá dài.", 413);
        }
        res.setHeader("Content-Type", "application/json");
        res.end(
          JSON.stringify(
            api(
              req.url.slice(1),
              JSON.parse(raw),
              req.headers.authorization?.slice(7),
            ),
          ),
        );
        return;
      }
      let file = req.url === "/" ? "/index.html" : req.url.split("?")[0],
        ext = file.split(".").pop();
      guard(
        req.method === "GET" &&
          /^\/(vendor\/)?[\w.-]+$/.test(file) &&
          Object.hasOwn(mime, ext),
        "Không tìm thấy.",
        404,
      );
      let data = fs.readFileSync(path.join(__dirname, "docs", file));
      res.setHeader("Content-Type", mime[ext]);
      res.end(data);
    } catch (e) {
      res.statusCode = e.status || 400;
      res.end(
        JSON.stringify({
          error: e.status ? e.message : "Không thể xử lý yêu cầu.",
        }),
      );
    }
  })
  .on("error", () => {
    console.error(
      "Khong mo duoc cong " + port + ". Kiem tra cua so dang chay.",
    );
    process.exit(1);
  })
  .listen(port, "127.0.0.1", () => {
    const url = base + "/" + (empty() ? "#" + setup : "");
    console.log(
      "Van phong 2.0 - Mo trinh duyet tai " +
        url +
        "\nGiu cua so nay khi lam viec. Ctrl+C de dung.",
    );
    if (process.platform === "win32" && !process.env.VP_TEST)
      require("node:child_process").spawn(
        "rundll32.exe",
        ["url.dll,FileProtocolHandler", url],
        { windowsHide: true },
      );
  });
