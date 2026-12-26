// ============================================================
//  EDU:CODE - radio link to the EDU:BIT
//  All EDU:BITs and handhelds share one radio group; every
//  message carries the serial number of the micro:bit it is
//  meant for, so a classroom of EDU:BITs does not get mixed up.
// ============================================================

class FoundDevice {
    serial: number
    name: string
    rssi: number      // positive dBm: smaller = closer
    state: number
    seen: number
    board: number     // zproto.BOARD_*: did it find its EDU:BIT board?
    constructor(serial: number) {
        this.serial = serial
        this.name = "?"
        this.rssi = 99
        this.state = 0
        this.seen = 0
        this.board = -1
    }
}

namespace link {
    export let me = 0
    export let found: FoundDevice[] = []
    export let dev = 0           // paired dev serial (0 = none)
    export let devName = ""
    export let devBoard = -1     // board of the paired dev, -1 = unknown

    // last STATUS from the paired EDU:BIT
    export let stSound = 0        // 0..255
    export let stKnob = 0         // 0..255
    export let stFlags = 0        // zproto.SF_*
    export let stPage = 0
    export let stState = 0
    export let stLight = 255
    export let stLevelPin = 255   // REKA:BIT: first level sensor pin, 255 = none
    export let stLevel = 0        // its level 0..255
    export let stIn = 0           // bit n: on/off sensor pin n reads 1
    export let stInUsed = 0       // bit n: pin n is an on/off sensor
    export let stKind = -1        // board of the program it runs (tid.BOARD_*_K), -1 = unknown
    export let stAt = -100000

    // pairing: answers from the dev we are pairing with
    let pairWith = 0
    let pairShown = false
    let pairRes = -1
    /** the paired dev does not know this ARCADE:BIT: pair again with its passcode */
    export let needPair = false

    let ackXfer = -1
    let ackIdx = -1
    let ackOk = 0
    let xfer = 0

    export function init() {
        me = control.deviceSerialNumber()
        radio.setGroup(zproto.GROUP)
        radio.setTransmitPower(7)
        radio.setTransmitSerialNumber(true)
        if (settings.exists("edu")) {
            dev = settings.readNumber("edu")
            devName = settings.readString("eduName")
            if (settings.exists("eduBoard")) devBoard = settings.readNumber("eduBoard")
        }
        radio.onReceivedBuffer(onPacket)
    }

    function onPacket(b: Buffer) {
        if (b.length < 5) return
        if (b.getNumber(NumberFormat.Int32LE, 1) != me) return
        const sender = radio.receivedPacket(RadioPacketProperty.SerialNumber)
        const t = b[0]
        if (t == zproto.HELLO && b.length >= 12) {
            let fr: FoundDevice = null
            for (let i = 0; i < found.length; i++) if (found[i].serial == sender) fr = found[i]
            if (!fr) {
                fr = new FoundDevice(sender)
                found.push(fr)
            }
            let n = ""
            for (let i = 0; i < 5; i++) n += String.fromCharCode(b[7 + i])
            fr.name = n.trim()
            fr.rssi = b[5]
            fr.state = b[6]
            fr.seen = control.millis()
            if (b.length >= 13) fr.board = b[12]
            if (sender == dev && fr.board != devBoard) {
                devBoard = fr.board
                settings.writeNumber("eduBoard", devBoard)
            }
        } else if (t == zproto.PAIR_SHOW && sender == pairWith) {
            pairShown = true
        } else if (t == zproto.PAIR_RES && sender == pairWith && b.length >= 6) {
            pairRes = b[5]
        } else if (t == zproto.NEED_PAIR && sender == dev) {
            needPair = true
        } else if (t == zproto.ACK && sender == dev && b.length >= 8) {
            ackXfer = b[5]
            ackIdx = b[6]
            ackOk = b[7]
        } else if (t == zproto.STATUS && sender == dev && b.length >= 12) {
            stSound = b[5]
            stKnob = b[6]
            stPage = b[7]
            stState = b[8]
            stLight = b[9]
            stFlags = b[11]
            if (b.length >= zproto.STATUS_LEN) {
                stLevelPin = b[12]
                stLevel = b[13]
                stIn = b.getNumber(NumberFormat.UInt16LE, 14)
                stInUsed = b.getNumber(NumberFormat.UInt16LE, 16)
                stKind = b[18]
            }
            stAt = control.millis()
        }
    }

    export function connected() {
        return dev != 0 && control.millis() - stAt < 1500
    }

    export function pair(fr: FoundDevice) {
        dev = fr.serial
        devName = fr.name
        devBoard = fr.board
        settings.writeNumber("edu", dev)
        settings.writeString("eduName", devName)
        settings.writeNumber("eduBoard", devBoard)
        stAt = -100000
        needPair = false
    }

