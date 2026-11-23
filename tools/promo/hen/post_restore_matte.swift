// Sample the approved performance on its registered plane. Rank each Vision
// instance by overlap with the measured foreground, including partial entrances.
import Foundation
import CoreImage
import Vision

let root = URL(fileURLWithPath: CommandLine.arguments[1])
let context = CIContext(options: [.useSoftwareRenderer: true])
let names = try String(contentsOf: root.appendingPathComponent("frames.txt"), encoding: .utf8)
    .split(separator: "\n").map(String.init)
for name in names {
    try autoreleasepool {
        let output = root.appendingPathComponent(name + "-alpha.png")
        if FileManager.default.fileExists(atPath: output.path) { return }
        let input = try Data(contentsOf: root.appendingPathComponent(name + ".jpg"))
        let seeds = try Data(contentsOf: root.appendingPathComponent(name + ".bin"))
        let handler = VNImageRequestHandler(data: input)
        let request = VNGenerateForegroundInstanceMaskRequest()
        try handler.perform([request])
        guard let obs = request.results?.first else { return }
        let labels = obs.instanceMask
        CVPixelBufferLockBaseAddress(labels, .readOnly)
        let p = CVPixelBufferGetBaseAddress(labels)!.assumingMemoryBound(to: UInt8.self)
        let w = CVPixelBufferGetWidth(labels), h = CVPixelBufferGetHeight(labels)
        let stride = CVPixelBufferGetBytesPerRow(labels)
        var scores = [Int](repeating: 0, count: 256)
        var areas = scores
        for y in 0..<h {
            for x in 0..<w {
                let id = Int(p[y*stride+x])
                if id > 0 {
                    scores[id] += Int(seeds[(y*128/h)*128+x*128/w])
                    areas[id] += 1
                }
            }
        }
        CVPixelBufferUnlockBaseAddress(labels,.readOnly)
        let best = obs.allInstances.max { left, right in
            Double(scores[left])/sqrt(Double(max(1,areas[left]))) <
            Double(scores[right])/sqrt(Double(max(1,areas[right])))
        }
        guard let id = best, scores[id] > 0 else { return }
        let alpha = try obs.generateScaledMaskForImage(forInstances: IndexSet(integer:id), from: handler)
        try context.writePNGRepresentation(of: CIImage(cvPixelBuffer:alpha), to:output, format:.L8,
            colorSpace:CGColorSpaceCreateDeviceGray())
    }
}
