// Other lines a sentence can mean as well (a pack item's alsoMeans: Toki Pona's "mi suli" is "I'm important." and "I'm tall."): the pack's
// check keeping them and refusing them every way they can be wrong; your AI's form (also) carrying them there and back; What does it say?
// (lesson.js translateStep) taking each as a right answer, every word of each among its tiles, and never a stray that's one of their words;
// placement's guess chance counting each; and a sentence without them the same as before.
//   node scripts/test-also-means.mjs [<app dir>]   another copy's dir to see it fail on one from before (exit 0 = pass)
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const APP = process.argv[2] ? resolve(process.argv[2]) : HERE;
const from = (rel) => import(pathToFileURL(join(APP, rel)).href);
await from("scripts/fixtures/library-grammar.mjs");
// placement.js first, as test-placement loads it: some of these modules read each other as they load.
const { guessChance } = await from("public/js/study/placement.js");
const { checkPack, PACK_LIMITS } = await from("public/js/study/pack-format.js");
const { authoringItem, storedItem } = await from("public/js/study/pack-authoring.js");
const { englishTiles, translateStep } = await from("public/js/study/lesson.js");

let failed = 0;
async function test(name, fn) {
  try {
    const said = await fn();
    console.log(`ok    ${name}${said ? `: ${said}` : ""}`);
  } catch (error) {
    failed++;
    console.log(`FAIL  ${name}\n      ${String(error.message ?? error).split("\n").join("\n      ")}`);
  }
}
const assert = (cond, message) => {
  if (!cond) throw new Error(message);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---------- the pack's check ----------
const ID = "um-cafe-obrigado"; // "Um café, obrigado.": "A coffee, thank you."
const ALSO = ["One coffee, thanks.", "A coffee, thanks."];
const basePack = () => JSON.parse(readFileSync(join(APP, "packs", "starter-pt.json"), "utf8"));
const checked = (mutate) => {
  const pack = basePack();
  mutate(pack.items.find((one) => one.id === ID));
  return checkPack(pack, { installed: [] });
};
const keptItem = (result) => result.pack?.items.find((one) => one.id === ID);

await test("the pack's check keeps alsoMeans as given, in its place after means, with no warning", () => {
  const result = checked((it) => (it.alsoMeans = [...ALSO]));
  assert(result.pack, `refused: ${JSON.stringify(result.errors.slice(0, 2))}`);
  const it = keptItem(result);
  assert(same(it.alsoMeans, ALSO), `kept as ${JSON.stringify(it.alsoMeans)}`);
  const keys = Object.keys(it);
  assert(keys.indexOf("alsoMeans") === keys.indexOf("means") + 1, `kept in the order ${keys.join(", ")}`);
  assert(!result.warnings.some((w) => /alsoMeans/.test(w.at)), `a warning: ${JSON.stringify(result.warnings.filter((w) => /alsoMeans/.test(w.at)))}`);
  // A pack without it keeps no field for it.
  assert(!("alsoMeans" in keptItem(checked(() => {}))), "a sentence without alsoMeans has the field");
});

await test("the pack's check refuses alsoMeans every way it can be wrong", () => {
  const ways = [
    ["means itself", (it) => (it.alsoMeans = [it.means])],
    ["means in other case and punctuation", (it) => (it.alsoMeans = ["a coffee thank you!"])],
    ["a line twice", (it) => (it.alsoMeans = ["One coffee, thanks.", "one coffee thanks"])],
    ["an empty list", (it) => (it.alsoMeans = [])],
    ["an empty line", (it) => (it.alsoMeans = [""])],
    ["not a list", (it) => (it.alsoMeans = "One coffee, thanks.")],
    ["not text", (it) => (it.alsoMeans = [{ text: "One coffee, thanks." }])],
    ["too many", (it) => (it.alsoMeans = Array.from({ length: PACK_LIMITS.alsoMeans + 1 }, (_, i) => `Coffee number ${i + 1}.`))],
    ["too long", (it) => (it.alsoMeans = ["a".repeat(PACK_LIMITS.sentence + 1)])],
    ["no words", (it) => (it.alsoMeans = ["…"])],
    ["only marks", (it) => (it.alsoMeans = ["?!"])],
    ["too many words", (it) => (it.alsoMeans = [Array.from({ length: PACK_LIMITS.alsoMeansWords + 1 }, () => "coffee").join(" ")])],
  ];
  for (const [what, mutate] of ways) {
    const result = checked(mutate);
    assert(!result.pack && result.errors.some((e) => /alsoMeans/.test(e.at)), `${what}: not refused (${JSON.stringify(result.errors.slice(0, 1))})`);
  }
  return `${ways.length} ways`;
});

await test("your AI's form (pack-authoring.js) carries also there and back as alsoMeans, and the pack's check holds it", () => {
  const one = keptItem(checked((it) => (it.alsoMeans = [...ALSO])));
  const form = authoringItem(one, "pt");
  assert(same(form.also, ALSO), `the form has ${JSON.stringify(form.also)}`);
  assert(!("alsoMeans" in form), "the form has alsoMeans");
  const back = storedItem(form, { language: "pt" });
  assert(back.item && same(back.item.alsoMeans, ALSO), `back: ${JSON.stringify(back.item?.alsoMeans)} ${JSON.stringify(back.problems)}`);
  const without = authoringItem(keptItem(checked(() => {})), "pt");
  assert(!("also" in without), "a sentence without alsoMeans has also in the form");
});

// ---------- What does it say? ----------
// Toki Pona's broad words, as the issue that asked for this met them: "mi suli" was "I'm important.", "sina suli" "You're tall.", and the game
// for "mi suli" offered "tall" as a stray, so "I'm tall", right, was marked wrong.
const sentence = (id, means, extra = {}) => ({ id: `tok-test/${id}`, pack: "tok-test", text: id.replace("-", " "), means, words: id.split("-").map((w) => [w, w]), punct: "", literal: [[means]], english: null, moved: [], wrong: ["x"], ...extra });
const miSuli = sentence("mi-suli", "I'm important.", { alsoMeans: ["I'm tall.", "I'm big."] });
const others = [sentence("sina-suli", "You're tall."), sentence("ona-suli", "It's big."), sentence("mi-lili", "I'm small."), sentence("sina-pona", "You're good.")];
const tilesHold = (tiles, line) => {
  const left = [...tiles];
  return line.every((word) => {
    const at = left.indexOf(word);
    if (at < 0) return false;
    left.splice(at, 1);
    return true;
  });
};

await test("What does it say? takes each line of alsoMeans as a right answer, every word of each among its tiles", () => {
  const step = translateStep(miSuli, [miSuli, ...others], []);
  assert(same(step.answer, englishTiles("I'm important.")), `answer ${JSON.stringify(step.answer)}`);
  assert(same(step.alsoMeans, [englishTiles("I'm tall."), englishTiles("I'm big.")]), `alsoMeans ${JSON.stringify(step.alsoMeans)}`);
  for (const line of [step.answer, ...step.alsoMeans]) assert(tilesHold(step.tiles, line), `"${line.join(" ")}" can't be built from ${step.tiles.join(" ")}`);
  // "I'm" once: each line needs it once, so the bank has it once.
  assert(step.tiles.filter((word) => word === "I'm").length === 1, `"I'm" ${step.tiles.filter((word) => word === "I'm").length} times in ${step.tiles.join(" ")}`);
  return step.tiles.join(" ");
});

await test("no stray is a word of its other lines, on any seed (a stray could otherwise make one, right and marked wrong)", () => {
  let seen = 0;
  for (let n = 0; n < 200; n++) {
    const it = { ...miSuli, id: `tok-test/mi-suli-${n}` };
    const step = translateStep(it, [it, ...others], []);
    const own = new Set([...step.answer, ...step.alsoMeans.flat()]);
    const strays = [...step.tiles];
    for (const word of [...step.answer, "tall", "big"]) {
      const at = strays.indexOf(word);
      assert(at >= 0, `seed ${n}: "${word}" isn't in the bank: ${step.tiles.join(" ")}`);
      strays.splice(at, 1);
    }
    for (const word of strays) assert(!["tall", "big"].includes(word) && !own.has(word), `seed ${n}: stray "${word}" in ${step.tiles.join(" ")}`);
    seen += strays.length;
  }
  return `${seen} strays over 200 seeds`;
});

await test("a line of alsoMeans that's its English in other punctuation adds nothing; a sentence without alsoMeans plays as before", () => {
  const plain = translateStep({ ...miSuli, alsoMeans: undefined }, [miSuli, ...others], []);
  assert(!("alsoMeans" in plain), `a step without alsoMeans has ${JSON.stringify(plain.alsoMeans)}`);
  const echoed = translateStep({ ...miSuli, alsoMeans: ["i'm important!"] }, [miSuli, ...others], []);
  assert(!("alsoMeans" in echoed), `its English again is taken as another line: ${JSON.stringify(echoed.alsoMeans)}`);
});

await test("placement's guess chance counts each other line as a way to be right", () => {
  const step = translateStep(miSuli, [miSuli, ...others], []);
  const alone = guessChance({ ...step, alsoMeans: undefined });
  const all = guessChance(step);
  assert(all > alone && all <= 1, `chance ${all} with its other lines, ${alone} without`);
  return `${alone.toFixed(4)} → ${all.toFixed(4)}`;
});

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
