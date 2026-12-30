// ============================================================
//  EDU:CODE - start, home, programs, samples, pairing,
//  send, run, remote control, save-to-laptop and help screens
// ============================================================

// ---------------- simple list helpers ----------------
function drawList(t: Image, items: string[], sel: number, y0: number, step: number, w: number = 148) {
    for (let i = 0; i < items.length; i++) ui.listItem(t, items[i], 6, y0 + i * step, w, i == sel)
}

function listKey(k: number, sel: number, n: number): number {
    if (k == K_UP && sel > 0) { ui.click(); return sel - 1 }
    if (k == K_DOWN && sel < n - 1) { ui.click(); return sel + 1 }
    return sel
}

/** programs as a list: name, and the number of rules in small print below */
function drawPrograms(t: Image, sel: number, y0: number, step: number, counts: number[]) {
    for (let i = 0; i < store.SLOTS; i++) {
        const y = y0 + i * step
        // the rule count sits on the same line, at the right end of the row;
        // a long name is shortened so it stops before the count
        const n = counts[i]
        const s = n == 0 ? "empty" : n + (n == 1 ? " rule" : " rules")
        const cx = 6 + 148 - 5 - s.length * 6
        let nm = store.name(i)
        const maxc = Math.idiv(cx - 4 - 12, 6)
        if (nm.length > maxc) nm = nm.substr(0, maxc - 1) + "."
        ui.listItem(t, nm, 6, y, 148, i == sel)
        t.print(s, cx, y, i == sel ? 1 : ui.C_DARKBLUE, image.font8)
    }
}

function printLines(t: Image, lines: string[], x: number, y: number, step: number, max: number, c: number) {
    for (let i = 0; i < lines.length && i < max; i++) t.print(lines[i], x, y + i * step, c, image.font8)
}

// =====================================================================
// Start page: Cytron Education logo + copyright
class StartScreen extends Screen {
    t0: number
    stay: boolean
    /** stay: reached with B, so it waits for A instead of moving on by itself */
    constructor(stay?: boolean) {
        super()
        this.t0 = 0
        this.stay = !!stay
    }
    homeOk(): boolean { return false }
    enter() {
        this.t0 = control.millis()
        mleds.show(mleds.E)
    }
    update() {
        if (!this.stay && control.millis() - this.t0 > 6000) ui.go(new HomeScreen())
    }
    key(k: number) {
        if (k == K_A) { ui.select(); ui.go(new HomeScreen()) }
    }
    draw(t: Image) {
        t.fill(ui.C_BG)
        t.drawTransparentImage(logo.CYTRON_EDU, 80 - (logo.CYTRON_EDU.width >> 1), 6)
        t.print("EDU:CODE", 33, 49, ui.C_DARKBLUE, ui.BIG)
        t.print("EDU:CODE", 32, 48, ui.C_BLUE, ui.BIG)
        t.fillRect(20, 66, 120, 1, ui.C_ORANGE)
        ui.center(t, "for EDU:BIT and REKA:BIT", 69, ui.C_INK)
        const c = ["Copyright (C) 2026", "Cytron Technologies", "Sdn. Bhd.", "All rights reserved."]
        for (let i = 0; i < c.length; i++) t.print(c[i], 80 - c[i].length * 3, 81 + i * 7, ui.C_DARKBLUE, image.font5)
        ui.footer(t, (control.millis() >> 9) & 1 ? "A: start" : "")
    }
}

// =====================================================================
// home-screen doodles: [doodle, x, y, ...] (doodles in ui.ts: chip, pad, sonar, zoom, micro:bit, wifi, ram, led, face)
const HOME_DOODLES = [6, 62, 42, 5, 92, 40, 8, 143, 26, 4, 82, 50, 0, 97, 66, 7, 153, 62, 1, 60, 100, 3, 88, 98, 2, 122, 99]

class HomeScreen extends Screen {
    sel: number
    constructor() {
        super()
        this.sel = 0
    }
    enter() { mleds.show(mleds.E) }
    items(): string[] {
        return ["Code my " + models.name(), "Samples", "Pair: " + ui.devLabel(), "Remote control",
            "Board: " + models.name(), "Mode: " + (models.advanced ? "Advanced" : "Basic"), "Save to laptop", "Help"]
    }
    toggle() {
        if (this.sel == 4) models.setBoard(models.reka() ? tid.BOARD_EDUBIT_K : tid.BOARD_REKABIT_K)
        else models.setAdvanced(!models.advanced)
    }
    key(k: number) {
        this.sel = listKey(k, this.sel, 8)
        if ((this.sel == 4 || this.sel == 5) && (k == K_LEFT || k == K_RIGHT)) {
            this.toggle()
            ui.click()
            return
        }
        if (k == K_B) { ui.toStart(); return }
        if (k != K_A) return
        ui.select()
        if (this.sel == 4 || this.sel == 5) this.toggle()
        else if (this.sel == 0) ui.go(new SlotScreen())
        else if (this.sel == 1) ui.go(new SamplesScreen())
        else if (this.sel == 2) ui.go(new ConnectScreen(this, this))
        else if (this.sel == 3) ui.go(new DriveScreen(this))
        else if (this.sel == 6) ui.go(new SaveScreen(this))
        else ui.go(new HelpScreen(this))
    }
    draw(t: Image) {
        ui.homeBackground(t, HOME_DOODLES)
        t.fillRect(0, 0, 160, 21, ui.C_BLUE)
        t.fillRect(0, 21, 160, 2, ui.C_ORANGE)
        t.print("EDU:CODE", 33, 3, ui.C_DARKBLUE, ui.BIG)
        t.print("EDU:CODE", 32, 2, 1, ui.BIG)
        if (models.reka()) ui.rekabit(t, 108, ((screen.height + 13) >> 1) - 18)
        else ui.edubit(t, 108, ((screen.height + 13) >> 1) - 21)
        const items = this.items()
        const step = Math.min(12, Math.idiv(screen.height - 10 - 1 - 9 - 28, items.length - 1))
        for (let i = 0; i < items.length; i++) ui.menuItem(t, items[i], 3, 28 + i * step, i == this.sel)
        if (this.sel == 4) ui.footer(t, models.reka() ? "A: code an EDU:BIT" : "A: code a REKA:BIT")
        else if (this.sel == 5) ui.footer(t, models.advanced ? "A: back to Basic" : "A: Advanced (own numbers)")
        else ui.footer(t, "A: select   B: title")
    }
}

