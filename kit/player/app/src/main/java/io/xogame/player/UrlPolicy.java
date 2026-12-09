package io.xogame.player;

import java.net.URI;

/** Decides which URLs the game may load. Only the app's own virtual origin, plus in-page data:/blob: URLs. */
final class UrlPolicy {
    static final String HOST = "appassets.androidplatform.net";
    static final String START_URL = "https://" + HOST + "/assets/game/index.html";

    private UrlPolicy() {}

    static boolean isAllowed(String url) {
        if (url == null) return false;
        final URI uri;
        try {
            uri = new URI(url);
        } catch (Exception e) {
            return false;
        }
        String scheme = uri.getScheme();
        if (scheme == null) return false;
        scheme = scheme.toLowerCase(java.util.Locale.ROOT);
        if (scheme.equals("data")) return true;
        if (scheme.equals("blob")) {
            // blob:https://host/uuid  -> judge the origin it names
            String rest = uri.getRawSchemeSpecificPart();
            return rest != null && isAllowed(rest);
        }
        // Reject user-info tricks like https://appassets.androidplatform.net@evil.com/
        return scheme.equals("https")
                && uri.getRawUserInfo() == null
                && HOST.equalsIgnoreCase(uri.getHost())
                && (uri.getPort() == -1 || uri.getPort() == 443);
    }
}
