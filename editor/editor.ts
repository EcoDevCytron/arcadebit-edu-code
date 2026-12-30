// ============================================================
//  EDU:CODE - the rule editor
//
//   [home][1][2][3][4][5]          [GO][stop]   <- toolbar
//   1 | WHEN tiles (up to 3) > DO tiles (up to 5)
//   2 | ...
//   + | (new rule)
//  ----------------------------------------------
//   tooltip: name of the tile under the cursor
//
//  D-pad moves, A picks / changes a tile, B goes back.
// ============================================================

const B_HOME = 0
const B_PAGE = 1
const B_SEND = 2
const B_STOP = 3
const B_HANDLE = 4
const B_WHEN = 5
const B_DO = 6
const B_LEDS = 7

const WX = 9        // first WHEN tile
const DX = 69       // first DO tile
const ROW_Y = 18
const ROW_H = 19

function visRows(): number {
    return Math.idiv(screen.height - 10 - ROW_Y, ROW_H)
}

class Btn {
    kind: number
    idx: number
    x: number
    w: number
    constructor(kind: number, idx: number, x: number, w: number) {
        this.kind = kind
        this.idx = idx
        this.x = x
        this.w = w
    }
}

class EditorScreen extends Screen {
    prog: Program
    slot: number
    page: number
    row: number
    col: number
    scroll: number
    dirty: boolean
    lastEdit: number
    toast: string
    toastUntil: number

    // tile picker
    pick: number[]
    pickIdx: number
    pickWhen: boolean
    pickSlot: number

    // LED drawing grid
    ledRule: ERule
    ledBits: number
    ledX: number
    ledY: number

    // rule menu
    menu: string[]
    menuIdx: number

    // "my number" dialog (Advanced mode): which tile, and its number
    numId: number
    numVal: number
    numPins: number[]     // "my pin": the pins to step through

    constructor(slot: number) {
        super()
        this.slot = slot
        this.prog = store.load(slot)
        this.page = 0
        this.row = 0
        this.col = 1
        this.scroll = 0
        this.dirty = false
        this.lastEdit = 0
        this.toast = ""
        this.toastUntil = 0
        this.pick = null
        this.ledRule = null
        this.menu = null
        this.numId = -1
        this.numVal = 0
        this.numPins = null
    }

    enter() {
        mleds.show(mleds.E)
    }

    /** B to the title screen: a drawing in the LED grid is kept (as B does there), then everything is saved */
    beforeHome() {
        if (this.ledRule) {
            this.ledRule.leds = this.ledBits
            this.ledRule = null
            this.dirty = true
        }
        this.save()
    }

    save() {
        if (this.dirty) {
            store.save(this.slot, this.prog)
            this.dirty = false
        }
    }

    say(s: string) {
        this.toast = s
        this.toastUntil = control.millis() + 1800
    }

    rules(): ERule[] {
        return this.prog.pages[this.page]
    }

    rowCount(): number {
        const n = this.rules().length
        return n < tid.MAX_RULES ? n + 1 : n
    }

    ruleAt(ri: number): ERule {
        const rs = this.rules()
        return ri < rs.length ? rs[ri] : null
    }

    buttons(row: number): Btn[] {
        const out: Btn[] = []
        if (row < 0) {
            out.push(new Btn(B_HOME, 0, 2, 14))
            for (let i = 0; i < tid.NUM_PAGES; i++) out.push(new Btn(B_PAGE, i, 21 + i * 15, 13))
            out.push(new Btn(B_SEND, 0, 106, 28))
            out.push(new Btn(B_STOP, 0, 139, 18))
            return out
        }
        const r = this.ruleAt(row)
        const when = r ? r.when : []
        const doo = r ? r.doo : []
        out.push(new Btn(B_HANDLE, 0, 0, 7))
        for (let i = 0; i < when.length; i++) out.push(new Btn(B_WHEN, i, WX + i * 17, 16))
        if (tiles.canAppend(when, true)) out.push(new Btn(B_WHEN, when.length, WX + when.length * 17, 16))
        for (let i = 0; i < doo.length; i++) {
            out.push(new Btn(B_DO, i, DX + i * 17, 16))
            if (i == 0 && doo[0] == tid.A_SHOW) out.push(new Btn(B_LEDS, 0, DX + 17, 16))
        }
        if (doo.length == 0 || (doo[0] != tid.A_SHOW && tiles.canAppend(doo, false)))
            out.push(new Btn(B_DO, doo.length, DX + doo.length * 17, 16))
        return out
    }