/** type a new name with the on-screen keyboard (empty = back to "Program N") */
function renameProgram(slot: number) {
    const n = game.askForString("Program name?", store.NAME_LEN)
    if (n === undefined || n === null) return
    store.setName(slot, n)
    ui.success()
}

// =====================================================================
class SlotScreen extends Screen {
    sel: number
    counts: number[]
    constructor() {
        super()
        this.sel = store.lastSlot()
        this.counts = []
        for (let i = 0; i < store.SLOTS; i++) this.counts.push(store.load(i).ruleCount())
    }
    key(k: number) {
        this.sel = listKey(k, this.sel, store.SLOTS)
        if (k == K_B) ui.toStart()
        else if (k == K_A) {
            ui.select()
            store.setLastSlot(this.sel)
            ui.go(new EditorScreen(this.sel))
        } else if (k == K_RIGHT) {
            ui.select()
            renameProgram(this.sel)
        }
    }
    draw(t: Image) {
        t.fill(ui.C_BG)
        ui.header(t, "My programs")
        drawPrograms(t, this.sel, 28, 16, this.counts)
        t.print("RIGHT: rename", 6, 94, ui.C_DARKBLUE, image.font8)
        ui.footer(t, "A: edit      B: back")
    }
}

// =====================================================================
class SamplesScreen extends Screen {
    sel: number
    choosing: boolean
    slot: number
    constructor() {
        super()
        this.sel = 0
        this.choosing = false
        this.slot = store.lastSlot()
    }
    key(k: number) {
        if (this.choosing) {
            if (k == K_LEFT && this.slot > 0) { this.slot--; ui.click() }
            else if (k == K_RIGHT && this.slot < store.SLOTS - 1) { this.slot++; ui.click() }
            else if (k == K_B) { this.choosing = false; ui.back() }
            else if (k == K_A) {
                const id = samples.list()[this.sel]
                store.save(this.slot, samples.make(id))
                store.setName(this.slot, samples.NAMES[id])
                store.setLastSlot(this.slot)
                ui.success()
                ui.go(new EditorScreen(this.slot))
            }
            return
        }
        this.sel = listKey(k, this.sel, samples.list().length)
        if (k == K_B) ui.toStart()
        else if (k == K_A) { ui.select(); this.choosing = true }
    }
    draw(t: Image) {
        t.fill(ui.C_BG)
        ui.header(t, "Samples")
        const ids = samples.list()
        const names: string[] = []
        for (let i = 0; i < ids.length; i++) names.push(samples.NAMES[ids[i]])
        drawList(t, names, this.sel, 21, 10)
        printLines(t, ui.wrap(samples.INFO[ids[this.sel]], 25), 6, 92, 9, 2, ui.C_DARKBLUE)
        if (this.choosing) {
            ui.panel(t, 4, 36, 152, 50, 1, ui.C_BLUE)
            ui.center(t, "Load into which program?", 41, ui.C_INK)
            for (let i = 0; i < store.SLOTS; i++) {
                const x = 30 + i * 36
                const on = i == this.slot
                ui.panel(t, x, 56, 28, 18, on ? ui.C_ORANGE : ui.C_SOFT, on ? -1 : ui.C_LINE)
                t.print("" + (i + 1), x + 11, 61, on ? 1 : ui.C_INK, image.font8)
            }
            ui.center(t, store.name(this.slot), 76, ui.C_DARKBLUE)
            ui.footer(t, "A: load (replace) B: back")
        } else ui.footer(t, "A: use sample   B: back")
    }
}

