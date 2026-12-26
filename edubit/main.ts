// ============================================================
//  EDU:CODE EDU:BIT - runs on the micro:bit V2 in the EDU:BIT
//
//  Flash this once. After that, students program the EDU:BIT
//  from the ARCADE:BIT over radio, no laptop needed.
//
//  EDU:BIT buttons when no program is running:
//    A      run the saved program
//    B      show this EDU:BIT's name
//  Pairing: the ARCADE:BIT asks, the EDU:BIT shows a 4-digit
//  passcode on its LEDs, the student types it in. It only obeys
//  ARCADE:BITs that typed its passcode (it remembers the last 4).
//  While a program runs:
//    A+B    stop
//  The last program is kept in flash, so it survives power-off.
// ============================================================

const ME = control.deviceSerialNumber()
const NAME = control.deviceName()
const PROG_KEY = "prog"
const TRUST_KEY = "trust"
const NAME_SPEED = 160      // ms per column when the name scrolls (slow enough to read)

let state = zproto.ST_IDLE
let controller = 0          // serial of the ARCADE:BIT talking to us
let lastContact = -10000
let lastXfer = -10000
let lastDrive = 0
let driveHorn = false
let busyIcon = false        // identify / name animation owns the display

// ---------- pairing passcode ----------
let trusted: number[] = []  // ARCADE:BITs that typed our passcode, oldest first
let pairWho = 0             // ARCADE:BIT we are showing a passcode to
let pairCode: number[] = []
let pairUntil = 0
let pairTries = 0
let pairOkWho = 0           // last ARCADE:BIT that typed the right code ...
let pairOkCode = ""         // ... and that code (if our answer got lost it asks again)
let lastNeed = -10000

function loadTrust() {
    trusted = []
    if (!settings.exists(TRUST_KEY)) return
    const b = settings.readBuffer(TRUST_KEY)
    for (let i = 0; i + 4 <= b.length; i += 4) trusted.push(b.getNumber(NumberFormat.Int32LE, i))
}

function trust(who: number) {
    // newest last, at most 4
    const keep: number[] = []
    for (let i = 0; i < trusted.length; i++) if (trusted[i] != who) keep.push(trusted[i])
    keep.push(who)
    while (keep.length > 4) keep.shift()
    trusted = keep
    const b = pins.createBuffer(trusted.length * 4)
    for (let i = 0; i < trusted.length; i++) b.setNumber(NumberFormat.Int32LE, i * 4, trusted[i])
    settings.writeBuffer(TRUST_KEY, b)
}

function isTrusted(who: number): boolean {
    return trusted.indexOf(who) >= 0
}

function pairing(): boolean {
    return pairUntil != 0 && control.millis() < pairUntil
}

function codeString(): string {
    let s = ""
    for (let i = 0; i < pairCode.length; i++) s += pairCode[i]
    return s
}

function startPairing(who: number) {
    if (!pairing() || pairWho != who) {
        // a fresh code (asking again while it shows keeps the same code)
        pairCode = []
        for (let i = 0; i < 4; i++) pairCode.push(Math.randomRange(0, 9))
        pairTries = 0
        control.runInParallel(function () { music.playTone(1319, 120) })
    }
    pairWho = who
    pairUntil = control.millis() + zproto.PAIR_MS
}

function endPairing() {
    pairUntil = 0
    pairWho = 0
    engine.ledsHeld = false
}

function pairReply(who: number, res: number) {
    const b = header(zproto.PAIR_RES, who, 6)
    b[5] = res
    send(b)
}

function checkCode(who: number, b: Buffer) {
    if (b.length < 9) return
    let typed = ""
    for (let i = 0; i < 4; i++) typed += b[5 + i]
    if (who == pairOkWho && typed == pairOkCode && isTrusted(who)) {   // our OK got lost
        pairReply(who, zproto.PR_OK)
        return
    }
    if (!pairing() || pairWho != who) {
        pairReply(who, zproto.PR_EXPIRED)
        return
    }
    if (typed == codeString()) {
        trust(who)
        pairOkWho = who
        pairOkCode = typed
        endPairing()
        controller = who
        lastContact = control.millis()
        pairReply(who, zproto.PR_OK)
        identify()
        return
    }
    pairTries++
    if (pairTries >= zproto.PAIR_TRIES) {
        endPairing()
        pairReply(who, zproto.PR_LOCKED)
    } else pairReply(who, zproto.PR_WRONG)
}