    focused(): Btn {
        const bs = this.buttons(this.row)
        if (this.col >= bs.length) this.col = bs.length - 1
        if (this.col < 0) this.col = 0
        return bs[this.col]
    }

    rowY(row: number): number {
        return row < 0 ? 2 : ROW_Y + (row - this.scroll) * ROW_H
    }

    moveRow(d: number) {
        const cur = this.focused()
        const cx = cur.x + (cur.w >> 1)
        const nr = this.row + d
        if (nr < -1 || nr >= this.rowCount()) return
        this.row = nr
        const bs = this.buttons(nr)
        let best = 0
        let bestD = 9999
        for (let i = 0; i < bs.length; i++) {
            const dd = Math.abs(bs[i].x + (bs[i].w >> 1) - cx)
            if (dd < bestD) { bestD = dd; best = i }
        }
        this.col = best
        if (nr >= 0) {
            if (nr < this.scroll) this.scroll = nr
            if (nr >= this.scroll + visRows()) this.scroll = nr - visRows() + 1
        }
        ui.click()
    }

    // ---------------- input ----------------
    key(k: number) {
        if (this.pick) { this.pickKey(k); return }
        if (this.ledRule) { this.ledKey(k); return }
        if (this.menu) { this.menuKey(k); return }
        if (this.numId >= 0) { this.numKey(k); return }
        if (k == K_UP) this.moveRow(-1)
        else if (k == K_DOWN) this.moveRow(1)
        else if (k == K_LEFT) {
            if (this.col > 0) { this.col--; ui.click() }
        } else if (k == K_RIGHT) {
            if (this.col < this.buttons(this.row).length - 1) { this.col++; ui.click() }
        } else if (k == K_B) ui.toStart()   // saves first (beforeHome)
        else if (k == K_A) this.activate(this.focused())
    }

    activate(b: Btn) {
        switch (b.kind) {
            case B_HOME:
                ui.back()
                this.save()
                ui.go(new HomeScreen())
                return
            case B_PAGE:
                ui.select()
                this.page = b.idx
                this.scroll = 0
                return
            case B_SEND:
                ui.select()
                this.save()
                ui.go(new SendScreen(this))
                return
            case B_STOP:
                if (!link.dev) { ui.error(); this.say("Pair a board first"); return }
                link.stop()
                ui.select()
                this.say("Stop sent to " + link.devName)
                return
            case B_HANDLE:
                if (!this.ruleAt(this.row)) { ui.error(); return }
                ui.select()
                this.menu = ["Insert rule above", "Delete rule", "Move rule up", "Move rule down", "Copy rule below"]
                this.menuIdx = 0
                return
            case B_LEDS: {
                const r = this.ruleAt(this.row)
                ui.select()
                this.ledRule = r
                this.ledBits = r.leds
                this.ledX = 2
                this.ledY = 2
                return
            }
            case B_WHEN:
            case B_DO: {
                const r = this.ruleAt(this.row)
                const isWhen = b.kind == B_WHEN
                const list = r ? (isWhen ? r.when : r.doo) : []
                ui.select()
                tiles.whenHead = r && r.when.length > 0 ? r.when[0] : 0
                this.pick = tiles.choices(list, b.idx, isWhen)
                this.pickWhen = isWhen
                this.pickSlot = b.idx
                this.pickIdx = 0
                if (b.idx < list.length) {
                    const at = this.pick.indexOf(tid.base(list[b.idx]))
                    if (at >= 0) this.pickIdx = at
                }
                return
            }
        }
    }

    // ---------------- tile picker ----------------
    pickCols() {
        return Math.min(8, this.pick.length)
    }