// =====================================================================
class ConnectScreen extends Screen {
    back: Screen
    then: Screen
    sel: number
    lastScan: number
    // passcode step
    phase: number          // 0 list, 1 asking, 2 typing the code, 3 checking
    target: FoundDevice
    digits: number[]
    pos: number
    msg: string            // red line under the list / code boxes
    msgUntil: number
    constructor(back: Screen, then: Screen) {
        super()
        this.back = back
        this.then = then
        this.sel = 0
        this.lastScan = -10000
        this.phase = 0
        this.target = null
        this.digits = [0, 0, 0, 0]
        this.pos = 0
        this.msg = ""
        this.msgUntil = 0
    }
    enter() {
        link.found = []
        mleds.show(mleds.BOARD)
    }
    homeOk(): boolean { return this.phase != 1 && this.phase != 3 }
    sorted(): FoundDevice[] {
        const a = link.found.slice(0)
        a.sort(function (x: FoundDevice, y: FoundDevice) { return x.rssi - y.rssi })
        return a
    }
    say(s: string) {
        this.msg = s
        this.msgUntil = control.millis() + 3000
    }
    update() {
        if (this.phase == 0 && control.millis() - this.lastScan > 900) {
            this.lastScan = control.millis()
            link.discover()
        }
    }
    /** EDU:BIT chosen: ask it to show its passcode */
    ask(fr: FoundDevice) {
        this.target = fr
        this.phase = 1
        control.runInParallel(() => {
            if (link.askPasscode(fr.serial)) {
                this.phase = 2
                this.digits = [0, 0, 0, 0]
                this.pos = 0
                this.msg = ""
                mleds.show(mleds.KEY)
                ui.select()
            } else {
                this.phase = 0
                ui.error()
                this.say("No answer. Is it close by?")
            }
        })
    }
    check() {
        this.phase = 3
        const fr = this.target
        const d = this.digits.slice(0)
        control.runInParallel(() => {
            const res = link.sendPasscode(fr.serial, d)
            if (res == zproto.PR_OK) {
                link.pair(fr)
                ui.success()
                ui.go(this.then)
                return
            }
            ui.error()
            if (res == zproto.PR_WRONG) {
                this.phase = 2
                this.pos = 0
                this.say("Wrong passcode. Try again.")
            } else {
                this.phase = 0
                mleds.show(mleds.BOARD)
                this.say(res == zproto.PR_LOCKED ? "Too many tries. Pick again." :
                    res == zproto.PR_EXPIRED ? "Code timed out. Pick again." : models.name() + " is not answering.")
            }
        })
    }
    codeKey(k: number) {
        if (k == K_UP) { this.digits[this.pos] = (this.digits[this.pos] + 1) % 10; ui.click() }
        else if (k == K_DOWN) { this.digits[this.pos] = (this.digits[this.pos] + 9) % 10; ui.click() }
        else if (k == K_LEFT && this.pos > 0) { this.pos--; ui.click() }
        else if (k == K_RIGHT && this.pos < 3) { this.pos++; ui.click() }
        else if (k == K_A) {
            if (this.pos < 3) { this.pos++; ui.click() }
            else { ui.select(); this.check() }
        } else if (k == K_B) {
            ui.back()
            if (this.pos > 0) this.pos--
            else { this.phase = 0; mleds.show(mleds.BOARD) }
        }
    }
    key(k: number) {
        if (this.phase == 1 || this.phase == 3) return
        if (this.phase == 2) { this.codeKey(k); return }
        const list = this.sorted()
        this.sel = listKey(k, this.sel, list.length)
        if (k == K_B) ui.toStart()
        else if (k == K_A && list.length > 0) {
            ui.select()
            this.ask(list[Math.min(this.sel, list.length - 1)])
        }
    }
    drawCode(t: Image) {
        const fr = this.target
        ui.header(t, "Passcode for " + fr.name)
        if (this.phase == 1) {
            const dots = "...".substr(0, (control.millis() >> 9) % 4)
            ui.center(t, "Asking " + fr.name + dots, 50, ui.C_BLUE)
            ui.footer(t, "")
            return
        }
        ui.center(t, "Look at the " + models.name() + " LEDs", 22, ui.C_INK)
        ui.center(t, "and type its 4 numbers:", 32, ui.C_INK)
        for (let i = 0; i < 4; i++) {
            const x = 32 + i * 26
            const on = i == this.pos && this.phase == 2
            ui.panel(t, x, 46, 20, 26, on ? ui.C_ORANGE : ui.C_SOFT, on ? -1 : ui.C_LINE)
            t.print("" + this.digits[i], x + 4, 51, on ? 1 : ui.C_INK, ui.BIG)
            if (on) {
                // little arrows: up/down changes the number
                for (let j = 0; j < 3; j++) {
                    t.drawLine(x + 10 - j, 42 + j, x + 10 + j, 42 + j, ui.C_ORANGE)
                    t.drawLine(x + 10 - j, 76 - j, x + 10 + j, 76 - j, ui.C_ORANGE)
                }
            }
        }
        if (this.phase == 3) ui.center(t, "Checking...", 84, ui.C_BLUE)
        else if (this.msg && control.millis() < this.msgUntil) ui.center(t, this.msg, 84, 2)
        else ui.center(t, "Up/down: number", 84, ui.C_DARKBLUE)
        ui.footer(t, this.pos < 3 ? "A: next     B: back" : "A: pair     B: back")
    }
    draw(t: Image) {
        t.fill(ui.C_BG)
        if (this.phase != 0 && this.target) { this.drawCode(t); return }
        ui.header(t, "Pair your " + models.name())
        const list = this.sorted()
        if (list.length == 0) {
            const dots = "...".substr(0, (control.millis() >> 9) % 4)
            ui.center(t, "Searching" + dots, 36, ui.C_BLUE)
            ui.center(t, "Switch your " + models.name() + " on.", 56, ui.C_INK)
            ui.center(t, "It scrolls its name", 68, ui.C_INK)
            ui.center(t, "when it starts.", 80, ui.C_INK)
            if (this.msg && control.millis() < this.msgUntil) ui.center(t, this.msg, 96, 2)
        } else {
            for (let i = 0; i < list.length && i < 6; i++) {
                const y = 23 + i * 13
                const fr = list[i]
                const on = i == this.sel
                if (on) {
                    ui.panel(t, 4, y - 2, 152, 11, ui.C_BLUE, -1)
                    t.fillRect(4, y - 1, 2, 9, ui.C_ORANGE)
                }
                const c = on ? 1 : ui.C_INK
                t.print(fr.name, 12, y, c, image.font8)
                if (fr.serial == link.dev) t.print("*", 4, y, ui.C_ORANGE, image.font8)
                t.print(models.boardName(fr.board), 50, y, fr.board == zproto.BOARD_NONE ? 2 : c, image.font8)
                ui.bars(t, 138, y, fr.rssi)
            }
            if (this.msg && control.millis() < this.msgUntil) ui.center(t, this.msg, 100, 2)
            else t.print("closest " + models.name() + " is on top", 4, 102, ui.C_DARKBLUE, image.font5)
        }
        ui.footer(t, "A: pick      B: back")
    }
}

