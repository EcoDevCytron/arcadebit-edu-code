// "Save to laptop": the patcher used by EduCode-Save.html, run on the real EduCode-EDUBIT.hex.
// Usage: node test_save.js <ArcadeBit_EduCode dir>
const fs = require("fs"), path = require("path")
const root = process.argv[2]
const H = require(path.resolve(root, "tools/hexpatch.js"))
let fails = 0
function check(c, m) { if (!c) { fails++; console.log("FAIL: " + m) } else console.log("ok   " + m) }

const hex = fs.readFileSync(path.join(root, "EduCode-EDUBIT.hex"), "utf8")
check(H.verify(hex), "EDU:BIT hex record checksums are valid")
check(H.extract(hex) === null, "EDU:BIT hex has an empty program slot")

// the biggest program the editor can make (5 pages x 12 rules, full lists) is about 610 bytes
const big = []
for (let i = 0; i < 640; i++) big.push((i * 37 + 11) & 255)
const r = H.patch(hex, big)
check(r.copies == 1, "one program slot (micro:bit V2 part of the universal hex)")
check(H.verify(r.text), "patched file: every record checksum is valid")
const back = H.extract(r.text)
check(back && JSON.stringify(back.prog) == JSON.stringify(big) && back.sum == H.checksumOf(big), "program reads back intact")
check(r.text.split("\n").length == hex.split(/\r?\n/).length, "same number of records (only data bytes change)")
let diff = 0
const a = hex.split(/\r?\n/), b = r.text.split("\n")
for (let i = 0; i < a.length; i++) if (a[i] != b[i]) diff++
check(diff > 0 && diff <= 60, "only the records of the program slot change (" + diff + ")")
let threw = false
try { H.patch(hex, new Array(H.CAPACITY + 1).fill(1)) } catch (e) { threw = true }
check(threw, "a program bigger than the slot is refused")
threw = false
try { H.patch(":00000001FF\n", [1, 2]) } catch (e) { threw = /no EDU:CODE program slot/.test(e.message) }
check(threw, "a hex without the slot is refused with a clear message")
// the page itself carries the current EDU:BIT hex
const page = fs.readFileSync(path.join(root, "EduCode-Save.html"), "utf8")
const m = /atob\("([^"]+)"\)/.exec(page)
check(m && Buffer.from(m[1], "base64").toString() == hex, "EduCode-Save.html contains the current EduCode-EDUBIT.hex")

console.log(fails == 0 ? "ALL SAVE TESTS PASSED" : fails + " FAILURE(S)")
process.exit(fails ? 1 : 0)