/** an ARCADE:BIT that has not typed our passcode is talking to us */
function needPair(who: number) {
    if (control.millis() - lastNeed < 300) return
    lastNeed = control.millis()
    send(header(zproto.NEED_PAIR, who, 5))
}

// ---------- incoming program ----------
let xferId = -1
let xferBuf: Buffer = null
let xferSum = 0
let doneXfer = -1           // last finished transfer, to re-confirm if our ACK got lost
let doneOk = 0

const ICON_PLAY = ".#..." + ".##.." + ".###." + ".##.." + ".#..."
const ICON_IDLE = "####." + "#...." + "###.." + "#...." + "####."   // E: no program yet
const ICON_HEART = ".#.#." + "#####" + "#####" + ".###." + "..#.."
const ICON_DRIVE = "..#.." + ".###." + "#.#.#" + "..#.." + "..#.."
const ICON_DOWN = "..#.." + "..#.." + "#.#.#" + ".###." + "..#.."
const ICON_CROSS = "#...#" + ".#.#." + "..#.." + ".#.#." + "#...#"

function showStateIcon() {
    if (busyIcon) return
    if (state == zproto.ST_IDLE) engine.showPattern(ICON_IDLE)
    else if (state == zproto.ST_STOPPED) engine.showPattern(ICON_PLAY)
    else if (state == zproto.ST_DRIVING) engine.showPattern(ICON_DRIVE)
}

function setState(s: number) {
    state = s
    showStateIcon()
}

function send(payload: Buffer) {
    radio.sendBuffer(payload)
}

function header(type: number, target: number, len: number): Buffer {
    const b = pins.createBuffer(len)
    b[0] = type
    b.setNumber(NumberFormat.Int32LE, 1, target)
    return b
}

function ack(xfer: number, idx: number, ok: number) {
    const b = header(zproto.ACK, controller, 8)
    b[5] = xfer
    b[6] = idx
    b[7] = ok
    send(b)
}

function startProgram() {
    if (!engine.hasProgram()) return
    busyIcon = false
    engine.start()
    state = zproto.ST_RUNNING
}

function stopProgram() {
    engine.stop()
    setState(engine.hasProgram() ? zproto.ST_STOPPED : zproto.ST_IDLE)
}

function identify() {
    busyIcon = true
    const was = state
    control.runInParallel(function () {
        for (let i = 0; i < 3; i++) {
            engine.showPattern(ICON_HEART)
            hw.traffic(0, 0, 1)
            music.playTone(1047, 100)
            basic.pause(150)
            engine.showLeds(0)
            hw.traffic(0, 0, 0)
            basic.pause(150)
        }
        busyIcon = false
        if (state == was) showStateIcon()
    })
}

function showName() {
    if (busyIcon || pairing()) return
    busyIcon = true
    control.runInParallel(function () {
        basic.showString(NAME, NAME_SPEED)
        busyIcon = false
        showStateIcon()
    })
}

// ---------- radio ----------
radio.setGroup(zproto.GROUP)
radio.setTransmitPower(7)
radio.setTransmitSerialNumber(true)

radio.onReceivedNumber(function (n: number) {
    // numbers come from other micro:bits running "send radio number"
    if (n >= 1 && n <= 5) engine.evRadio = n
})

