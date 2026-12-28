package app.manthan;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Fetches one public page or feed. HTTPS only, bounded in size and time, no cookies. */
final class Net {
    static final class Result {
        int status;
        String etag = "", modified = "";
        byte[] body = new byte[0]; // always UTF-8
    }

    // Enough for the newest episodes of any feed; the parser copes with the cut.
    private static final int MAX_BYTES = 2_500_000;
    private static final int MAX_MS = 25_000;
    private static final String AGENT = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36 Manthan/1.0";
    private static final Pattern CHARSET = Pattern.compile("charset=[\"']?([\\w-]+)", Pattern.CASE_INSENSITIVE);
    private static final Pattern PROLOG = Pattern.compile("^\\s*<\\?xml[^>]*encoding=[\"']([\\w-]+)", Pattern.CASE_INSENSITIVE);

    private Net() { }

    static Result get(String address, String etag, String modified) {
        Result r = new Result();
        HttpURLConnection c = null;
        try {
            URL url = new URL(address);
            for (int hop = 0; ; hop++) {
                if (!"https".equalsIgnoreCase(url.getProtocol())) throw new IOException("https only");
                c = (HttpURLConnection) url.openConnection();
                c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(12_000);
                c.setReadTimeout(15_000);
                c.setRequestProperty("User-Agent", AGENT);
                c.setRequestProperty("Accept", "application/rss+xml, application/atom+xml, application/xml;q=0.9, text/html;q=0.8, */*;q=0.5");
                c.setRequestProperty("Accept-Language", "en-IN,en;q=0.9");
                if (etag != null && !etag.isEmpty()) c.setRequestProperty("If-None-Match", etag);
                if (modified != null && !modified.isEmpty()) c.setRequestProperty("If-Modified-Since", modified);
                int code = c.getResponseCode();
                if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                    String to = c.getHeaderField("Location");
                    if (to == null || hop >= 6) throw new IOException("redirects");
                    URL next = new URL(url, to);
                    // Many feeds still redirect through http; the secure address almost always works.
                    if ("http".equalsIgnoreCase(next.getProtocol())) next = new URL("https" + next.toString().substring(4));
                    c.disconnect();
                    url = next;
                    continue;
                }
                r.status = code;
                break;
            }
            r.etag = text(c.getHeaderField("ETag"));
            r.modified = text(c.getHeaderField("Last-Modified"));
            if (r.status >= 200 && r.status < 300) r.body = utf8(read(c.getInputStream()), c.getContentType());
        } catch (IOException | RuntimeException e) {
            r.status = 0;
            r.body = new byte[0];
        } finally {
            if (c != null) c.disconnect();
        }
        return r;
    }

    private static byte[] read(InputStream in) throws IOException {
        long end = System.currentTimeMillis() + MAX_MS;
        ByteArrayOutputStream out = new ByteArrayOutputStream(1 << 16);
        byte[] buf = new byte[1 << 14];
        try {
            int n;
            while (out.size() < MAX_BYTES && System.currentTimeMillis() < end && (n = in.read(buf)) > 0) out.write(buf, 0, n);
        } catch (IOException e) {
            if (out.size() < 20_000) throw e; // keep a useful partial feed on a weak connection
        } finally {
            in.close();
        }
        return out.toByteArray();
    }

    private static byte[] utf8(byte[] body, String type) {
        String name = null;
        Matcher m = CHARSET.matcher(type == null ? "" : type);
        if (m.find()) name = m.group(1);
        if (name == null) {
            m = PROLOG.matcher(new String(body, 0, Math.min(body.length, 200), StandardCharsets.ISO_8859_1));
            if (m.find()) name = m.group(1);
        }
        if (name == null || "utf-8".equalsIgnoreCase(name) || "utf8".equalsIgnoreCase(name)) return body;
        try {
            return new String(body, Charset.forName(name)).getBytes(StandardCharsets.UTF_8);
        } catch (IllegalArgumentException e) {
            return body;
        }
    }

    private static String text(String s) { return s == null ? "" : s; }
}