    pickKey(k: number) {
        const cols = this.pickCols()
        const n = this.pick.length
        if (k == K_LEFT && this.pickIdx > 0) { this.pickIdx--; ui.click() }
        else if (k == K_RIGHT && this.pickIdx < n - 1) { this.pickIdx++; ui.click() }
        else if (k == K_UP && this.pickIdx - cols >= 0) { this.pickIdx -= cols; ui.click() }
        else if (k == K_DOWN && this.pickIdx + cols < n) { this.pickIdx += cols; ui.click() }
        else if (k == K_DOWN && Math.idiv(this.pickIdx, cols) < Math.idiv(n - 1, cols)) { this.pickIdx = n - 1; ui.click() }
        else if (k == K_B) { this.pick = null; ui.back() }
        else if (k == K_A) {
            const id = this.pick[this.pickIdx]
            this.pick = null
            if (tid.hasValue(id)) this.openNumber(id)
            else this.applyPick(id)
        }
    }

    applyPick(id: number) {
        const rs = this.rules()
        let r = this.ruleAt(this.row)
        if (!r) {
            if (id == tiles.TRASH) return
            r = new ERule([], [], 0)
            rs.push(r)
        }
        const list = this.pickWhen ? r.when : r.doo
        const slot = this.pickSlot
        const wasShow = r.doo.length > 0 && r.doo[0] == tid.A_SHOW
        let added = false
        if (id == tiles.TRASH) {
            if (slot == 0) { while (list.length > 0) list.pop() }
            else list.removeAt(slot)
            if (slot == 0 && this.pickWhen) { tiles.whenHead = 0; tiles.cleanup(r.doo) }
            ui.back()
        } else {
            if (slot < list.length) {
                list[slot] = id
                if (slot == 0) tiles.cleanup(list)
                if (slot == 0 && this.pickWhen) {
                    // a new sensor: DO tiles that needed the old one ("use the level") go
                    tiles.whenHead = id
                    tiles.cleanup(r.doo)
                }
            } else {
                list.push(id)
                added = true
            }
            ui.select()
        }
        this.dirty = true
        this.lastEdit = control.millis()

        if (r.isEmpty()) {
            rs.removeElement(r)
            this.col = 1
            return
        }
        const isShow = r.doo.length > 0 && r.doo[0] == tid.A_SHOW
        if (isShow && !wasShow) {
            // new picture: start from a heart and open the drawing grid straight away
            r.leds = samples.pic(".#.#." + "#####" + "#####" + ".###." + "..#..")
            this.ledRule = r
            this.ledBits = r.leds
            this.ledX = 2
            this.ledY = 2
        }
        // put the cursor on the next empty slot after adding a tile
        const kind = this.pickWhen ? B_WHEN : B_DO
        const bs = this.buttons(this.row)
        for (let i = 0; i < bs.length; i++) {
            if (bs[i].kind == kind && bs[i].idx == slot) {
                this.col = (added && i + 1 < bs.length) ? i + 1 : i
                if (isShow && kind == B_DO && slot == 0) this.col = i + 1
                return
            }
        }
        this.col = Math.min(this.col, bs.length - 1)
    }

    // ---------------- "my number" dialog ----------------
    openNumber(id: number) {
        ui.select()
        this.numId = id
        this.numVal = tid.defaultValue(id)
        this.numPins = null
        // changing a number tile: start from its number
        const r = this.ruleAt(this.row)
        const list = r ? (this.pickWhen ? r.when : r.doo) : []
        if (this.pickSlot < list.length && tid.base(list[this.pickSlot]) == id) this.numVal = tid.valueOf(list[this.pickSlot])
        if (id == tid.M_PIN) {
            // a pin: step through the pins this tile may use
            this.numPins = tiles.pinsFor(list.length > 0 ? list[0] : 0)
            if (this.numPins.indexOf(this.numVal) < 0) this.numVal = this.numPins[0]
        }
    }

    numKey(k: number) {
        if (this.numPins) {
            const at = this.numPins.indexOf(this.numVal)
            let ni = at
            if (k == K_UP || k == K_RIGHT) ni = Math.min(this.numPins.length - 1, at + 1)
            else if (k == K_DOWN || k == K_LEFT) ni = Math.max(0, at - 1)
            else if (k == K_B) { this.numId = -1; ui.back(); return }
            else if (k == K_A) {
                const id = tid.withValue(this.numId, this.numVal)
                this.numId = -1
                this.applyPick(id)
                return
            }
            if (ni != at) { this.numVal = this.numPins[ni]; ui.click() }
            return
        }
        const lo = tid.minValue(this.numId), hi = tid.maxValue(this.numId)
        let v = this.numVal
        if (k == K_UP) v++
        else if (k == K_DOWN) v--
        else if (k == K_RIGHT) v += 10
        else if (k == K_LEFT) v -= 10
        else if (k == K_B) { this.numId = -1; ui.back(); return }
        else if (k == K_A) {
            const id = tid.withValue(this.numId, this.numVal)
            this.numId = -1
            this.applyPick(id)
            return
        }
        v = Math.max(lo, Math.min(hi, v))
        if (v != this.numVal) { this.numVal = v; ui.click() }
    }

