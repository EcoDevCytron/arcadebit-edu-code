// ============================================================
//  EDU:CODE - tile-based programming for the Cytron EDU:BIT,
//  running on the Cytron ARCADE:BIT. Inspired by Microsoft
//  MicroCode. No laptop needed: build rules from picture
//  tiles, press GO, and the program is sent by radio to the
//  EDU:BIT's micro:bit.
//
//  The EDU:BIT must run EduCode-EDUBIT.hex (see README.md).
// ============================================================

models.init()
link.init()
controller.setRepeatDefault(380, 110)

scene.setBackgroundColor(9)   // white
scene.createRenderable(0, function (t: Image, cam: scene.Camera) {
    if (ui.current) ui.current.draw(t)
})
game.onUpdate(function () {
    if (ui.current) ui.current.update()
})

function onKey(k: number) {
    if (ui.current) ui.current.key(k)
}
controller.up.onEvent(ControllerButtonEvent.Pressed, function () { onKey(K_UP) })
controller.down.onEvent(ControllerButtonEvent.Pressed, function () { onKey(K_DOWN) })
controller.left.onEvent(ControllerButtonEvent.Pressed, function () { onKey(K_LEFT) })
controller.right.onEvent(ControllerButtonEvent.Pressed, function () { onKey(K_RIGHT) })
controller.up.onEvent(ControllerButtonEvent.Repeated, function () { onKey(K_UP) })
controller.down.onEvent(ControllerButtonEvent.Repeated, function () { onKey(K_DOWN) })
controller.left.onEvent(ControllerButtonEvent.Repeated, function () { onKey(K_LEFT) })
controller.right.onEvent(ControllerButtonEvent.Repeated, function () { onKey(K_RIGHT) })
controller.A.onEvent(ControllerButtonEvent.Pressed, function () { onKey(K_A) })
// B: back to the title screen (see ui.toStart)
controller.B.onEvent(ControllerButtonEvent.Pressed, function () { onKey(K_B) })

ui.go(new StartScreen())
