// Native barcode scanner for food packages on iPhone, using Apple's own scanner (VisionKit, iOS 16+).
// JS: BarcodeScanner.isSupported() → { supported }, BarcodeScanner.scan() → { value } or { cancelled: true }.
import Capacitor
import UIKit
import VisionKit

@objc(BarcodeScannerPlugin)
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
        DispatchQueue.main.async {
            guard #available(iOS 16.0, *), DataScannerViewController.isSupported else {
                call.reject("Barcode scanning is not supported on this device")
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
            self.bridge?.viewController?.present(nav, animated: true) {
                do {
                    try scanner.startScanning()
                } catch {
                    delegate.finish(nil)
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