    numText(): string {
        if (this.numId == tid.M_POWER || this.numId == tid.M_ABOVE || this.numId == tid.M_BELOW) return this.numVal + " %"
        if (this.numId == tid.M_PIN) return "P" + this.numVal
        if (this.numId == tid.M_TIME) return tiles.tenths(this.numVal) + " s"
        return this.numVal + " deg"
    }

    drawNumber(t: Image) {
        const x0 = 18, y0 = 28, w = 124, h = 64
        ui.panel(t, x0, y0, w, h, 1, ui.C_BLUE)
        const title = this.numId == tid.M_POWER ? "Motor power" : this.numId == tid.M_TIME ? "Time"
            : this.numId == tid.M_ABOVE ? "Level above" : this.numId == tid.M_BELOW ? "Level below"
            : this.numId == tid.M_PIN ? "Pin" : "Servo angle"
        t.print(title, x0 + 6, y0 + 4, ui.C_BLUE, image.font8)
        t.drawTransparentImage(icons.any(tid.withValue(this.numId, this.numVal), this.pickWhen ? tiles.K_FILTER : tiles.K_MOD), x0 + w - 22, y0 + 4)
        const s = this.numText()
        t.print(s, 80 - s.length * 6, y0 + 20, ui.C_INK, ui.BIG)
        // where the number sits between its smallest and biggest value
        let lo = tid.minValue(this.numId), hi = tid.maxValue(this.numId), at = this.numVal
        if (this.numPins) { lo = 0; hi = Math.max(1, this.numPins.length - 1); at = this.numPins.indexOf(this.numVal) }
        t.fillRect(x0 + 8, y0 + 41, w - 16, 3, ui.C_LINE)
        t.fillRect(x0 + 8, y0 + 41, Math.idiv((at - lo) * (w - 16), hi - lo), 3, ui.C_ORANGE)
        const hint = this.numPins ? "up/dn: next pin" : this.numId == tid.M_TIME ? "up/dn 0.1s  l/r 1s" : "up/dn 1   l/r 10"
        t.print(hint, 80 - hint.length * 3, y0 + 50, ui.C_DARKBLUE, image.font8)
    }

    // ---------------- LED drawing grid ----------------
    ledKey(k: number) {
        if (k == K_LEFT && this.ledX > 0) { this.ledX--; ui.click() }
        else if (k == K_RIGHT && this.ledX < 4) { this.ledX++; ui.click() }
        else if (k == K_UP && this.ledY > 0) { this.ledY--; ui.click() }
        else if (k == K_DOWN && this.ledY < 4) { this.ledY++; ui.click() }
        else if (k == K_A) {
            this.ledBits ^= (1 << (this.ledY * 5 + this.ledX))
            ui.select()
        } else if (k == K_B) {
            this.ledRule.leds = this.ledBits
            this.ledRule = null
            this.dirty = true
            this.lastEdit = control.millis()
            ui.back()
        }
    }

    // ---------------- rule menu ----------------
    menuKey(k: number) {
        if (k == K_UP && this.menuIdx > 0) { this.menuIdx--; ui.click() }
        else if (k == K_DOWN && this.menuIdx < this.menu.length - 1) { this.menuIdx++; ui.click() }
        else if (k == K_B) { this.menu = null; ui.back() }
        else if (k == K_A) {
            const rs = this.rules()
            const i = this.row
            const r = rs[i]
            const full = rs.length >= tid.MAX_RULES
            this.menu = null
            if (this.menuIdx == 0) {
                if (full) { ui.error(); this.say("Page is full (12 rules)"); return }
                rs.insertAt(i, new ERule([], [], 0))
            } else if (this.menuIdx == 1) {
                rs.removeAt(i)
            } else if (this.menuIdx == 2) {
                if (i == 0) { ui.error(); return }
                rs[i] = rs[i - 1]
                rs[i - 1] = r
                this.moveRow(-1)
            } else if (this.menuIdx == 3) {
                if (i >= rs.length - 1) { ui.error(); return }
                rs[i] = rs[i + 1]
                rs[i + 1] = r
                this.moveRow(1)
            } else {
                if (full) { ui.error(); this.say("Page is full (12 rules)"); return }
                rs.insertAt(i + 1, new ERule(r.when.slice(0), r.doo.slice(0), r.leds))
            }
            this.dirty = true
            this.lastEdit = control.millis()
            ui.select()
        }
    }

