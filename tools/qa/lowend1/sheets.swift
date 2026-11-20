// swift sheets.swift <evidence root>. Only composes the original real-browser captures.
import AppKit
import Foundation

let root = URL(fileURLWithPath: CommandLine.arguments[1])
let modes = [("base", "Bản gốc"), ("signs", "Dò vị trí biển"), ("textures", "Trần bộ nhớ ảnh"),
             ("pixels", "Số điểm ảnh"), ("1", "Cả ba")]
let views = [("yard", "Sân trường"), ("arcade", "Hiên D7"), ("clock-stair", "Cầu thang D6"), ("night", "Lạch Tray · 21:00")]
let profiles = [("phone6", "Điện thoại · CPU ×6"), ("phone4", "Điện thoại · CPU ×4"),
                ("metal", "PC · TIER 1 · Metal"), ("software", "PC · TIER 0 · SwiftShader")]
func label(_ text: String, _ x: CGFloat, _ top: CGFloat, _ height: CGFloat, _ size: CGFloat, _ bold: Bool) {
    let font = NSFont.systemFont(ofSize: size, weight: bold ? .semibold : .regular)
    (text as NSString).draw(at: NSPoint(x:x, y:height-top-size-3),
        withAttributes:[.font:font,.foregroundColor:NSColor(calibratedWhite:0.13, alpha:1)])
}
func still(_ mode:String, _ profile:String, _ view:String) -> URL {
    let dir=root.appendingPathComponent(mode+"/"+profile+"/1")
    let recapture=dir.appendingPathComponent("matched/"+view+".jpg")
    return FileManager.default.fileExists(atPath:recapture.path) ? recapture : dir.appendingPathComponent(view+".jpg")
}
for (profile, title) in profiles {
    let cell: CGFloat = 412, gap: CGFloat = 8, pad: CGFloat = 20
    let imageHeight = cell * (profile.hasPrefix("phone") ? 430/932.0 : 768/1366.0)
    let width = 2*pad + 5*cell + 4*gap, height = 90 + 4*(imageHeight+32) + pad
    let canvas = NSImage(size:NSSize(width:width,height:height))
    canvas.lockFocus()
    NSColor.white.setFill(); NSBezierPath(rect:NSRect(x:0,y:0,width:width,height:height)).fill()
    label(title,pad,8,height,26,true)
    for (col, mode) in modes.enumerated() {
        label(mode.1,pad+CGFloat(col)*(cell+gap),46,height,16,true)
        for (row, view) in views.enumerated() {
            let url = still(mode.0,profile,view.0)
            guard let img = NSImage(contentsOf:url) else {fatalError("Missing "+url.path)}
            let x=pad+CGFloat(col)*(cell+gap), top=72+CGFloat(row)*(imageHeight+32)
            if col == 0 {label(view.1,x,top,height,14,false)}
            let rect=NSRect(x:x,y:height-top-20-imageHeight,width:cell,height:imageHeight)
            img.draw(in:rect,from:.zero,operation:.sourceOver,fraction:1,respectFlipped:false,hints:[.interpolation:NSImageInterpolation.high])
        }
    }
    canvas.unlockFocus()
    let bitmap=NSBitmapImageRep(data:canvas.tiffRepresentation!)!
    try bitmap.representation(using:.jpeg,properties:[.compressionFactor:0.87])!.write(to:root.appendingPathComponent("contact-"+profile+".jpg"))
}

// Match the same CSS pixels in each phone capture. Enlarge without smoothing so
// the owner can inspect the sign lettering, railing and night lamp at full detail.
let details = [
    ("yard", "Bảng tri ân và cửa sổ", NSRect(x:387,y:140,width:174,height:108)),
    ("clock-stair", "Lan can và mép bậc", NSRect(x:413,y:62,width:174,height:108)),
    ("night", "Đèn phố và vỉa hè", NSRect(x:364,y:107,width:174,height:108)),
]
let detailWidth:CGFloat = 1812, detailHeight:CGFloat = 821
let detailCanvas=NSImage(size:NSSize(width:detailWidth,height:detailHeight))
detailCanvas.lockFocus()
NSColor.white.setFill()
NSBezierPath(rect:NSRect(x:0,y:0,width:detailWidth,height:detailHeight)).fill()
label("Điện thoại CPU ×6 · chi tiết phóng 2 lần",20,8,detailHeight,24,true)
for (col, mode) in modes.enumerated() {
    let x=CGFloat(20+col*356)
    label(mode.1,x,44,detailHeight,16,true)
    for (row, detail) in details.enumerated() {
        let top=CGFloat(72+row*248)
        if col==0 {label(detail.1,x,top,detailHeight,14,false)}
        let url=still(mode.0,"phone6",detail.0)
        guard let img=NSImage(contentsOf:url) else {fatalError("Missing "+url.path)}
        let dest=NSRect(x:x,y:detailHeight-top-238,width:348,height:216)
        img.draw(in:dest,from:detail.2,operation:.sourceOver,fraction:1,respectFlipped:false,
                 hints:[.interpolation:NSImageInterpolation.none])
    }
}
detailCanvas.unlockFocus()
let detailBitmap=NSBitmapImageRep(data:detailCanvas.tiffRepresentation!)!
try detailBitmap.representation(using:.png,properties:[:])!.write(to:root.appendingPathComponent("detail-phone6.png"))
