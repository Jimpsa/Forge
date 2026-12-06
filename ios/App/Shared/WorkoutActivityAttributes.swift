// Data shared by the app and the Live Activity widget (Dynamic Island and lock screen) during a workout.
import ActivityKit
import Foundation

struct WorkoutActivityAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        var exercise: String        // "Bench Press"
        var detail: String          // "Set 3/4 · 80 kg × 6"
        var restStartedAt: Date?    // set while resting between sets
        var restEndsAt: Date?
        var restLabel: String       // localized "Rest"
        var workoutLabel: String    // localized "Workout"
    }
    var workoutName: String
    var startedAt: Date
}
