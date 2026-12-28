package app.manthan;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.drawable.Icon;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

/**
 * Keeps podcasts playing with the screen off and puts controls on the lock screen. The sound itself
 * comes from the page; this service holds the process awake and passes button presses back.
 */
public final class PlayerService extends Service {
    static volatile boolean running;
    private static final String CHANNEL = "player";
    private static final int ID = 7;
    private static final long PAUSED_LIMIT = 10 * 60_000L;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable giveUp = new Runnable() { @Override public void run() { stopSelf(); } };
    private MediaSession session;
    private PowerManager.WakeLock wake;
    private String title = "", by = "";
    private boolean playing;

    @Override public void onCreate() {
        super.onCreate();
        running = true;
        NotificationChannel c = new NotificationChannel(CHANNEL, "Playing now", NotificationManager.IMPORTANCE_LOW);
        c.setShowBadge(false);
        getSystemService(NotificationManager.class).createNotificationChannel(c);
        wake = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "manthan:audio");
        wake.setReferenceCounted(false);
        session = new MediaSession(this, "Manthan");
        session.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { MainActivity.command("play"); }
            @Override public void onPause() { MainActivity.command("pause"); }
            @Override public void onStop() { MainActivity.command("pause"); }
            @Override public void onRewind() { MainActivity.command("back"); }
            @Override public void onFastForward() { MainActivity.command("forward"); }
            @Override public void onSkipToPrevious() { MainActivity.command("back"); }
            @Override public void onSkipToNext() { MainActivity.command("forward"); }
            @Override public void onSeekTo(long ms) { MainActivity.command("seek:" + ms / 1000); }
        });
        session.setActive(true);
        show(); // at once: a start followed quickly by a stop must never miss Android's deadline
    }

    private void show() {
        if (Build.VERSION.SDK_INT >= 29) startForeground(ID, build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(ID, build());
    }

    @Override public int onStartCommand(Intent i, int flags, int startId) {
        if (i != null && i.getAction() != null) {
            MainActivity.command(i.getAction());
        } else if (i != null) {
            playing = i.getBooleanExtra("playing", false);
            if (i.getStringExtra("title") != null) title = i.getStringExtra("title");
            if (i.getStringExtra("by") != null) by = i.getStringExtra("by");
            session.setMetadata(new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE, title)
                .putString(MediaMetadata.METADATA_KEY_ARTIST, by).putLong(MediaMetadata.METADATA_KEY_DURATION, i.getLongExtra("dur", 0)).build());
            session.setPlaybackState(new PlaybackState.Builder()
                .setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_REWIND
                    | PlaybackState.ACTION_FAST_FORWARD | PlaybackState.ACTION_SEEK_TO | PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS)
                .setState(playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, i.getLongExtra("pos", 0), playing ? 1f : 0f).build());
        }
        show();
        handler.removeCallbacks(giveUp);
        if (playing) wake.acquire(6 * 3600_000L);
        else { if (wake.isHeld()) wake.release(); handler.postDelayed(giveUp, PAUSED_LIMIT); }
        return START_NOT_STICKY;
    }

    private Notification build() {
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return new Notification.Builder(this, CHANNEL).setSmallIcon(R.drawable.ic_note).setContentTitle(title).setContentText(by)
            .setContentIntent(open).setOngoing(playing).setShowWhen(false).setVisibility(Notification.VISIBILITY_PUBLIC)
            .setColor(getColor(R.color.pop)).setCategory(Notification.CATEGORY_TRANSPORT)
            .addAction(action("back", R.drawable.ic_back, "Back 15 seconds"))
            .addAction(playing ? action("pause", R.drawable.ic_pause, "Pause") : action("play", R.drawable.ic_play, "Play"))
            .addAction(action("forward", R.drawable.ic_fwd, "Forward 30 seconds"))
            .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0, 1, 2)).build();
    }
    private Notification.Action action(String name, int icon, String label) {
        PendingIntent p = PendingIntent.getService(this, name.hashCode(), new Intent(this, PlayerService.class).setAction(name), PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Action.Builder(Icon.createWithResource(this, icon), label, p).build();
    }

    @Override public void onTaskRemoved(Intent root) { stopSelf(); }
    @Override public void onDestroy() {
        running = false;
        handler.removeCallbacksAndMessages(null);
        if (wake.isHeld()) wake.release();
        session.release();
        super.onDestroy();
    }
    @Override public IBinder onBind(Intent i) { return null; }
}