// =====================================================================
class SendScreen extends Screen {
    ed: EditorScreen
    phase: number      // 0 sending, 1 done, 2 failed
    t0: number
    constructor(ed: EditorScreen) {
        super()
        this.ed = ed
        this.phase = 0
        this.t0 = 0
    }
    enter() {
        if (!link.dev) {
            ui.go(new ConnectScreen(this.ed, new SendScreen(this.ed)))
            return
        }
        this.start()
    }
    start() {
        this.phase = 0
        link.progress = 0
        mleds.show(mleds.UP)
        const img = this.ed.prog.serialize(true)
        control.runInParallel(() => {
            const ok = link.sendProgram(img)
            this.t0 = control.millis()
            if (ok) {
                this.phase = 1
                mleds.show(mleds.CHECK)
                ui.success()
            } else {
                this.phase = 2
                mleds.show(mleds.CROSS)
                ui.error()
            }
        })
    }
    homeOk(): boolean { return this.phase != 0 }
    update() {
        if (this.phase == 1 && control.millis() - this.t0 > 900) ui.go(new RunScreen(this.ed))
    }
    key(k: number) {
        if (this.phase != 2) return
        if (k == K_A) { ui.select(); this.start() }
        else if (k == K_B) ui.toStart()
        else if (k == K_DOWN) { ui.select(); ui.go(new ConnectScreen(this.ed, new SendScreen(this.ed))) }
    }
    draw(t: Image) {
        t.fill(ui.C_BG)
        ui.header(t, "Sending to " + link.devName)
        const x = 10 + Math.idiv(link.progress * 120, 100)
        t.drawTransparentImage(icons.board(), x, 40)
        ui.panel(t, 10, 58, 140, 10, ui.C_SOFT, ui.C_LINE)
        t.fillRect(12, 60, Math.idiv(link.progress * 136, 100), 6, ui.C_ORANGE)
        if (this.phase == 1) ui.center(t, "Done! Your program runs.", 80, 7)
        if (this.phase == 2) {
            ui.center(t, link.lastError, 76, 2)
            if (link.lastError == link.PAIR_AGAIN) {
                ui.center(t, models.name() + " wants its passcode.", 88, ui.C_INK)
                ui.center(t, "Press DOWN to pair.", 98, ui.C_INK)
            } else {
                ui.center(t, "Is the " + models.name() + " switched on", 88, ui.C_INK)
                ui.center(t, "and close by?", 98, ui.C_INK)
            }
            ui.footer(t, "A:retry B:back DOWN:pair")
        } else ui.footer(t, "Keep the " + models.name() + " close...")
    }
}

/** a labelled level bar 0..255 */
function levelBar(t: Image, label: string, v: number, on: boolean, x: number, y: number, c: number) {
    t.print(label, x, y, ui.C_DARKBLUE, image.font5)
    t.fillRect(x, y + 7, 84, 4, ui.C_LINE)
    if (on) t.fillRect(x, y + 7, Math.idiv(v * 84, 255), 4, c)
}

