// Builds EduCode-Save.html: a single file the teacher or student opens in
// Chrome or Edge. It receives a program from the ARCADE:BIT over USB serial
// (Web Serial), writes it into the EDU:BIT runtime and downloads the .hex file.
// Usage (from the project folder): node tools/make-save-page.js
const fs = require("fs"), path = require("path")
const root = path.join(__dirname, "..")
const eduHex = fs.readFileSync(path.join(root, "EduCode-EDUBIT.hex"), "utf8")
const patcher = fs.readFileSync(path.join(__dirname, "hexpatch.js"), "utf8")
const logo = fs.readFileSync(path.join(__dirname, "logo-small.png")).toString("base64")

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>EDU:CODE - Save to laptop</title>
<style>
  :root { --blue: #0fa6dd; --blue-dark: #0a6f96; --orange: #f49a19; --ink: #1b2130; --soft: #f4f7fa; --line: #dde3ea; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: "Segoe UI", system-ui, sans-serif; color: var(--ink); background: #fff; }
  header { display: flex; align-items: center; gap: 20px; padding: 18px 32px; border-bottom: 4px solid var(--orange); }
  header img { height: 56px; }
  header h1 { margin: 0; font-size: 28px; color: var(--blue); letter-spacing: 1px; }
  header p { margin: 2px 0 0; color: var(--blue-dark); }
  main { max-width: 760px; margin: 0 auto; padding: 28px 32px 48px; }
  ol { padding-left: 22px; line-height: 1.7; }
  button { font: inherit; font-size: 18px; font-weight: 600; color: #fff; background: var(--blue); border: 0;
           border-radius: 10px; padding: 12px 28px; cursor: pointer; }
  button:hover { background: var(--blue-dark); }
  button:disabled { background: #9ab; cursor: default; }
  #status { margin: 18px 0; padding: 14px 18px; border-radius: 10px; background: var(--soft); border-left: 6px solid var(--blue); }
  #status.ok { border-left-color: #3fb24a; }
  #status.err { border-left-color: #e2231a; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--line); }
  th { color: var(--blue-dark); font-weight: 600; }
  footer { text-align: center; color: #6b7385; font-size: 13px; padding: 20px; border-top: 1px solid var(--line); }
</style>
</head>
<body>
<header>
  <img alt="Cytron Education" src="data:image/png;base64,${logo}">
  <div><h1>EDU:CODE</h1><p>Save an EDU:BIT program from the ARCADE:BIT to this laptop</p></div>
</header>
<main>
  <ol>
    <li>Connect the ARCADE:BIT's micro:bit to this laptop with a USB cable.</li>
    <li>On the ARCADE:BIT choose <b>Save to laptop</b>, pick a program and press <b>A</b>.</li>
    <li>Click <b>Connect</b> below and choose the micro:bit (BBC micro:bit CMSIS-DAP).</li>
  </ol>
  <button id="connect">Connect</button>
  <div id="status">Not connected.</div>
  <table id="files" hidden>
    <thead><tr><th>Saved to Downloads</th><th>Program</th><th>Size</th></tr></thead>
    <tbody></tbody>
  </table>
  <p>Plug the EDU:BIT's micro:bit into this laptop and drag a saved file onto its <b>MICROBIT</b> drive.
     The EDU:BIT gets EDU:CODE and that program, and runs it when you press A.
     You can still change it from the ARCADE:BIT later.</p>
</main>
<footer>Copyright &copy; 2026 Cytron Technologies Sdn. Bhd. All rights reserved.</footer>
<script>
${patcher}
</script>
<script>
const EDU_HEX = atob("${Buffer.from(eduHex).toString("base64")}")
const statusEl = document.getElementById("status")
const button = document.getElementById("connect")
const saved = {}

function status(msg, kind) {
  statusEl.textContent = msg
  statusEl.className = kind || ""
}

if (!("serial" in navigator)) {
  status("This browser cannot talk to the micro:bit. Please open this file in Google Chrome or Microsoft Edge.", "err")
  button.disabled = true
}

function stamp() {
  const d = new Date(), p = n => String(n).padStart(2, "0")
  return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "-" + p(d.getHours()) + p(d.getMinutes())
}

function download(name, text) {
  const a = document.createElement("a")
  a.href = URL.createObjectURL(new Blob([text], { type: "application/octet-stream" }))
  a.download = name
  document.body.appendChild(a)
  a.click()
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 2000)
}

// EDUCODE:1:<program no>:<image hex>:<checksum>[:<program name>]
function handleLine(line, reply) {
  const m = /^EDUCODE:1:(\\d+):([0-9a-fA-F]+):(\\d+)(?::([A-Za-z0-9 _-]{0,18}))?$/.exec(line.trim())
  if (!m) return
  const bytes = []
  for (let i = 0; i < m[2].length; i += 2) bytes.push(parseInt(m[2].substr(i, 2), 16))
  if (EduHex.checksumOf(bytes) != +m[3]) { status("A message arrived damaged, waiting for the next one...", "err"); return }
  const key = line.trim()
  reply()                                   // tell the ARCADE:BIT it arrived (again, if it asks again)
  if (saved[key]) return
  saved[key] = true
  const prog = (m[4] || "").trim().replace(/ +/g, "-")
  const name = "EduCode-" + (prog || "P" + m[1]) + "-" + stamp() + ".hex"
  try {
    const out = EduHex.patch(EDU_HEX, bytes)
    download(name, out.text)
    const row = document.createElement("tr")
    row.innerHTML = "<td></td><td></td><td></td>"
    row.children[0].textContent = name
    row.children[1].textContent = prog || "Program " + m[1]
    row.children[2].textContent = bytes.length + " bytes of program"
    document.querySelector("#files tbody").appendChild(row)
    document.getElementById("files").hidden = false
    status("Saved " + name + " to your Downloads folder.", "ok")
  } catch (e) {
    status("Could not make the file: " + e.message, "err")
  }
}

button.onclick = async () => {
  let port
  try {
    port = await navigator.serial.requestPort({ filters: [{ usbVendorId: 0x0d28 }] })
    await port.open({ baudRate: 115200 })
  } catch (e) {
    status("No micro:bit chosen (" + e.message + ").", "err")
    return
  }
  button.disabled = true
  status("Connected. Waiting for the ARCADE:BIT... (choose Save to laptop and press A)")
  const writer = port.writable.getWriter()
  const reply = () => writer.write(new TextEncoder().encode("EDUCODE-OK\\n")).catch(() => { })
  const reader = port.readable.pipeThrough(new TextDecoderStream()).getReader()
  let buf = ""
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buf += value
      let nl
      while ((nl = buf.indexOf("\\n")) >= 0) {
        handleLine(buf.slice(0, nl), reply)
        buf = buf.slice(nl + 1)
      }
      if (buf.length > 4000) buf = buf.slice(-2000)
    }
  } catch (e) {
    status("The micro:bit was unplugged. Plug it in and click Connect again.", "err")
  }
  button.disabled = false
}
</script>
</body>
</html>
`
fs.writeFileSync(path.join(root, "EduCode-Save.html"), html)
console.log("Built EduCode-Save.html (" + Math.round(html.length / 1024) + " KB)")
