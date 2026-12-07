// Starts, updates and ends the workout Live Activity (Dynamic Island + lock screen) for the web app.
// JS: LiveActivity.update({ workoutName, startedAt, exercise, detail, restStartedAt?, restEndsAt?, restLabel, workoutLabel }) / end().
import ActivityKit
import Capacitor
import Foundation

@objc(LiveActivity) // same as jsName: the bridge can then find the plugin by name even if it was never registered
public class LiveActivityPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "LiveActivityPlugin"
    public let jsName = "LiveActivity"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "end", returnType: CAPPluginReturnPromise),
    ]

    private func date(_ call: CAPPluginCall, _ key: String) -> Date? {
        guard let ms = call.getDouble(key) else { return nil }
        return Date(timeIntervalSince1970: ms / 1000)
    }

    @objc func isAvailable(_ call: CAPPluginCall) {
        if #available(iOS 16.2, *) {
            call.resolve(["available": ActivityAuthorizationInfo().areActivitiesEnabled])
        } else {
            call.resolve(["available": false])
        }
    }

    @objc func update(_ call: CAPPluginCall) {
        guard #available(iOS 16.2, *) else { call.resolve(); return }
        let startedAt = date(call, "startedAt") ?? Date()
        let state = WorkoutActivityAttributes.ContentState(
            exercise: call.getString("exercise") ?? "",
            detail: call.getString("detail") ?? "",
            restStartedAt: date(call, "restStartedAt"),
            restEndsAt: date(call, "restEndsAt"),
            restLabel: call.getString("restLabel") ?? "Rest",
            workoutLabel: call.getString("workoutLabel") ?? "Workout"
        )
        let name = call.getString("workoutName") ?? "Workout"
        Task {
            let current = Activity<WorkoutActivityAttributes>.activities
            if let activity = current.first(where: { abs($0.attributes.startedAt.timeIntervalSince(startedAt)) < 1 && $0.attributes.workoutName == name }) {
                await activity.update(ActivityContent(state: state, staleDate: nil))
                call.resolve()
                return
            }
            // A different (or finished) workout: close old activities, then start this one.
            for activity in current { await activity.end(nil, dismissalPolicy: .immediate) }
            guard ActivityAuthorizationInfo().areActivitiesEnabled else { call.resolve(); return }
            do {
                _ = try Activity.request(
                    attributes: WorkoutActivityAttributes(workoutName: name, startedAt: startedAt),
                    content: ActivityContent(state: state, staleDate: nil),
                    pushType: nil
                )
                call.resolve()
            } catch {
                call.reject(error.localizedDescription)
            }
        }
    }

    @objc func end(_ call: CAPPluginCall) {
        guard #available(iOS 16.2, *) else { call.resolve(); return }
        Task {
            for activity in Activity<WorkoutActivityAttributes>.activities { await activity.end(nil, dismissalPolicy: .immediate) }
            call.resolve()
        }
    }
}
