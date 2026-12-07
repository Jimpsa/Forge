// Native barcode scanner for food packages on iPhone, using Apple's own scanner (VisionKit, iOS 16+).
// JS: BarcodeScanner.isSupported() → { supported }, BarcodeScanner.scan() → { value } or { cancelled: true }.
// Errors carry a code: camera_denied (camera not allowed in Settings) or unsupported (older iPhone).
import AVFoundation
import Capacitor
import UIKit
import VisionKit

@objc(BarcodeScanner) // same as jsName: the bridge can then find the plugin by name even if it was never registered
public class BarcodeScannerPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "BarcodeScannerPlugin"
    public let jsName = "BarcodeScanner"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isSupported", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "scan", returnType: CAPPluginReturnPromise),
    ]
    private var keepAlive: AnyObject?

    @objc func isSupported(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if #available(iOS 16.0, *) {
                call.resolve(["supported": DataScannerViewController.isSupported])
            } else {
                call.resolve(["supported": false])
            }
        }
    }

    @objc func scan(_ call: CAPPluginCall) {
        // Ask for the camera first: without it the scanner shows nothing.
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized:
            present(call)
        case .notDetermined:
            AVCaptureDevice.requestAccess(for: .video) { granted in
                if granted { self.present(call) } else { call.reject("Camera access denied", "camera_denied") }
            }
        default:
            call.reject("Camera access denied", "camera_denied")
        }
    }

    private func present(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard #available(iOS 16.0, *), DataScannerViewController.isSupported else {
                call.reject("Barcode scanning is not supported on this device", "unsupported")
                return
            }
            guard DataScannerViewController.isAvailable else {
                call.reject("Camera access denied", "camera_denied")
                return
            }
            let scanner = DataScannerViewController(
                recognizedDataTypes: [.barcode(symbologies: [.ean13, .ean8, .upce])],
                qualityLevel: .balanced,
                recognizesMultipleItems: false,
                isHighFrameRateTrackingEnabled: false,
                isHighlightingEnabled: true
            )
            let nav = UINavigationController(rootViewController: scanner)
            nav.modalPresentationStyle = .fullScreen
            let delegate = ScanDelegate { [weak self, weak nav] value in
                nav?.dismiss(animated: true)
                if let value = value {
                    call.resolve(["value": value])
                } else {
                    call.resolve(["cancelled": true])
                }
                self?.keepAlive = nil
            }
            scanner.delegate = delegate
            scanner.navigationItem.rightBarButtonItem = UIBarButtonItem(systemItem: .cancel, primaryAction: UIAction { _ in delegate.finish(nil) })
            self.keepAlive = delegate
            // Present from the topmost screen (the web view may already be showing something).
            var top = self.bridge?.viewController
            while let shown = top?.presentedViewController { top = shown }
            guard let host = top else {
                call.reject("Scanner could not open", "failed")
                self.keepAlive = nil
                return
            }
            host.present(nav, animated: true) {
                do {
                    try scanner.startScanning()
                } catch {
                    nav.dismiss(animated: true)
                    self.keepAlive = nil
                    call.reject("Scanner could not start: \(error.localizedDescription)", "failed")
                }
            }
        }
    }
}

@available(iOS 16.0, *)
final class ScanDelegate: NSObject, DataScannerViewControllerDelegate {
    private let done: (String?) -> Void
    private var finished = false

    init(done: @escaping (String?) -> Void) { self.done = done }

    func finish(_ value: String?) {
        guard !finished else { return }
        finished = true
        done(value)
    }

    func dataScanner(_ dataScanner: DataScannerViewController, didAdd addedItems: [RecognizedItem], allItems: [RecognizedItem]) {
        for item in addedItems {
            if case .barcode(let barcode) = item, let value = barcode.payloadStringValue {
                dataScanner.stopScanning()
                finish(value)
                return
            }
        }
    }

    func dataScanner(_ dataScanner: DataScannerViewController, didTapOn item: RecognizedItem) {
        if case .barcode(let barcode) = item, let value = barcode.payloadStringValue { finish(value) }
    }

    func dataScanner(_ dataScanner: DataScannerViewController, becameUnavailableWithError error: DataScannerViewController.ScanningUnavailable) {
        finish(nil)
    }
}