    update() {
        if (this.dirty && control.millis() - this.lastEdit > 20000) this.save()
    }

    // ---------------- drawing ----------------
    tooltip(): string {
        if (this.pick) return tiles.pickName(this.pick[this.pickIdx])
        if (this.numId >= 0) return "A: OK   B: cancel"
        if (this.ledRule) return "A: LED on/off   B: done"
        if (this.menu) return "A: choose   B: cancel"
        if (control.millis() < this.toastUntil) return this.toast
        const b = this.focused()
        const r = this.row >= 0 ? this.ruleAt(this.row) : null
        switch (b.kind) {
            case B_HOME: return "home (saves your program)"
            case B_PAGE: return "page " + (b.idx + 1)
            case B_SEND: return "send to " + ui.devLabel() + " & run"
            case B_STOP: return "stop the " + models.name()
            case B_HANDLE: return r ? "rule " + (this.row + 1) + ": A for options" : "new rule"
            case B_LEDS: return "picture: A to draw it"
            case B_WHEN:
                if (r && b.idx < r.when.length) return "WHEN " + tiles.name(r.when[b.idx])
                return b.idx == 0 ? "WHEN (empty = always)" : "add a filter"
            case B_DO:
                if (r && b.idx < r.doo.length) return "DO " + tiles.name(r.doo[b.idx])
                return b.idx == 0 ? "DO: pick an action" : "add a modifier"
        }
        return ""
    }

    drawSlot(t: Image, x: number, y: number) {
        for (let i = 0; i < 16; i += 2) {
            t.setPixel(x + i, y, 11); t.setPixel(x + i, y + 15, 11)
            t.setPixel(x, y + i, 11); t.setPixel(x + 15, y + i, 11)
        }
        t.fillRect(x + 7, y + 4, 2, 8, 11)
        t.fillRect(x + 4, y + 7, 8, 2, 11)
    }

