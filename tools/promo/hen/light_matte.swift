import CoreImage
import Foundation
import Vision

func failure(_ message: String) -> NSError {
    NSError(domain: "HENEP2C", code: 1, userInfo: [NSLocalizedDescriptionKey: message])
}

let args = CommandLine.arguments
guard args.count == 5, let x = Double(args[3]), let y = Double(args[4]),
      (0..<1).contains(x), (0..<1).contains(y) else {
    throw failure("Cần ảnh nguồn, ảnh ra và tọa độ điểm chọn từ 0 đến 1.")
}

let source = URL(fileURLWithPath: args[1])
let destination = URL(fileURLWithPath: args[2])
let handler = VNImageRequestHandler(data: try Data(contentsOf: source))
let request = VNGenerateForegroundInstanceMaskRequest()
try handler.perform([request])
guard let observation = request.results?.first else {
    throw failure("Không thấy người trong ảnh")
}

func instance(atX x: Double, y: Double, in mask: CVPixelBuffer) throws -> Int {
    guard CVPixelBufferGetPixelFormatType(mask) == kCVPixelFormatType_OneComponent8,
          CVPixelBufferLockBaseAddress(mask, .readOnly) == kCVReturnSuccess else {
        throw failure("Không đọc được mặt nạ")
    }
    defer { CVPixelBufferUnlockBaseAddress(mask, .readOnly) }
    guard let base = CVPixelBufferGetBaseAddress(mask) else {
        throw failure("Mặt nạ rỗng")
    }
    let column = Int(x * Double(CVPixelBufferGetWidth(mask)))
    let row = Int(y * Double(CVPixelBufferGetHeight(mask)))
    return Int(base.assumingMemoryBound(to: UInt8.self)[row * CVPixelBufferGetBytesPerRow(mask) + column])
}

let subject = try instance(atX: x, y: y, in: observation.instanceMask)
guard subject > 0 else { throw failure("Điểm chọn nằm ngoài người") }
let matte = try observation.generateMaskedImage(
    ofInstances: IndexSet(integer: subject), from: handler, croppedToInstancesExtent: false
)
let context = CIContext(options: [.useSoftwareRenderer: true])
try context.writePNGRepresentation(
    of: CIImage(cvPixelBuffer: matte), to: destination, format: .RGBA8,
    colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!
)
