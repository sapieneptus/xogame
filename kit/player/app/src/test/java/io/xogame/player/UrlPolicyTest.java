package io.xogame.player;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class UrlPolicyTest {
    @Test public void allowsOwnOrigin() {
        assertTrue(UrlPolicy.isAllowed(UrlPolicy.START_URL));
        assertTrue(UrlPolicy.isAllowed("https://appassets.androidplatform.net/assets/game/kit/kit.js?x=1#y"));
        assertTrue(UrlPolicy.isAllowed("HTTPS://AppAssets.AndroidPlatform.net/assets/game/a.wav"));
        assertTrue(UrlPolicy.isAllowed("https://appassets.androidplatform.net:443/assets/game/a.png"));
    }

    @Test public void allowsInPageUrls() {
        assertTrue(UrlPolicy.isAllowed("data:image/png;base64,AAAA"));
        assertTrue(UrlPolicy.isAllowed("blob:https://appassets.androidplatform.net/1234-abcd"));
    }

    @Test public void blocksExternalHosts() {
        assertFalse(UrlPolicy.isAllowed("https://example.com/"));
        assertFalse(UrlPolicy.isAllowed("http://appassets.androidplatform.net/assets/game/index.html"));
        assertFalse(UrlPolicy.isAllowed("https://cdnjs.cloudflare.com/ajax/libs/pixi.js/7.4.2/pixi.min.js"));
        assertFalse(UrlPolicy.isAllowed("https://fonts.googleapis.com/css2?family=Space+Grotesk"));
        assertFalse(UrlPolicy.isAllowed("//example.com/x"));
        assertFalse(UrlPolicy.isAllowed("ftp://appassets.androidplatform.net/x"));
    }

    @Test public void blocksLookalikesAndTricks() {
        assertFalse(UrlPolicy.isAllowed("https://appassets.androidplatform.net.evil.com/"));
        assertFalse(UrlPolicy.isAllowed("https://evilappassets.androidplatform.net/"));
        assertFalse(UrlPolicy.isAllowed("https://appassets.androidplatform.net@evil.com/"));
        assertFalse(UrlPolicy.isAllowed("https://evil.com/#@appassets.androidplatform.net"));
        assertFalse(UrlPolicy.isAllowed("https://appassets.androidplatform.net:8443/"));
        assertFalse(UrlPolicy.isAllowed("blob:https://evil.com/1234"));
    }

    @Test public void blocksOtherSchemesAndJunk() {
        assertFalse(UrlPolicy.isAllowed("file:///sdcard/secret.txt"));
        assertFalse(UrlPolicy.isAllowed("content://media/external/images/1"));
        assertFalse(UrlPolicy.isAllowed("intent://scan/#Intent;scheme=zxing;end"));
        assertFalse(UrlPolicy.isAllowed("market://details?id=x"));
        assertFalse(UrlPolicy.isAllowed("javascript:alert(1)"));
        assertFalse(UrlPolicy.isAllowed("about:blank"));
        assertFalse(UrlPolicy.isAllowed("not a url"));
        assertFalse(UrlPolicy.isAllowed(""));
        assertFalse(UrlPolicy.isAllowed(null));
    }
}
