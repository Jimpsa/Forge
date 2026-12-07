// The app's web view; registers Voimo's own native plugins.
import Capacitor
import UIKit

class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(LiveActivityPlugin())
        bridge?.registerPluginInstance(BarcodeScannerPlugin())
    }
}
