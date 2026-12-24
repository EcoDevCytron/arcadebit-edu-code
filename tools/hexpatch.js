// EDU:CODE - write a student's program into a copy of EduCode-EDUBIT.hex.
//
// The EDU:BIT runtime contains a buffer (edubit/main.ts, EMBED):
//   marker (16 bytes) | length (2, LE) | checksum (2, LE) | program (up to 860 bytes)
// This finds every copy of the marker in the Intel / universal hex file and
// rewrites the bytes after it, fixing each record's checksum.
// Works in the browser (window.EduHex) and in Node (module.exports).
(function (root) {
    const MARKER = [0x45, 0x43, 0x4f, 0x44, 0x45, 0x50, 0x52, 0x47, 0xd3, 0x1a, 0x6e, 0x90, 0x2c, 0xb7, 0x41, 0xf8]
    const CAPACITY = 860

    function parse(text) {
        const lines = text.split(/\r?\n/)
        const recs = []          // per line: byte array, or null
        const stream = []        // every data byte: {r: record index, o: byte offset, a: address}
        let base = 0
        for (let i = 0; i < lines.length; i++) {
            const l = lines[i]
            if (l.length < 11 || l[0] != ":") { recs.push(null); continue }
            const b = []
            for (let j = 1; j + 1 < l.length; j += 2) b.push(parseInt(l.substr(j, 2), 16))
            recs.push(b)
            const len = b[0], addr = (b[1] << 8) | b[2], type = b[3]
            if (type == 0x04) base = ((b[4] << 8) | b[5]) * 65536
            else if (type == 0x02) base = ((b[4] << 8) | b[5]) * 16
            else if (type == 0x00 || type == 0x0d) {          // data (0x0D = data in universal hex sections)
                for (let k = 0; k < len; k++) stream.push({ r: i, o: 4 + k, a: base + addr + k })
            }
        }
        return { lines, recs, stream }
    }

    function byteAt(h, s) { return h.recs[s.r][s.o] }

    /** positions in the data stream where the marker starts (with contiguous addresses) */
    function findMarkers(h) {
        const out = []
        const st = h.stream
        for (let i = 0; i + MARKER.length + 4 + CAPACITY <= st.length; i++) {
            if (byteAt(h, st[i]) != MARKER[0]) continue
            let ok = true
            for (let k = 1; k < MARKER.length && ok; k++)
                ok = byteAt(h, st[i + k]) == MARKER[k] && st[i + k].a == st[i].a + k
            if (ok) out.push(i)
        }
        return out
    }

    function checksumOf(prog) {
        let s = 0
        for (let i = 0; i < prog.length; i++) s = (s + prog[i]) & 0xffff
        return s
    }

    function hex2(n) { return (n < 16 ? "0" : "") + n.toString(16).toUpperCase() }

    /** returns the new hex text; throws if the file has no program slot or the program is too big */
    function patch(text, prog) {
        if (prog.length > CAPACITY) throw new Error("Program too big (" + prog.length + " bytes)")
        const h = parse(text)
        const marks = findMarkers(h)
        if (!marks.length) throw new Error("This hex file has no EDU:CODE program slot")
        const sum = checksumOf(prog)
        const payload = [prog.length & 0xff, prog.length >> 8, sum & 0xff, sum >> 8]
        for (let i = 0; i < CAPACITY; i++) payload.push(i < prog.length ? prog[i] : 0)
        const touched = {}
        for (const m of marks) {
            const start = m + MARKER.length
            for (let k = 0; k < payload.length; k++) {
                const s = h.stream[start + k]
                if (s.a != h.stream[m].a + MARKER.length + k) throw new Error("Program slot is not in one piece")
                h.recs[s.r][s.o] = payload[k]
                touched[s.r] = true
            }
        }
        for (const r in touched) {
            const b = h.recs[r]
            let c = 0
            for (let k = 0; k < b.length - 1; k++) c = (c + b[k]) & 0xff
            b[b.length - 1] = (0x100 - c) & 0xff
            h.lines[r] = ":" + b.map(hex2).join("")
        }
        return { text: h.lines.join("\n"), copies: marks.length }
    }

    /** read the program back out of a hex file (for tests); null if the slot is empty */
    function extract(text) {
        const h = parse(text)
        const marks = findMarkers(h)
        if (!marks.length) return null
        const at = k => byteAt(h, h.stream[marks[0] + MARKER.length + k])
        const len = at(0) | (at(1) << 8)
        if (!len) return null
        const prog = []
        for (let k = 0; k < len; k++) prog.push(at(4 + k))
        return { prog, sum: at(2) | (at(3) << 8), copies: marks.length }
    }

    /** every record's checksum is right */
    function verify(text) {
        for (const l of text.split(/\r?\n/)) {
            if (!l.startsWith(":")) continue
            let c = 0
            for (let j = 1; j + 1 < l.length; j += 2) c = (c + parseInt(l.substr(j, 2), 16)) & 0xff
            if (c != 0) return false
        }
        return true
    }

    const api = { patch, extract, verify, checksumOf, CAPACITY }
    if (typeof module !== "undefined" && module.exports) module.exports = api
    else root.EduHex = api
})(this)
