// Compare labels without accents while retaining the original values for review.
function extractLandFields(text, procedures = []) {
  const fold = value => value.normalize("NFD").replace(/\p{M}/gu, "")
    .toLowerCase().replaceAll("đ", "d");
  const found = {}, ambiguous = new Set();
  const add = (key, value) => {
    value = value.trim().replace(/[.\s]+$/, "");
    if (!value || value.length > 100) return;
    const candidates = found[key] ??= new Map();
    candidates.set(value.toLowerCase(), value);
  };
  for (const raw of text.normalize("NFC").split(/[\r\n]+/)) {
    const line = raw.replace(/[ \t]+/g, " ").trim();
    const normal = fold(line);
    const personLine = /\b(?:ho (?:va )?ten|nguoi nop)\b/.test(normal);
    const labels = [
      ["plot", /\b(?:thua(?: dat)?(?: so)?|so thua(?: dat)?)\s*[:.#-]?\s*(\d+(?:[a-z]|[-/]\d+[a-z]?)?)(?![a-z0-9/-])/g],
      ["map", /\b(?:to ban do(?: so)?|so to(?: ban do)?|to so)\s*[:.#-]?\s*(\d+(?:[a-z]|[-/]\d+[a-z]?)?)(?![a-z0-9/-])/g],
      ["surface", /\bdien tich(?: thua dat)?(?: \(m[²2]\))?\s*[:.-]?\s*(\d+(?:[.,]\d+)*)(?=\s*m(?:[²2]|\^2?)|\s*$)/g],
      ["name", /\b(?:ho (?:va )?ten(?: nguoi nop(?: ho so)?)?|nguoi nop(?: ho so)?)(?:\s*[:.-]\s*| +)((?:(?!\b(?:sinh nam|nam sinh|cccd|dia chi|so dien thoai|thua dat|to ban do|ngay sinh|dien thoai|(?:phuong|xa)\b(?=\s*:))\b)[a-z '-]){2,80})/g],
      ["area", /\b(?:xa\s*\/\s*phuong|phuong\s*\/\s*xa|phuong|xa|thi tran)(?:\s*[:.-]\s*| +)((?:(?!\b(?:huyen|quan|tinh|thanh pho|tp|to ban do|thua dat|dien tich)\b)[a-z0-9 '-]){1,60})/g],
    ];
    for (const [key, pattern] of labels) {
      for (const match of normal.matchAll(pattern)) {
        const end = match.index + match[0].length;
        const value = line.slice(end - match[1].length, end).trim();
        if (key === "name" && !value.includes(" ")) continue;
        if (key === "area" && personLine && !/\bdia chi\b/.test(normal.slice(0, match.index)) &&
            !match[0].includes(":")) continue;
        if ((key === "plot" || key === "map") &&
            /^\s*(?:[,;]|va\b|den\b|-)\s*\d/.test(normal.slice(end))) {
          ambiguous.add(key);
          continue;
        }
        if (key === "area" && /^(hoi|chu nghia|hoi chu nghia viet nam|xa|phuong)\b/.test(fold(value))) continue;
        add(key, value);
      }
    }
    for (const type of procedures)
      if (normal.replace(/^(?:loai )?thu tuc\s*[:.-]?\s*/, "").replace(/\.$/,"") === fold(type)) add("type",type);
  }
  const fields = {}, conflicts = [...ambiguous];
  for (const [key, candidates] of Object.entries(found)) {
    if (ambiguous.has(key)) continue;
    if (candidates.size === 1) fields[key] = [...candidates.values()][0];
    else conflicts.push(key);
  }
  if (conflicts.includes("plot") || conflicts.includes("map")) {
    delete fields.plot; delete fields.map; delete fields.surface;
  }
  return { fields, conflicts };
}
if (typeof module !== "undefined") module.exports = extractLandFields;