// =====================================================================
// Run screen: live sensor view + ARCADE:BIT buttons go to the program
class RunScreen extends Screen {
    back: Screen
    lastPing: number
    holdA: number
    holdB: number
    stopSent: boolean
    constructor(back: Screen) {
        super()
        this.back = back
        this.lastPing = -10000
        this.holdA = 0
        this.holdB = 0
        this.stopSent = false
    }
    enter() { mleds.show(mleds.PLAY) }
    update() {
        const now = control.millis()
        if (now - this.lastPing > 1500) {
            this.lastPing = now
            link.ping()
        }
        if (controller.A.isPressed()) {
            if (!this.holdA) this.holdA = now
            if (now - this.holdA > 1000 && !this.stopSent) {
                this.stopSent = true
                link.stop()
                ui.back()
            }
        } else { this.holdA = 0; this.stopSent = false }
        if (controller.B.isPressed()) {
            if (!this.holdB) this.holdB = now
            if (now - this.holdB > ui.HOLD_MS) {
                this.holdB = 0
                ui.toStart()
            }
        } else this.holdB = 0
    }
    key(k: number) {
        const map = [tid.F_R_UP, tid.F_R_DOWN, tid.F_R_LEFT, tid.F_R_RIGHT, tid.F_R_A, tid.F_R_B]
        if (k == K_A && link.stState != zproto.ST_RUNNING && link.connected()) {
            link.run()
            ui.select()
            return
        }
        link.remote(map[k])
        ui.click()
    }
    draw(t: Image) {
        t.fill(ui.C_BG)
        const on = link.connected()
        let st = link.needPair ? "pair again!" : "not connected"
        if (on) st = link.stState == zproto.ST_RUNNING ? "running page " + (link.stPage + 1)
            : link.stState == zproto.ST_DRIVING ? "remote" : "stopped (A: run)"
        ui.header(t, link.devName + ": " + st)
        if (!on) t.fillRect(0, 16, 160, 1, 2)

        // sensors
        ui.panel(t, 4, 20, 94, 62, ui.C_SOFT, ui.C_LINE)
        if (models.reka()) {
            // REKA:BIT: the level sensor, the light, and the on/off sensors
            if (link.stLevelPin != 255) levelBar(t, "level P" + link.stLevelPin, link.stLevel, on, 8, 22, ui.C_ORANGE)
            else t.print("no level sensor", 8, 24, ui.C_DARKBLUE, image.font5)
            if (on && link.stLight != 255) levelBar(t, "light", link.stLight, on, 8, 36, 5)
            t.print("on/off", 8, 52, ui.C_DARKBLUE, image.font5)
            let x = 8, n = 0
            for (let p = 0; p <= 16; p++) {
                if (!((link.stInUsed >> p) & 1) || n >= 4) continue
                const lit = on && ((link.stIn >> p) & 1) != 0
                t.fillCircle(x + 3, 66, 3, lit ? 7 : ui.C_LINE)
                t.print("P" + p, x + 8, 63, ui.C_INK, image.font5)
                x += 22
                n++
            }
            if (n == 0) t.print("none", 8, 63, ui.C_INK, image.font5)
        } else {
            levelBar(t, "sound", link.stSound, on, 8, 22, link.stSound > 100 ? 2 : 7)
            levelBar(t, "knob", link.stKnob, on, 8, 36, ui.C_ORANGE)
            if (on && link.stLight != 255) levelBar(t, "light", link.stLight, on, 8, 50, 5)
            const ir = (link.stFlags & zproto.SF_IR) != 0
            t.print("IR", 8, 66, ui.C_DARKBLUE, image.font5)
            t.fillCircle(22, 69, 3, on && ir ? 2 : ui.C_LINE)
            t.print(on ? (ir ? "something there" : "clear") : "--", 30, 66, ui.C_INK, image.font5)
        }

        // controller
        const cx = 128, cy = 48
        const pad = [controller.up.isPressed(), controller.down.isPressed(), controller.left.isPressed(), controller.right.isPressed()]
        t.fillRect(cx - 24, cy - 4, 8, 8, pad[2] ? ui.C_ORANGE : ui.C_INK)
        t.fillRect(cx - 8, cy - 4, 8, 8, pad[3] ? ui.C_ORANGE : ui.C_INK)
        t.fillRect(cx - 16, cy - 12, 8, 8, pad[0] ? ui.C_ORANGE : ui.C_INK)
        t.fillRect(cx - 16, cy + 4, 8, 8, pad[1] ? ui.C_ORANGE : ui.C_INK)
        t.fillCircle(cx + 8, cy + 6, 5, controller.A.isPressed() ? ui.C_ORANGE : 2)
        t.fillCircle(cx + 20, cy - 4, 5, controller.B.isPressed() ? ui.C_ORANGE : 7)
        t.print("A", cx + 6, cy + 2, 1, image.font5)
        t.print("B", cx + 18, cy - 8, 1, image.font5)

        if (link.needPair && !on) {
            t.print(models.name() + " wants passcode:", 4, 86, 2, image.font8)
            t.print("Home > Pair, pick it again", 4, 96, ui.C_DARKBLUE, image.font8)
        } else if (on && !(link.stFlags & zproto.SF_BOARD)) {
            t.print("No " + models.name() + " board found!", 4, 86, 2, image.font8)
            t.print("Is the micro:bit in it?", 4, 96, ui.C_DARKBLUE, image.font8)
        } else if (on && !(link.stFlags & zproto.SF_POWER)) {
            t.print(models.name() + " power is OFF:", 4, 86, 2, image.font8)
            t.print("motors+servos need it on", 4, 96, ui.C_DARKBLUE, image.font8)
        } else {
            t.print("Buttons go to your program", 4, 86, ui.C_INK, image.font8)
            t.print("(ARCADE:BIT button tiles)", 4, 96, ui.C_DARKBLUE, image.font8)
        }
        if (this.holdA) t.fillRect(0, screen.height - 13, Math.min(160, Math.idiv((control.millis() - this.holdA) * 160, 1000)), 2, 2)
        ui.footer(t, "hold A: stop  hold B: exit")
    }
}

