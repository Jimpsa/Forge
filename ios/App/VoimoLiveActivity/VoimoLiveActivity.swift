// Live Activity for an ongoing workout: rest countdown in the Dynamic Island, exercise and set on the lock screen.
// Timers are drawn by the system from dates, so they keep running while the app is in the background.
import ActivityKit
import SwiftUI
import WidgetKit

private let accent = Color(red: 1.0, green: 0.478, blue: 0.239)      // Voimo orange #FF7A3D
private let background = Color(red: 0.071, green: 0.063, blue: 0.078) // #121014

@main
struct VoimoLiveActivityBundle: WidgetBundle {
    var body: some Widget { VoimoWorkoutLiveActivity() }
}

private func resting(_ s: WorkoutActivityAttributes.ContentState) -> ClosedRange<Date>? {
    guard let start = s.restStartedAt, let end = s.restEndsAt, end > Date(), start < end else { return nil }
    return start...end
}

struct VoimoWorkoutLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: WorkoutActivityAttributes.self) { context in
            LockScreenView(attributes: context.attributes, state: context.state)
                .activityBackgroundTint(background)
                .activitySystemActionForegroundColor(accent)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Label(context.attributes.workoutName, systemImage: "dumbbell.fill")
                        .font(.caption.weight(.semibold)).foregroundStyle(accent).lineLimit(1)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text(context.attributes.startedAt, style: .timer)
                        .font(.caption).monospacedDigit().foregroundStyle(.secondary)
                        .multilineTextAlignment(.trailing).frame(maxWidth: 64, alignment: .trailing)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(alignment: .leading, spacing: 6) {
                        HStack(alignment: .firstTextBaseline) {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(context.state.exercise).font(.headline).lineLimit(1)
                                Text(context.state.detail).font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
                            }
                            Spacer()
                            if let rest = resting(context.state) {
                                Text(timerInterval: rest, countsDown: true)
                                    .font(.title2.weight(.bold)).monospacedDigit().foregroundStyle(accent)
                                    .multilineTextAlignment(.trailing).frame(width: 80, alignment: .trailing)
                            }
                        }
                        if let rest = resting(context.state) {
                            ProgressView(timerInterval: rest, countsDown: true) { EmptyView() } currentValueLabel: { EmptyView() }
                                .tint(accent)
                        }
                    }
                }
            } compactLeading: {
                Image(systemName: "dumbbell.fill").foregroundStyle(accent)
            } compactTrailing: {
                if let rest = resting(context.state) {
                    Text(timerInterval: rest, countsDown: true)
                        .monospacedDigit().foregroundStyle(accent).frame(width: 42)
                } else {
                    Text(context.attributes.startedAt, style: .timer)
                        .monospacedDigit().frame(width: 48)
                }
            } minimal: {
                Image(systemName: resting(context.state) == nil ? "dumbbell.fill" : "timer").foregroundStyle(accent)
            }
            .keylineTint(accent)
        }
    }
}

private struct LockScreenView: View {
    let attributes: WorkoutActivityAttributes
    let state: WorkoutActivityAttributes.ContentState

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 12) {
                ZStack {
                    Circle().stroke(accent, lineWidth: 3)
                    Image(systemName: "dumbbell.fill").font(.system(size: 16, weight: .bold)).foregroundStyle(accent)
                }
                .frame(width: 40, height: 40)
                VStack(alignment: .leading, spacing: 2) {
                    Text(state.exercise).font(.headline).foregroundStyle(.white).lineLimit(1)
                    Text(state.detail).font(.subheadline).foregroundStyle(.white.opacity(0.7)).lineLimit(1)
                }
                Spacer()
                VStack(alignment: .trailing, spacing: 2) {
                    if let rest = resting(state) {
                        Text(state.restLabel).font(.caption2).foregroundStyle(.white.opacity(0.7))
                        Text(timerInterval: rest, countsDown: true)
                            .font(.title2.weight(.bold)).monospacedDigit().foregroundStyle(accent)
                            .multilineTextAlignment(.trailing).frame(width: 84, alignment: .trailing)
                    } else {
                        Text(state.workoutLabel).font(.caption2).foregroundStyle(.white.opacity(0.7))
                        Text(attributes.startedAt, style: .timer)
                            .font(.title3.weight(.semibold)).monospacedDigit().foregroundStyle(.white)
                            .multilineTextAlignment(.trailing).frame(width: 84, alignment: .trailing)
                    }
                }
            }
            if let rest = resting(state) {
                ProgressView(timerInterval: rest, countsDown: true) { EmptyView() } currentValueLabel: { EmptyView() }
                    .tint(accent)
            }
        }
        .padding(16)
    }
}
