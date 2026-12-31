// Không đọc và không thay đổi dữ liệu làm việc.
const { spawn } = require("node:child_process"),
  fs = require("node:fs"),
  assert = require("node:assert/strict"),
  { once } = require("node:events"),
  { DatabaseSync } = require("node:sqlite");
const extract = require("./docs/ocr-fields.js");
const procedures = ["Tách thửa đất"];
const example = extract(`CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
Họ và tên: Nguyễn Thị Phương
Thửa đất số: 128A   Tờ bản đồ số: 05
Phường: Bình An, Quận 2
Diện tích: 245,0 m²
Thủ tục: Tách thửa đất`, procedures);
assert.deepEqual(example.fields, {
  name: "Nguyễn Thị Phương", plot: "128A", map: "05", area: "Bình An",
  surface: "245,0", type: procedures[0],
});
assert.deepEqual(extract("So thua: 21/2; So to: 09").fields, {plot:"21/2", map:"09"});
for (const text of ["Thửa 12, 13", "Thửa 12\nThửa 13", "Thửa 12 và 13"]) {
  assert.deepEqual(extract(text + "\nTờ bản đồ số 12\nDiện tích 300 m2").fields, {});
}
assert.deepEqual(extract("CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM").fields, {});
assert.equal(extract("Diện tích: 245,0 m^").fields.surface, "245,0");
const tmp = fs.mkdtempSync(
  require("node:path").join(require("node:os").tmpdir(), "vp-test-"),
);
fs.copyFileSync(__dirname + "/server.cjs", tmp + "/server.cjs");
const app = spawn(process.execPath, ["server.cjs"], {
  cwd: tmp,
  env: { ...process.env, VP_TEST: "1", VP_PORT: "15672" },
});
async function test() {
  const origin = "http://127.0.0.1:15672",
    pass = "test-only-12345";
  let key = (await once(app.stdout, "data"))[0]
    .toString()
    .split("#")[1]
    .split("\n")[0]
    .trim();
  const sessions = {};
  async function send(role, cmd, data = {}, status = 200) {
    const r = await fetch(origin + "/" + cmd, {
      method: "POST",
      headers: {
        Origin: origin,
        "Content-Type": "application/json",
        Authorization: "Bearer " + (sessions[role] || ""),
      },
      body: JSON.stringify(data),
    });
    const out = await r.json();
    assert.equal(r.status, status, cmd + ": " + JSON.stringify(out.error));
    return out;
  }
  await send("", "setup", { login: "lead", pass, name: "A", key });
  for (let login of ["lead", "front", "expert", "other"]) {
    if (login !== "lead")
      await send("lead", "add", {
        name: login,
        login,
        role: login === "other" ? "expert" : login,
        pass,
      });
    sessions[login] = (await send("", "login", { login, pass })).token;
  }
  await send("", "list", {}, 401);
  await send("expert", "add", {}, 403);
  await send("front", "backup", {}, 403);
  await send("front", "create", {
    name: "Mẫu",
    area: "A",
    plot: "124",
    surface: "245,0",
    map: "21",
    type: "Tách thửa đất",
    due: "2027-02-03",
    ownerId: 3,
  });
  assert.equal((await send("other", "list")).records.length, 0);
  assert.equal((await send("front","list")).records[0].surface,"245,0");
  await send("expert", "create", {}, 403);
  let v = 1;
  const move = (role, d = 1, expected = 200) =>
    send(
      role,
      "move",
      {
        id: 1,
        version: expected === 200 ? v++ : v,
        checked: true,
        d,
        memo: "kiểm thử",
      },
      expected,
    );
  await move("lead", 1, 403);
  await move("front");
  await send("front", "edit", { id: 1, version: 1 }, 409);
  await move("other", 1, 403);
  await move("expert", 0);
  await move("expert", 1, 403);
  await move("front");
  await move("expert");
  await move("lead", -1);
  await move("expert");
  await move("lead");
  await move("expert");
  await move("front");
  await send("expert", "config", {}, 403);
  await send("lead", "config", {
    roles: Array(5).fill("Bộ phận"),
    checks: Array(5).fill(["Kiểm tra", "Đối chiếu"]),
  });
  assert.equal((await send("front", "list")).config.checks.length, 5);
  const r = (await send("lead", "list")).records[0];
  assert.equal(r.done, true);
  assert.equal(r.log.length, v);
  await move("front", 1, 403);
  let file = (await send("lead", "backup")).filename,
    db = new DatabaseSync(tmp + "/data/" + file, { readOnly: true });
  assert.equal(db.prepare("SELECT count(*) AS n FROM cases").get().n, 1);
  db.close();
  await send("lead", "toggle", { id: 3 });
  await send("expert", "list", {}, 401);
  await send("lead", "logout");
  await send("lead", "list", {}, 401);
  console.log(
    "PASS: login, authorization, isolation, transitions, conflict, audit, backup, lock, logout",
  );
}
test()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    app.kill();
    if (app.exitCode === null) await once(app, "exit");
    fs.rmSync(tmp, { recursive: true, force: true });
  });
