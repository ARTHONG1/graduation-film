import Foundation
import Vision
// 로컬 macOS Vision으로 이미지의 사람 수, 장면 분류, 글자를 확인한다.
for path in CommandLine.arguments.dropFirst() {
  let h = VNImageRequestHandler(url: URL(fileURLWithPath: path))
  let c = VNClassifyImageRequest(), p = VNDetectHumanRectanglesRequest(), t = VNRecognizeTextRequest()
  p.upperBodyOnly = false
  t.recognitionLanguages = ["ko-KR", "en-US"]
  do {
    try h.perform([c, p, t])
    let labels = (c.results ?? []).filter { $0.confidence > 0.25 }.prefix(9).map { "\($0.identifier):\(String(format: "%.2f", $0.confidence))" }.joined(separator: " ")
    let text = (t.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: " / ")
    print("\((path as NSString).lastPathComponent) people=\(p.results?.count ?? 0) | \(labels) | text: \(text)")
  } catch { print(path, "ERR", error) }
}