// =====================================================================
// Remote control: the D-pad runs motors M1 and M2 straight away
class DriveScreen extends Screen {
    back: Screen
    lights: boolean
    lastSend: number
    bDown: number
    constructor(back: Screen) {
        super()
        this.back = back
        this.lights = false
        this.lastSend = 0
        this.bDown = 0
    }
    enter() {
        if (!link.dev) {
            ui.go(new ConnectScreen(this.back, new DriveScreen(this.back)))
            return
        }
        mleds.show(mleds.BOARD)
    }
    leave() {
        link.drive(0, 0, 0)
        link.drive(0, 0, 0)
    }
    update() {
        const now = control.millis()
        const up = controller.up.isPressed(), dn = controller.down.isPressed()
        const lf = controller.left.isPressed(), rt = controller.right.isPressed()
        const S = 110, T = 75
        let l = 0, r = 0
        if (up || dn) {
            const s = up ? S : -S
            l = s; r = s
            if (lf) l = Math.idiv(s, 3)
            if (rt) r = Math.idiv(s, 3)
        } else if (lf) { l = -T; r = T }
        else if (rt) { l = T; r = -T }
        // B: short press = traffic lights, hold = leave
        if (controller.B.isPressed()) {
            if (!this.bDown) this.bDown = now
            if (now - this.bDown > ui.HOLD_MS) {
                this.bDown = 0
                ui.toStart()
                return
            }
        } else if (this.bDown) {
            this.bDown = 0
            this.lights = !this.lights
            ui.click()
        }
        if (now - this.lastSend > 100) {
            this.lastSend = now
            let f = 0
            if (this.lights) f |= zproto.DF_LIGHTS
            if (controller.A.isPressed()) f |= zproto.DF_HORN
            link.drive(l, r, f)
        }
    }
    draw(t: Image) {
        t.fill(ui.C_BG)
        const on = link.connected()
        ui.header(t, "Remote " + link.devName + (on ? "" : link.needPair ? " (pair again)" : " (no signal)"))
        if (!on && link.needPair) t.print("Home > Pair: passcode", 4, 98, 2, image.font8)
        if (!on) t.fillRect(0, 16, 160, 1, 2)
        const cx = 56, cy = 64
        // arrows light up while pressed
        const hl = [controller.up.isPressed(), controller.down.isPressed(), controller.left.isPressed(), controller.right.isPressed()]
        const pos = [[cx - 8, cy - 30], [cx - 8, cy + 14], [cx - 30, cy - 8], [cx + 14, cy - 8]]
        const ids = [tid.F_R_UP, tid.F_R_DOWN, tid.F_R_LEFT, tid.F_R_RIGHT]
        for (let i = 0; i < 4; i++) {
            t.drawTransparentImage(icons.tile(ids[i], hl[i] ? tiles.K_TRASH : tiles.K_ACT), pos[i][0], pos[i][1])
        }
        t.drawTransparentImage(icons.board(), cx - 8, cy - 7)
        t.print("M1 + M2", 96, 26, ui.C_DARKBLUE, image.font8)
        t.print("lights " + (this.lights ? "ON" : "off"), 96, 42, this.lights ? ui.C_ORANGE : ui.C_INK, image.font8)
        t.print("A: beep", 96, 56, ui.C_INK, image.font8)
        if (on && !(link.stFlags & zproto.SF_POWER)) {
            t.print("power", 96, 72, 2, image.font8)
            t.print("is OFF!", 96, 82, 2, image.font8)
        }
        ui.footer(t, "B: lights   hold B: exit")
    }
}

// =====================================================================
// Save to laptop: the program goes over the USB cable to the
// EduCode-Save page, which turns it into an EDU:BIT .hex file.
//   EDUCODE:1:<program no>:<image hex>:<checksum>:<program name>
class SaveScreen extends Screen {
    back: Screen
    sel: number
    sending: boolean
    saved: boolean
    lastSend: number
    line: string
    heard: string
    counts: number[]
    constructor(back: Screen) {
        super()
        this.back = back
        this.sel = store.lastSlot()
        this.sending = false
        this.saved = false
        this.lastSend = 0
        this.line = ""
        this.heard = ""
        this.counts = []
        for (let i = 0; i < store.SLOTS; i++) this.counts.push(store.load(i).ruleCount())
    }
    enter() {
        mleds.show(mleds.UP)
        serial.setTxBufferSize(250)
        serial.setRxBufferSize(64)
    }
    start() {
        const prog = store.load(this.sel)
        const img = prog.serialize(true)
        let sum = 0
        for (let i = 0; i < img.length; i++) sum = (sum + img[i]) & 0xffff
        this.line = "EDUCODE:1:" + (this.sel + 1) + ":" + img.toHex() + ":" + sum + ":" + store.clean(store.name(this.sel)) + "\n"
        this.sending = true
        this.saved = false
        this.heard = ""
        this.lastSend = 0
    }
    update() {
        if (!this.sending) return
        // the laptop page answers EDUCODE-OK when the file is saved
        const got = serial.readString()
        if (got && got.length) {
            this.heard = (this.heard + got).substr(-40)
            if (this.heard.indexOf("EDUCODE-OK") >= 0) {
                this.sending = false
                this.saved = true
                mleds.show(mleds.CHECK)
                ui.success()
                return
            }
        }
        const now = control.millis()
        if (now - this.lastSend > 1000) {
            this.lastSend = now
            const s = this.line
            control.runInParallel(function () {
                // small pieces so the serial buffer never overflows
                for (let i = 0; i < s.length; i += 200) {
                    serial.writeString(s.substr(i, 200))
                    pause(25)
                }
            })
        }
    }
    key(k: number) {
        if (this.sending || this.saved) {
            if (k == K_B) {
                ui.back()
                this.sending = false
                this.saved = false
                mleds.show(mleds.UP)
            }
            return
        }
        this.sel = listKey(k, this.sel, store.SLOTS)
        if (k == K_B) ui.toStart()
        else if (k == K_A) {
            if (this.counts[this.sel] == 0) { ui.error(); return }
            ui.select()
            this.start()
        }
    }
    draw(t: Image) {
        t.fill(ui.C_BG)
        ui.header(t, "Save to laptop")
        if (this.saved) {
            ui.center(t, "Saved!", 34, 7)
            printLines(t, ["The EDU:BIT file is in the", "laptop's Downloads folder.", "Drag it onto the EDU:BIT", "micro:bit's MICROBIT drive", "to give it this program."], 4, 50, 10, 5, ui.C_INK)
            ui.footer(t, "B: back")
            return
        }
        if (this.sending) {
            const dots = "...".substr(0, (control.millis() >> 9) % 4)
            ui.center(t, "Sending " + store.name(this.sel) + dots, 23, ui.C_BLUE)
            printLines(t, ["1. Connect the ARCADE:BIT", "   micro:bit to the laptop", "   with a USB cable.", "2. Open EduCode-Save.html", "   in Chrome or Edge.", "3. Click Connect, pick the", "   micro:bit."], 4, 36, 10, 7, ui.C_INK)
            ui.footer(t, "B: stop")
            return
        }
        drawPrograms(t, this.sel, 24, 16, this.counts)
        printLines(t, ui.wrap("Makes an EDU:BIT .hex file of this program on the laptop.", 25), 6, 74, 9, 3, ui.C_DARKBLUE)
        ui.footer(t, "A: save      B: back")
    }
}

