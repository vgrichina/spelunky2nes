// sound: writes the Chromatic's own USB sound to stdout as 16-bit stereo at 48000 Hz until it is ended. It opens no other device.
import AVFoundation
final class Out: NSObject, AVCaptureAudioDataOutputSampleBufferDelegate {
  func captureOutput(_ o: AVCaptureOutput, didOutput b: CMSampleBuffer, from c: AVCaptureConnection) {
    guard let d = CMSampleBufferGetDataBuffer(b) else { return }
    var bytes = [UInt8](repeating: 0, count: CMBlockBufferGetDataLength(d))
    CMBlockBufferCopyDataBytes(d, atOffset: 0, dataLength: bytes.count, destination: &bytes)
    FileHandle.standardOutput.write(Data(bytes))
  }
}
let found = AVCaptureDevice.DiscoverySession(deviceTypes: [.external, .microphone], mediaType: .audio, position: .unspecified).devices
guard let device = found.first(where: { $0.localizedName == "Chromatic - Player 01" }) else { FileHandle.standardError.write("no sound from the Chromatic: is it on?\n".data(using: .utf8)!); exit(1) }
let f = device.activeFormat.formatDescription.audioStreamBasicDescription!
FileHandle.standardError.write("device format: \(f.mSampleRate) Hz, \(f.mChannelsPerFrame) channels, \(f.mBitsPerChannel) bits\n".data(using: .utf8)!)
let session = AVCaptureSession(), output = AVCaptureAudioDataOutput(), out = Out()
session.addInput(try AVCaptureDeviceInput(device: device))
output.audioSettings = [AVFormatIDKey: kAudioFormatLinearPCM, AVSampleRateKey: 48000, AVNumberOfChannelsKey: 2, AVLinearPCMBitDepthKey: 16, AVLinearPCMIsFloatKey: false, AVLinearPCMIsBigEndianKey: false, AVLinearPCMIsNonInterleaved: false]
output.setSampleBufferDelegate(out, queue: DispatchQueue(label: "sound"))
session.addOutput(output); session.startRunning(); RunLoop.main.run()
