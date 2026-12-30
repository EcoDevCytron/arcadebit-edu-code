// Key test: B goes back to the title screen (ui.toStart in editor/ui.ts).
// B saves the student's work, then shows the title screen, which stays there until A.
// Busy screens (radio work) are not left. Also checks the wiring in main.ts and screens.ts:
// B acts on press (the real ARCADE:BIT never sends a "released" event), and footers fit.
// Usage: node test_keys.js <project dir> <path to typescript.js>
const fs = require("fs"), path = require("path"), vm = require("vm")
const root = process.argv[2]
const ts = require(path.resolve(process.argv[3]))

let now = 0
const any = new Proxy(function () { return any }, { get: () => any, apply: () => any })
const sandbox = {
    console, Math,
    control: { millis: () => now, runInParallel() { } },
    controller: { B: { isPressed: () => false } },
    music: { play() { }, createSoundEffect: () => 0, PlaybackMode: {} },
    WaveShape: any, SoundExpressionEffect: any, InterpolationCurve: any,
    image: { font8: {}, font5: {}, scaledFont: () => ({}) },
    img: () => ({}),
    screen: { height: 120, width: 160 },
}
Math.idiv = (a, b) => (a / b) | 0
vm.createContext(sandbox)

// ui.ts, plus stand-ins for the title screen and test screens (the real ones need the whole editor)
const extra = `
const log: string[] = []
class StartScreen extends Screen {
    stay: boolean
    constructor(stay?: boolean) { super(); this.stay = !!stay }
    homeOk(): boolean { return false }
    enter() { log.push("title" + (this.stay ? " (stays)" : "")) }
}
class TestScreen extends Screen {
    name: string
    busy: boolean
    constructor(name: string) { super(); this.name = name; this.busy = false }
    homeOk(): boolean { return !this.busy }
    beforeHome() { log.push(this.name + " saved") }
}
this.log = log; this.StartScreen = StartScreen; this.TestScreen = TestScreen
`
const src = fs.readFileSync(path.join(root, "editor/ui.ts"), "utf8") + extra
vm.runInContext(ts.transpile(src, { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.None }), sandbox, { filename: "ui.ts" })
const { ui, log, TestScreen, StartScreen } = sandbox

let fails = 0, checks = 0
function check(cond, msg) { checks++; if (!cond) { fails++; console.log("FAIL: " + msg) } }
function reset(s) { log.length = 0; ui.go(s); log.length = 0 }

// 1. B on a screen: work saved, then the title screen, which stays
{
    const s = new TestScreen("editor"); reset(s)
    ui.toStart()
    check(ui.current instanceof StartScreen, "B goes to the title screen")
    check(ui.current.stay === true, "the title screen stays (does not move on by itself)")
    check(log.join() == "editor saved,title (stays)", "work saved before leaving: " + log)
}
// 2. B on the title screen does nothing
{
    reset(new StartScreen(true)); const t = ui.current
    ui.toStart()
    check(ui.current == t && log.length == 0, "B on the title screen does nothing: " + log)
}
// 3. busy screen (radio work) is not left
{
    const s = new TestScreen("send"); s.busy = true; reset(s)
    ui.toStart()
    check(ui.current == s && log.length == 0, "busy screen is not left: " + log)
}
check(ui.HOLD_MS == 1000, "Run/Drive hold time is 1 s: " + ui.HOLD_MS)

// 4. wiring and text in the real sources
const read = f => fs.readFileSync(path.join(root, "editor", f), "utf8")
const all = ["main.ts", "ui.ts", "screens.ts", "editor.ts"].map(read).join("\n")
const main = read("main.ts"), screens = read("screens.ts")
check(!/ControllerButtonEvent\.Released/.test(all), "no Released events (the console never sends them)")
check(/class HomeScreen[^]*?homeOk/.test(screens.slice(screens.indexOf("class HomeScreen"), screens.indexOf("class HomeScreen") + 400)) == false, "the home menu can be left with B")
check(/controller\.B\.onEvent\(ControllerButtonEvent\.Pressed, function \(\) \{ onKey\(K_B\) \}\)/.test(main), "B acts on press")
check(/if \(!this\.stay && control\.millis\(\) - this\.t0 > 6000\)/.test(screens), "the title screen only moves on by itself at power-on")
check(/key\(k: number\) \{\s*if \(k == K_A\) \{ ui\.select\(\); ui\.go\(new HomeScreen\(\)\) \}\s*\}/.test(screens), "only A leaves the title screen")
check(!/[Hh]old B[^"]*home|go(es)? home/.test(all.replace(/HomeScreen/g, "")), "no text still says hold B / go home")
const footers = [...all.matchAll(/ui\.footer\(t, "([^"]*)"\)/g)].map(m => m[1])
check(footers.length > 0, "footers found")
for (const f of footers) check(f.length * 6 + 2 <= 160, "footer fits 160 px: " + f)

console.log(checks + " checks, " + (checks - fails) + " passed, " + fails + " failed")
console.log(fails == 0 ? "ALL KEY TESTS PASSED" : fails + " FAILURE(S)")
process.exit(fails ? 1 : 0)
