package app.manthan;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.drawable.Icon;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.Calendar;

/**
 * Shows reminders without the app being open. The page decides the times and the words (see
 * core/notify.js) and stores them here; this class wakes up, picks the message whose time window is
 * open, and sets the next alarm. Alarms are inexact on purpose: a few minutes late costs nothing and
 * needs no special permission.
 */
public final class ReminderReceiver extends BroadcastReceiver {
    private static final String FIRE = "app.manthan.FIRE.", SNOOZE = "app.manthan.SNOOZE", SNOOZED = "app.manthan.SNOOZED";
    private static final String[] KINDS = {"daily", "follow", "recall", "weekly"};
    private static final int SNOOZE_CODE = 20, TODAY = 3, RECALL = 4, WEEK = 5;
    private static final long HOUR = 3_600_000L;

    /** Replace the whole schedule. */
    static void set(Context c, String json) {
        if (json.equals(prefs(c).getString("plan", ""))) return;
        prefs(c).edit().putString("plan", json).apply();
        JSONObject plan = plan(c);
        if (plan != null && plan.optBoolean("finished")) { manager(c).cancel(TODAY); snooze(c, 0); }
        scheduleAll(c);
    }

    static void test(Context c) { show(c, "daily", "This is how reminders look", "Tap to open today’s set.", true); }

    static void channels(Context c) {
        NotificationManager nm = manager(c);
        nm.createNotificationChannel(channel("today", "Today’s set", "Your daily reminder and one follow-up", NotificationManager.IMPORTANCE_DEFAULT));
        nm.createNotificationChannel(channel("recall", "Notes to recall", "When something you learned is worth remembering again", NotificationManager.IMPORTANCE_LOW));
        nm.createNotificationChannel(channel("week", "Weekly summary", "Sunday evening", NotificationManager.IMPORTANCE_LOW));
        nm.deleteNotificationChannel("daily"); // from version 1.0
    }
    private static NotificationChannel channel(String id, String name, String about, int importance) {
        NotificationChannel n = new NotificationChannel(id, name, importance);
        n.setDescription(about);
        return n;
    }

    @Override public void onReceive(Context c, Intent i) {
        String a = i.getAction() == null ? "" : i.getAction();
        if (a.equals(SNOOZE)) {
            manager(c).cancel(TODAY);
            snooze(c, System.currentTimeMillis() + HOUR);
            return;
        }
        if (a.equals(SNOOZED)) fire(c, "daily");
        else if (a.startsWith(FIRE)) fire(c, a.substring(FIRE.length()));
        // Restart, update, new time zone or clock change: every alarm is set again from the saved plan.
        scheduleAll(c);
    }

    private static void fire(Context c, String kind) {
        JSONObject plan = plan(c);
        JSONArray list = plan == null || plan.optJSONObject("say") == null ? null : plan.optJSONObject("say").optJSONArray(kind);
        long now = System.currentTimeMillis();
        for (int k = 0; list != null && k < list.length(); k++) {
            JSONObject m = list.optJSONObject(k);
            if (m == null || now < m.optLong("from") || now >= m.optLong("to")) continue;
            show(c, kind, m.optString("title"), m.optString("text"), false);
            return;
        }
    }

    private static void show(Context c, String kind, String title, String text, boolean test) {
        channels(c);
        boolean today = kind.equals("daily") || kind.equals("follow");
        String channel = today ? "today" : kind.equals("recall") ? "recall" : "week";
        int id = today ? TODAY : kind.equals("recall") ? RECALL : WEEK;
        String go = today ? "next" : kind.equals("recall") ? "recall" : "notebook";
        Notification.Builder b = new Notification.Builder(c, channel).setSmallIcon(R.drawable.ic_note).setColor(c.getColor(R.color.pop))
            .setContentTitle(title).setContentText(text).setStyle(new Notification.BigTextStyle().bigText(text))
            .setContentIntent(open(c, go)).setAutoCancel(true).setCategory(Notification.CATEGORY_REMINDER);
        if (today && !test) {
            Icon icon = Icon.createWithResource(c, R.drawable.ic_note);
            b.addAction(new Notification.Action.Builder(icon, "Start", open(c, "start")).build());
            b.addAction(new Notification.Action.Builder(icon, "In an hour", broadcast(c, SNOOZE, 30)).build());
        }
        manager(c).notify(id, b.build());
    }
    private static PendingIntent open(Context c, String go) {
        Intent i = new Intent(c, MainActivity.class).setAction("app.manthan.GO." + go).putExtra("go", go).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }
    private static PendingIntent broadcast(Context c, String action, int code) {
        return PendingIntent.getBroadcast(c, code, new Intent(c, ReminderReceiver.class).setAction(action), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    // ---- alarms
    private static void scheduleAll(Context c) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        JSONObject plan = plan(c);
        JSONArray alarms = plan == null ? null : plan.optJSONArray("alarms");
        for (int k = 0; k < KINDS.length; k++) {
            PendingIntent p = broadcast(c, FIRE + KINDS[k], k + 1);
            am.cancel(p);
            for (int j = 0; alarms != null && j < alarms.length(); j++) {
                JSONObject a = alarms.optJSONObject(j);
                if (a == null || !KINDS[k].equals(a.optString("kind"))) continue;
                long at = next(a.optInt("h", -1), a.optInt("m"), a.optJSONArray("days"), System.currentTimeMillis());
                if (at > 0) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
            }
        }
        long later = prefs(c).getLong("snooze", 0);
        if (later > System.currentTimeMillis()) snooze(c, later); // a restart must not lose it
    }
    private static void snooze(Context c, long at) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent p = broadcast(c, SNOOZED, SNOOZE_CODE);
        am.cancel(p);
        prefs(c).edit().putLong("snooze", at).apply();
        if (at > 0) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
    }
    /** The next allowed weekday at this time, at least a minute away. Sunday is 0. */
    static long next(int h, int m, JSONArray days, long now) {
        if (h < 0 || h > 23 || days == null || days.length() == 0) return 0;
        Calendar c = Calendar.getInstance();
        c.setTimeInMillis(now);
        c.set(Calendar.HOUR_OF_DAY, h); c.set(Calendar.MINUTE, m); c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0);
        for (int k = 0; k < 8; k++, c.add(Calendar.DAY_OF_YEAR, 1)) {
            if (c.getTimeInMillis() < now + 60_000) continue;
            int d = c.get(Calendar.DAY_OF_WEEK) - 1;
            for (int j = 0; j < days.length(); j++) if (days.optInt(j, -1) == d) return c.getTimeInMillis();
        }
        return 0;
    }

    private static NotificationManager manager(Context c) { return c.getSystemService(NotificationManager.class); }
    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("reminders", Context.MODE_PRIVATE); }
    private static JSONObject plan(Context c) {
        try { return new JSONObject(prefs(c).getString("plan", "")); } catch (JSONException e) { return null; }
    }
}