    draw(t: Image) {
        t.fill(ui.C_BG)
        // toolbar
        t.fillRect(0, 0, 160, 16, ui.C_BLUE)
        t.fillRect(0, 16, 160, 1, ui.C_ORANGE)
        t.drawTransparentImage(icons.HOME, 3, 3)
        for (let i = 0; i < tid.NUM_PAGES; i++) {
            const x = 21 + i * 15
            ui.panel(t, x, 2, 13, 12, i == this.page ? ui.C_ORANGE : ui.C_DARKBLUE, -1)
            t.print("" + (i + 1), x + 4, 4, 1, image.font8)
            if (this.prog.pages[i].length > 0 && i != this.page) t.fillRect(x + 5, 12, 3, 1, 5)
        }
        ui.panel(t, 106, 2, 28, 12, 7, -1)
        for (let i = 0; i < 4; i++) t.drawLine(110 + i, 4 + i, 110 + i, 11 - i, 1)
        t.print("GO", 117, 4, 1, image.font8)
        ui.panel(t, 139, 2, 18, 12, 2, -1)
        t.fillRect(145, 5, 6, 6, 1)

        // rules
        const n = this.rowCount()
        for (let v = 0; v < visRows(); v++) {
            const ri = this.scroll + v
            if (ri >= n) break
            const y = ROW_Y + v * ROW_H
            const r = this.ruleAt(ri)
            ui.panel(t, 8, y - 1, 151, 18, r ? ui.C_SOFT : ui.C_BG, ui.C_LINE)
            if (r) icons.mini(t, "" + (ri + 1), ri + 1 >= 10 ? 0 : 2, y + 6, ui.C_INK)
            else icons.mini(t, "+", 2, y + 6, ui.C_BLUE)
            // arrow between WHEN and DO
            for (let i = 0; i < 4; i++) t.drawLine(61 + i, y + 4 + i, 61 + i, y + 11 - i, 11)
            const when = r ? r.when : []
            const doo = r ? r.doo : []
            for (let i = 0; i < when.length; i++) {
                t.drawTransparentImage(icons.any(when[i], i == 0 ? tiles.K_SENSOR : tiles.K_FILTER), WX + i * 17, y)
            }
            if (tiles.canAppend(when, true)) this.drawSlot(t, WX + when.length * 17, y)
            let x = DX
            for (let i = 0; i < doo.length; i++) {
                t.drawTransparentImage(icons.any(doo[i], i == 0 ? tiles.K_ACT : tiles.K_MOD), x, y)
                x += 17
                if (i == 0 && doo[0] == tid.A_SHOW) {
                    icons.showTile(t, x, y, r.leds)
                    x += 17
                }
            }
            if (doo.length == 0 || (doo[0] != tid.A_SHOW && tiles.canAppend(doo, false))) this.drawSlot(t, x, y)
        }
        // scroll hints
        if (this.scroll > 0) t.fillRect(2, 18, 3, 2, ui.C_ORANGE)
        if (this.scroll + visRows() < n) t.fillRect(2, ROW_Y + visRows() * ROW_H - 4, 3, 2, ui.C_ORANGE)

        // cursor
        if (!this.pick && !this.ledRule && !this.menu && this.numId < 0) {
            const b = this.focused()
            if (this.row < 0) ui.cursor(t, b.x, 2, b.w, 12)
            else ui.cursor(t, b.x, this.rowY(this.row), b.w, 16)
        }

        if (this.pick) this.drawPicker(t)
        if (this.ledRule) this.drawLeds(t)
        if (this.menu) this.drawMenu(t)
        if (this.numId >= 0) this.drawNumber(t)

        ui.footer(t, this.tooltip())
    }

    drawPicker(t: Image) {
        const cols = this.pickCols()
        const rows = Math.idiv(this.pick.length + cols - 1, cols)
        const title = this.pickSlot == 0 ? (this.pickWhen ? "WHEN..." : "DO...") : (this.pickWhen ? "filter" : "modifier")
        const w = Math.max(cols * 18 + 8, title.length * 6 + 10)
        const h = rows * 18 + 18
        const x0 = 80 - (w >> 1)
        const y0 = Math.max(18, 66 - (h >> 1))
        ui.panel(t, x0, y0, w, h, 1, ui.C_BLUE)
        t.print(title, x0 + 5, y0 + 3, ui.C_BLUE, image.font8)
        for (let i = 0; i < this.pick.length; i++) {
            const id = this.pick[i]
            const tx = x0 + 5 + (i % cols) * 18
            const ty = y0 + 14 + Math.idiv(i, cols) * 18
            t.drawTransparentImage(icons.tile(id, tiles.kindOf(id, this.pickSlot, this.pickWhen)), tx, ty)
            if (i == this.pickIdx) ui.cursor(t, tx, ty, 16, 16)
        }
    }

    drawLeds(t: Image) {
        const x0 = 44, y0 = 22, cell = 13
        ui.panel(t, x0 - 6, y0 - 4, 5 * cell + 12, 5 * cell + 18, 1, ui.C_BLUE)
        for (let r = 0; r < 5; r++)
            for (let c = 0; c < 5; c++) {
                const on = (this.ledBits >> (r * 5 + c)) & 1
                t.fillRect(x0 + c * cell + 1, y0 + r * cell + 1, cell - 3, cell - 3, on ? 2 : ui.C_LINE)
            }
        ui.cursor(t, x0 + this.ledX * cell + 1, y0 + this.ledY * cell + 1, cell - 3, cell - 3)
        t.print("LED picture", x0 + 1, y0 + 5 * cell + 2, ui.C_BLUE, image.font8)
    }

    drawMenu(t: Image) {
        const w = 120, h = this.menu.length * 12 + 8
        const x0 = 20, y0 = 64 - (h >> 1)
        ui.panel(t, x0, y0, w, h, 1, ui.C_BLUE)
        for (let i = 0; i < this.menu.length; i++) {
            const y = y0 + 6 + i * 12
            ui.listItem(t, this.menu[i], x0 + 3, y, w - 6, i == this.menuIdx)
        }
    }
}