// =====================================================================
// Help: a list of topics, each one a few pages long
const HELP_TOPICS = [
    "Getting started",
    "Pair your EDU:BIT",
    "Write rules",
    "WHEN tiles",
    "DO tiles",
    "The knob tile",
    "REKA:BIT and ports",
    "Pages and timing",
    "Basic and Advanced",
    "Send and run",
    "Remote control",
    "Samples and programs",
    "Save to laptop",
    "EDU:BIT buttons",
    "Trouble?"
]
// "|" starts a new paragraph
const HELP_TEXT = [
    "EDU:CODE lets you program the Cytron EDU:BIT with picture tiles, no laptop needed.|Your teacher flashes EduCode-EDUBIT.hex onto the EDU:BIT's micro:bit V2 once.|Then: 1. pair your EDU:BIT, 2. write rules, 3. press GO.|Press B on any screen to go back to the title screen.",
    "Home > Pair. Switch the EDU:BIT on. Its micro:bit scrolls its name, for example zuvov.|Wait for the list, then pick that name with A. The closest one is on top.|The EDU:BIT beeps and shows a passcode on its LEDs, one number at a time. Type the 4 numbers: up/down changes a number, A goes to the next.|The ARCADE:BIT remembers it. Press B on the EDU:BIT to see its name again.",
    "Home > Code my EDU:BIT > a program. RIGHT on a program gives it a name.|Each row is a rule: WHEN something happens (purple tiles), DO something (blue tiles).|D-pad moves. A on an empty square adds a tile. A on a tile changes it, or removes it with the bin. The number at the left opens: insert, delete, move, copy.|B saves your work and goes back to the title screen. In a tile list or menu, B closes it first.",
    "page starts: once when the page begins.|button A/B, logo, shake: the EDU:BIT's micro:bit.|sound sensor: loud (a clap) or quiet for 1 second.|IR sensor: something in front, or nothing.|knob: low, middle or high (empty: knob turned).|light: dark or bright. timer: every 1/4s, 1s, 5s.|ARCADE:BIT button: from the Run screen. radio number: from another micro:bit.|Empty WHEN = always.",
    "traffic light: red, yellow, green. Colours only: just those are on. Add on, off or toggle to change only them.|RGB pixels: 1 to 4 colours, rainbow, or rotate.|show picture: draw on the 5x5 LEDs. LED meter: sound, knob or light as a bar.|play sound: up to 3.|motor forward/backward, stop: M1, M2 or both. Add speed 1-5 and time (times add up).|servo: S1, S2, S3 or all 3, and an angle.|send radio number, switch page.",
    "The knob tile uses the Potentio Bit as the number:|motor: the knob sets the speed.|servo: the knob sets the angle.|RGB pixels: the knob sets how bright they are.|LED meter: shows the knob.|Put it in a rule with an empty WHEN (always), and the EDU:BIT follows the knob all the time.",
    "Home > Board picks EDU:BIT or REKA:BIT. The tiles change to match the board.|REKA:BIT Grove ports: P0:P1, P1:P9, P2:P12, P13:P14, P15:P16. Add a port tile to say where a part is plugged in. No port tile: P0:P1.|Level sensor (soil, light, knob...): above or below 25, 50 or 75%. With no level tile it fires when the level changes. 'use the level' makes a motor, servo, RGB or meter follow it.|On/off sensor (button, PIR, touch): on or off.|Output on a port (LED, relay, fan): on, off, toggle or blink, with a time if you like. The buzzer tile plays sounds on a port. A servo goes on S1-S4 or on a port.|Advanced mode adds 'my pin' (any pin) and 'my level' (any %).",
    "A program has 5 pages. Page 1 runs first. The switch page tile jumps to another page.|The EDU:BIT checks every rule 50 times a second, top to bottom.|Empty WHEN fires all the time. Sound, IR, knob and light fire once when they change. Buttons, timers and page starts fire once.|A motor with a time finishes its time first.",
    "Home > Mode. Basic: tiles with set numbers, like speed 1-5, 1 second, 90 degrees.|Advanced adds tiles where you type your own number: motor power 0-100%, a time from 0.1 to 25 seconds, a servo angle 0-180, and on the REKA:BIT any pin and any level %.|Pick the 123 tile, then up/down changes the number by 1, left/right by 10. A: OK.",
    "Press GO in the top bar. The program goes to your paired EDU:BIT by radio and starts.|The Run screen shows the sound, knob, light and IR sensors. The ARCADE:BIT buttons go to your ARCADE:BIT button rules.|Hold A to stop. Hold B to go back to the title screen. The stop button in the top bar stops it too.",
    "Home > Remote control. The D-pad runs motors M1 and M2: up both forward, down both backward, left and right turn.|B: lights on/off (REKA:BIT: RGB). A: beep.|Hold B to go back to the title screen.|The EDU:BIT power switch must be on for the motors.",
    "You have 3 programs. Home > Code my EDU:BIT picks one. Press RIGHT there to rename it.|Home > Samples shows ready-made programs, like the EDU:BIT demo. Pick one, then choose which program to replace.|Programs are saved in the ARCADE:BIT, even when it is off.",
    "Home > Save to laptop. Pick a program.|Connect the ARCADE:BIT's micro:bit to the laptop with a USB cable. On the laptop open EduCode-Save.html in Chrome or Edge and click Connect.|A .hex file goes to the laptop's Downloads folder. Drag it onto an EDU:BIT micro:bit's MICROBIT drive: it gets EDU:CODE and your program.",
    "E on the EDU:BIT: no program yet. Arrow: a program is ready.|A: run the program. A+B: stop. B: show its name.|The EDU:BIT keeps its last program when switched off.",
    "EDU:BIT not found: switch it on, stand close, check the batteries.|EDU:BIT wants its passcode, or no answer: pair again.|Motors and servos do nothing: switch the EDU:BIT power on.|Motor turns the wrong way: swap its two wires.|Save to laptop does nothing: use Chrome or Edge and a data USB cable."
]

