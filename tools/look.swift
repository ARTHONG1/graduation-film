import Foundation
import Vision
// 로컬 macOS Vision으로 화면 속 글자와 얼굴의 자리를 잰다. swift tools/look.swift a.jpg ...  자리는 왼쪽 위 기준 백분율(x0-x1, y0-y1)
func box(_ b: CGRect) -> String { String(format: "x%.0f-%.0f y%.0f-%.0f", b.minX * 100, b.maxX * 100, (1 - b.maxY) * 100, (1 - b.minY) * 100) }
for path in CommandLine.arguments.dropFirst() {
  let h = VNImageRequestHandler(url: URL(fileURLWithPath: path)), f = VNDetectFaceRectanglesRequest(), t = VNRecognizeTextRequest(), s = VNGenerateAttentionBasedSaliencyImageRequest()
  t.recognitionLanguages = ["ko-KR", "en-US"]; t.usesLanguageCorrection = false; t.minimumTextHeight = 0.008
  do { try h.perform([f, t, s])
    print("\((path as NSString).lastPathComponent)")
    for r in t.results ?? [] { if let c = r.topCandidates(1).first { print("  글 「\(c.string)」 \(box(r.boundingBox)) \(String(format: "%.1f", c.confidence))") } }
    let F = (f.results ?? []).map { box($0.boundingBox) }; if !F.isEmpty { print("  얼굴 \(F.count): " + F.prefix(8).joined(separator: " | ")) }
    if let q = s.results?.first?.salientObjects { print("  시선 " + q.map { box($0.boundingBox) }.joined(separator: " | ")) }
  } catch { print(path, "ERR", error) }
}