    /** Blocking: ask the dev to show its passcode. false = no answer
     *  (EDU:BIT off, too far away, or not running EduCode-EDUBIT.hex) */
    export function askPasscode(serial: number): boolean {
        pairWith = serial
        pairShown = false
        for (let tries = 0; tries < 10; tries++) {
            simple(zproto.PAIR_REQ, serial)
            const t0 = control.millis()
            while (control.millis() - t0 < 100) {
                if (pairShown) return true
                pause(5)
            }
        }
        return false
    }

    /** Blocking: send the typed passcode. Returns zproto.PR_* or -1 (no answer). */
    export function sendPasscode(serial: number, digits: number[]): number {
        pairWith = serial
        pairRes = -1
        const b = packet(zproto.PAIR_CODE, serial, 9)
        for (let i = 0; i < 4; i++) b[5 + i] = digits[i]
        for (let tries = 0; tries < 10; tries++) {
            radio.sendBuffer(b)
            const t0 = control.millis()
            while (control.millis() - t0 < 100) {
                if (pairRes >= 0) return pairRes
                pause(5)
            }
        }
        return -1
    }

    function packet(type: number, target: number, len: number): Buffer {
        const b = control.createBuffer(len)
        b[0] = type
        b.setNumber(NumberFormat.Int32LE, 1, target)
        return b
    }

    export function discover() {
        // forget EDU:BITs not heard from for a while
        const now = control.millis()
        const keep: FoundDevice[] = []
        for (let i = 0; i < found.length; i++) if (now - found[i].seen < 5000) keep.push(found[i])
        found = keep
        radio.sendBuffer(packet(zproto.DISCOVER, 0, 5))
    }

    export function simple(type: number, target: number) {
        radio.sendBuffer(packet(type, target, 5))
    }

    export function ping() {
        // any addressed message makes the EDU:BIT send STATUS for a few seconds
        if (dev) simple(zproto.REMOTE, dev)
    }

    export function run() { if (dev) simple(zproto.RUN, dev) }
    export function stop() { if (dev) simple(zproto.STOP, dev) }

    /** motor M1 and M2 speed, -127..127 */
    export function drive(left: number, right: number, flags: number) {
        if (!dev) return
        const b = packet(zproto.DRIVE, dev, 8)
        b.setNumber(NumberFormat.Int8LE, 5, Math.max(-127, Math.min(127, left)))
        b.setNumber(NumberFormat.Int8LE, 6, Math.max(-127, Math.min(127, right)))
        b[7] = flags
        radio.sendBuffer(b)
    }

    export function remote(button: number) {
        if (!dev) return
        const b = packet(zproto.REMOTE, dev, 6)
        b[5] = button
        radio.sendBuffer(b)
    }

    /** send pkt until the EDU:BIT acknowledges (xfer, idx) */
    function sendUntilAck(pkt: Buffer, idx: number): boolean {
        for (let tries = 0; tries < 12; tries++) {
            radio.sendBuffer(pkt)
            const t0 = control.millis()
            while (control.millis() - t0 < 90) {
                if (ackXfer == xfer && ackIdx == idx) return true
                if (needPair) return false
                pause(4)
            }
        }
        return false
    }

    export let progress = 0     // 0..100 while sending
    export let lastError = ""
    export const PAIR_AGAIN = "Pair again: passcode"


    /** Blocking: call from a background fiber. */
    export function sendProgram(img: Buffer): boolean {
        lastError = ""
        if (!dev) { lastError = "No board paired"; return false }
        needPair = false
        xfer = (xfer + 1) & 0xff
        ackXfer = -1
        ackIdx = -1
        progress = 0
        let sum = 0
        for (let i = 0; i < img.length; i++) sum = (sum + img[i]) & 0xffff

        const begin = packet(zproto.PROG_BEGIN, dev, 10)
        begin[5] = xfer
        begin[6] = img.length & 0xff
        begin[7] = img.length >> 8
        begin[8] = sum & 0xff
        begin[9] = sum >> 8
        if (!sendUntilAck(begin, 254)) {
            lastError = needPair ? PAIR_AGAIN : models.name() + " is not answering"
            return false
        }

        const n = Math.idiv(img.length + zproto.CHUNK_DATA - 1, zproto.CHUNK_DATA)
        for (let c = 0; c < n; c++) {
            const off = c * zproto.CHUNK_DATA
            const len = Math.min(zproto.CHUNK_DATA, img.length - off)
            const pk = packet(zproto.PROG_CHUNK, dev, 7 + len)
            pk[5] = xfer
            pk[6] = c
            pk.write(7, img.slice(off, len))
            if (!sendUntilAck(pk, c)) { lastError = "Signal lost while sending"; return false }
            progress = Math.idiv((c + 1) * 100, n)
        }
        const end = packet(zproto.PROG_END, dev, 6)
        end[5] = xfer
        if (!sendUntilAck(end, zproto.ACK_END)) { lastError = models.name() + " did not confirm"; return false }
        if (!ackOk) { lastError = "Program arrived damaged"; return false }
        progress = 100
        return true
    }
}
