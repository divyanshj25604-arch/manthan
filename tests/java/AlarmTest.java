package app.manthan;
import org.json.JSONArray;
import java.util.Calendar;
public class AlarmTest {
    static long t(int mo, int d, int h, int m) { Calendar c = Calendar.getInstance(); c.clear(); c.set(2026, mo - 1, d, h, m, 0); return c.getTimeInMillis(); }
    static void eq(String n, long a, long b) { if (a != b) { System.out.println("FAIL " + n + " " + new java.util.Date(a) + " wanted " + new java.util.Date(b)); System.exit(1); } System.out.println("ok   " + n); }
    public static void main(String[] x) throws Exception {
        JSONArray all = new JSONArray("[0,1,2,3,4,5,6]");
        eq("later today", ReminderReceiver.next(21, 30, all, t(12, 29, 9, 0)), t(12, 29, 21, 30));
        eq("already past", ReminderReceiver.next(21, 30, all, t(12, 29, 21, 30)), t(12, 30, 21, 30));
        eq("fired a little early", ReminderReceiver.next(21, 30, all, t(12, 29, 21, 30) - 30000), t(12, 30, 21, 30));
        eq("only Sunday", ReminderReceiver.next(18, 0, new JSONArray("[0]"), t(12, 29, 9, 0)), t(12, 27 + 7, 18, 0));
        eq("same weekday, past: a week on", ReminderReceiver.next(8, 0, new JSONArray("[2]"), t(12, 29, 9, 0)), t(12, 36, 8, 0));
        eq("over a month end", ReminderReceiver.next(0, 30, all, t(11, 30, 23, 0)), t(12, 1, 0, 30));
        eq("no days", ReminderReceiver.next(8, 0, new JSONArray(), 0), 0);
        eq("bad hour", ReminderReceiver.next(-1, 0, all, 0), 0);
    }
}
