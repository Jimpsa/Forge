package app.forge.fitness;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * The ongoing workout as a live notification (Android's version of the iPhone Live Activity):
 * exercise and set, with the rest countdown (or the workout time) ticking on the lock screen.
 */
@CapacitorPlugin(
    name = "LiveActivity",
    permissions = { @Permission(strings = { Manifest.permission.POST_NOTIFICATIONS }, alias = "notifications") }
)
public class LiveActivityPlugin extends Plugin {
    private static final String CHANNEL = "workout";
    private static final int ID = 4242;

    @PluginMethod
    public void update(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") != PermissionState.GRANTED) {
            // Ask once, at the first workout; if the user says no, never ask again (just no notification).
            if (getPermissionState("notifications") != PermissionState.PROMPT) { call.resolve(); return; }
            requestPermissionForAlias("notifications", call, "afterPermission");
            return;
        }
        show(call);
    }

    @PermissionCallback
    private void afterPermission(PluginCall call) {
        if (getPermissionState("notifications") == PermissionState.GRANTED) show(call); else call.resolve();
    }

    @PluginMethod
    public void end(PluginCall call) {
        NotificationManagerCompat.from(getContext()).cancel(ID);
        call.resolve();
    }

    private void show(PluginCall call) {
        Context ctx = getContext();
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Workout in progress", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Rest timer and current set while you train");
            ch.setShowBadge(false);
            ctx.getSystemService(NotificationManager.class).createNotificationChannel(ch);
        }
        Intent open = ctx.getPackageManager().getLaunchIntentForPackage(ctx.getPackageName());
        PendingIntent tap = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);

        Double restEndsAt = call.getDouble("restEndsAt");
        Double startedAt = call.getDouble("startedAt");
        boolean resting = restEndsAt != null && restEndsAt > System.currentTimeMillis();
        String detail = call.getString("detail", "");
        if (resting) detail = call.getString("restLabel", "Rest") + (detail.isEmpty() ? "" : " · " + detail);

        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_voimo)
            .setColor(0xFFFF7A3D)
            .setContentTitle(call.getString("exercise", "Voimo"))
            .setContentText(detail)
            .setSubText(call.getString("workoutName", ""))
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setContentIntent(tap)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setShowWhen(true)
            .setUsesChronometer(true);
        if (resting) {
            b.setWhen(restEndsAt.longValue()).setChronometerCountDown(true);
        } else if (startedAt != null) {
            b.setWhen(startedAt.longValue()).setChronometerCountDown(false);
        }
        try {
            NotificationManagerCompat.from(ctx).notify(ID, b.build());
        } catch (SecurityException e) { /* notifications not allowed */ }
        call.resolve();
    }
}