radio.onReceivedBuffer(function (b: Buffer) {
    if (b.length < 1) return
    const t = b[0]
    const sender = radio.receivedPacket(RadioPacketProperty.SerialNumber)
    if (t == zproto.DISCOVER) {
        const rssi = Math.abs(radio.receivedPacket(RadioPacketProperty.SignalStrength))
        // answer after a random delay so 30 EDU:BITs don't all talk at once
        control.runInParallel(function () {
            basic.pause(Math.randomRange(0, 250))
            const h = header(zproto.HELLO, sender, 14)
            h[5] = Math.min(255, rssi)
            h[6] = state
            for (let i = 0; i < 5; i++) h[7 + i] = i < NAME.length ? NAME.charCodeAt(i) : 32
            h[12] = hw.board ? zproto.BOARD_EDUBIT : zproto.BOARD_NONE
            h[13] = hw.reka ? tid.BOARD_REKABIT_K : tid.BOARD_EDUBIT_K
            send(h)
        })
        return
    }
    if (b.length < 5 || b.getNumber(NumberFormat.Int32LE, 1) != ME) return
    if (t == zproto.PAIR_REQ) {
        startPairing(sender)
        send(header(zproto.PAIR_SHOW, sender, 5))
        return
    }
    if (t == zproto.PAIR_CODE) {
        checkCode(sender, b)
        return
    }
    if (t != zproto.IDENTIFY && !isTrusted(sender)) {
        needPair(sender)     // a stranger: it must type our passcode first
        return
    }
    controller = sender
    lastContact = control.millis()

    switch (t) {
        case zproto.IDENTIFY:
            identify()
            break
        case zproto.PROG_BEGIN: {
            if (b.length < 10) return
            if (state == zproto.ST_RUNNING) {
                engine.stop()
                state = engine.hasProgram() ? zproto.ST_STOPPED : zproto.ST_IDLE
            }
            xferId = b[5]
            doneXfer = -1
            const len = b[6] | (b[7] << 8)
            xferSum = b[8] | (b[9] << 8)
            xferBuf = pins.createBuffer(len)
            lastXfer = control.millis()
            engine.showPattern(ICON_DOWN)
            ack(xferId, 254, 1)
            break
        }
        case zproto.PROG_CHUNK: {
            if (b.length < 7 || b[5] != xferId || !xferBuf) return
            const idx = b[6]
            const off = idx * zproto.CHUNK_DATA
            for (let i = 7; i < b.length && off + i - 7 < xferBuf.length; i++) xferBuf[off + i - 7] = b[i]
            lastXfer = control.millis()
            ack(xferId, idx, 1)
            break
        }
        case zproto.PROG_END: {
            if (b.length < 6) return
            if (b[5] == doneXfer) {      // our first confirmation was lost: say it again
                ack(doneXfer, zproto.ACK_END, doneOk)
                return
            }
            if (b[5] != xferId || !xferBuf) return
            let sum = 0
            for (let i = 0; i < xferBuf.length; i++) sum = (sum + xferBuf[i]) & 0xffff
            let ok = sum == xferSum && engine.isProgram(xferBuf)
            if (ok) {
                engine.stop()
                ok = engine.load(xferBuf)
                // a program for the other board: use its motor / servo / RGB map
                if (ok && hw.setKind(engine.kind)) hw.reset()
            }
            const res = ok ? 1 : 0
            // confirm first: a flash write can be slow and the ARCADE:BIT is waiting
            ack(xferId, zproto.ACK_END, res)
            doneXfer = xferId
            doneOk = res
            const img = xferBuf
            xferBuf = null
            xferId = -1
            if (ok) {
                settings.writeBuffer(PROG_KEY, img)
                startProgram()
            }
            else {
                engine.showPattern(ICON_CROSS)
                basic.pause(800)
                stopProgram()
            }
            break
        }
        case zproto.RUN:
            startProgram()
            break
        case zproto.STOP:
            stopProgram()
            break
        case zproto.DRIVE: {
            if (b.length < 8) return
            if (state == zproto.ST_RUNNING) engine.stop()
            if (state != zproto.ST_DRIVING) setState(zproto.ST_DRIVING)
            lastDrive = control.millis()
            hw.motor(0, b.getNumber(NumberFormat.Int8LE, 5) * 2)
            hw.motor(1, b.getNumber(NumberFormat.Int8LE, 6) * 2)
            const lights = (b[7] & zproto.DF_LIGHTS) ? 1 : 0
            if (lights != hw.tl[0] || lights != hw.tl[1] || lights != hw.tl[2]) hw.traffic(lights, lights, lights)
            if ((b[7] & zproto.DF_HORN) && !driveHorn) {
                driveHorn = true
                control.runInParallel(function () {
                    engine.playing++
                    engine.playSound(tid.M_SND_BEEP)
                    engine.playing--
                    driveHorn = false
                })
            }
            break
        }
        case zproto.REMOTE:
            if (b.length >= 6) engine.evRemote = b[5]
            break
    }
})

// ---------- buttons and sensors ----------
input.onButtonPressed(Button.A, function () {
    if (state == zproto.ST_RUNNING) engine.evA = true
    else if (state == zproto.ST_STOPPED) startProgram()
    else if (state == zproto.ST_IDLE) showName()
})
input.onButtonPressed(Button.B, function () {
    if (state == zproto.ST_RUNNING) engine.evB = true
    else showName()
})
input.onButtonPressed(Button.AB, function () {
    if (state == zproto.ST_RUNNING) stopProgram()
})
input.onLogoEvent(TouchButtonEvent.Pressed, function () { engine.evLogo = true })
input.onGesture(Gesture.Shake, function () { engine.evShake = true })