class HelpScreen extends Screen {
    back: Screen
    sel: number
    top: number
    topic: number      // -1 = topic list
    page: number
    lines: string[]
    constructor(back: Screen) {
        super()
        this.back = back
        this.sel = 0
        this.top = 0
        this.topic = -1
        this.page = 0
        this.lines = []
    }
    static PER_PAGE() { return Math.idiv(screen.height - 10 - 22, 10) }
    open(i: number) {
        this.topic = i
        this.page = 0
        this.lines = []
        const paras = HELP_TEXT[i].split("|")
        for (let p = 0; p < paras.length; p++) {
            const w = ui.wrap(paras[p], 26)
            for (let j = 0; j < w.length; j++) this.lines.push(w[j])
            if (p < paras.length - 1) this.lines.push("")
        }
    }
    pages(): number {
        return Math.max(1, Math.idiv(this.lines.length + HelpScreen.PER_PAGE() - 1, HelpScreen.PER_PAGE()))
    }
    key(k: number) {
        if (this.topic < 0) {
            this.sel = listKey(k, this.sel, HELP_TOPICS.length)
            const vis = 7
            if (this.sel < this.top) this.top = this.sel
            if (this.sel >= this.top + vis) this.top = this.sel - vis + 1
            if (k == K_A) { ui.select(); this.open(this.sel) }
            else if (k == K_B) ui.toStart()
            return
        }
        if (k == K_LEFT || k == K_UP) { if (this.page > 0) { this.page--; ui.click() } }
        else if (k == K_RIGHT || k == K_DOWN || k == K_A) {
            if (this.page < this.pages() - 1) { this.page++; ui.click() }
            else if (k == K_A) { ui.back(); this.topic = -1 }
        } else if (k == K_B) { ui.back(); this.topic = -1 }
    }
    draw(t: Image) {
        t.fill(ui.C_BG)
        if (this.topic < 0) {
            ui.header(t, "Help: topics")
            const vis = 7
            for (let i = 0; i < vis && this.top + i < HELP_TOPICS.length; i++) {
                const n = this.top + i
                ui.listItem(t, (n + 1) + ". " + HELP_TOPICS[n], 4, 22 + i * 12, 152, n == this.sel)
            }
            if (this.top > 0) t.fillRect(154, 20, 3, 2, ui.C_ORANGE)
            if (this.top + vis < HELP_TOPICS.length) t.fillRect(154, 22 + vis * 12 - 4, 3, 2, ui.C_ORANGE)
            ui.footer(t, "A: read      B: back")
            return
        }
        const np = this.pages()
        ui.header(t, HELP_TOPICS[this.topic] + (np > 1 ? " " + (this.page + 1) + "/" + np : ""))
        const per = HelpScreen.PER_PAGE()
        for (let i = 0; i < per; i++) {
            const n = this.page * per + i
            if (n >= this.lines.length) break
            t.print(this.lines[n], 2, 22 + i * 10, ui.C_INK, image.font8)
        }
        ui.footer(t, np > 1 ? "< > pages   B: topics" : "B: topics")
    }
}