// ---------- program built into the hex ----------
// "Save to laptop" makes a copy of this hex with a student's program written
// into the bytes after the marker (EduCode-Save.html does the patching):
//   marker (16 bytes) | length (2, LE) | checksum (2, LE) | program (860 bytes max)
// A new built-in program is copied to flash once, then the EDU:BIT carries on as usual.
const EMBED = hex`45434f4445505247d31a6e902cb741f8000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000`

function builtInProgram(): Buffer {
    const len = EMBED[16] | (EMBED[17] << 8)
    if (len < 4 || len > EMBED.length - 20) return null
    const img = EMBED.slice(20, len)
    let sum = 0
    for (let i = 0; i < img.length; i++) sum = (sum + img[i]) & 0xffff
    if (sum != (EMBED[18] | (EMBED[19] << 8))) return null
    return img
}

// ---------- start up ----------
hw.detect()                     // is the EDU:BIT board there, and is its power on?
loadTrust()
const built = builtInProgram()
if (built) {
    const sig = (EMBED[18] | (EMBED[19] << 8)) * 65536 + built.length
    if (!settings.exists("emb") || settings.readNumber("emb") != sig) {
        settings.writeBuffer(PROG_KEY, built)
        settings.writeNumber("emb", sig)
    }
}
const saved = settings.exists(PROG_KEY) ? settings.readBuffer(PROG_KEY) : null
if (engine.isProgram(saved) && engine.load(saved)) state = zproto.ST_STOPPED
hw.setKind(engine.kind)         // EDU:BIT or REKA:BIT: the program says which
hw.init()
music.setVolume(160)
basic.showString(NAME, NAME_SPEED)  // so students know which EDU:BIT is theirs
showStateIcon()

// rule engine: 50 times a second
control.inBackground(function () {
    while (true) {
        engine.tick()     // when not running this just empties the event latches
        basic.pause(20)
    }
})

// pairing passcode on the LEDs: one digit at a time, over and over
let pairShowing = false
control.inBackground(function () {
    while (true) {
        if (pairing()) {
            pairShowing = true
            engine.ledsHeld = true            // the program may not draw over the code
            const code = pairCode
            for (let i = 0; i < code.length && pairing(); i++) {
                basic.showNumber(code[i])
                basic.pause(700)
                if (!pairing()) break
                basic.clearScreen()
                basic.pause(200)
            }
            if (pairing()) {
                // a short line between the rounds, so the first digit is easy to spot
                basic.clearScreen()
                for (let x = 1; x < 4; x++) led.plot(x, 2)
                basic.pause(700)
                basic.clearScreen()
                basic.pause(300)
            }
        } else {
            if (pairShowing) {
                pairShowing = false
                if (pairUntil != 0) endPairing()   // timed out
                engine.ledsHeld = false
                engine.forgetLeds()
                if (!busyIcon) {
                    basic.clearScreen()
                    showStateIcon()
                }
            }
            basic.pause(100)
        }
    }
})

// Sound Bit: sample fast and keep the loudest reading, so a short clap is not missed
control.inBackground(function () {
    while (true) {
        const v = hw.sound()
        if (v > engine.peak) engine.peak = v
        basic.pause(5)
    }
})

// status to the ARCADE:BIT + remote control watchdog
control.inBackground(function () {
    while (true) {
        const now = control.millis()
        if (state == zproto.ST_DRIVING && now - lastDrive > 600) {
            hw.brake()
            hw.traffic(0, 0, 0)
            setState(engine.hasProgram() ? zproto.ST_STOPPED : zproto.ST_IDLE)
        }
        if (now - lastContact < 4000 && now - lastXfer > 1500) {
            const s = header(zproto.STATUS, controller, zproto.STATUS_LEN)
            s[5] = engine.soundLvl >> 2
            s[6] = hw.knob() >> 2
            s[7] = engine.page
            s[8] = state
            s[9] = engine.lightLvl
            s[10] = (engine.running ? 1 : 0)
            s[11] = (hw.ir() ? zproto.SF_IR : 0) | (hw.power ? zproto.SF_POWER : 0) | (hw.board ? zproto.SF_BOARD : 0)
            s[12] = engine.levelPin
            s[13] = engine.levelPin == 255 ? 0 : engine.levels[engine.levelPin] >> 2
            s.setNumber(NumberFormat.UInt16LE, 14, engine.inMask)
            s.setNumber(NumberFormat.UInt16LE, 16, engine.inUsed)
            s[18] = hw.reka ? tid.BOARD_REKABIT_K : tid.BOARD_EDUBIT_K
            send(s)
        }
        basic.pause(250)
    }
})
