package dev.w22ndc.client;

import java.net.URI;
import java.util.Locale;
import java.util.regex.Pattern;

record RoomInvitation(String code, boolean publicServer) {
    static final String ORIGIN = "https://w22ndc.sknt.ru";
    private static final Pattern CODE = Pattern.compile("[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}");

    private static final Pattern INVITE = Pattern.compile("/mcp/(?:(?:watch|play|room)/)?(" + CODE.pattern() + ")/?");

    static RoomInvitation parse(String input, boolean allowCode) {
        if (input == null || input.length() > 128) return null;
        String value = input.trim();
        String code = value.toUpperCase(Locale.ROOT);
        if (allowCode && CODE.matcher(code).matches()) return new RoomInvitation(code, false);
        try {
            URI uri = URI.create(value);
            String fragment = uri.getRawFragment();
            if (value.startsWith(ORIGIN + "/mcp/") && fragment == null && uri.getRawQuery() == null) {
                var match = INVITE.matcher(uri.getRawPath());
                if (match.matches()) return new RoomInvitation(match.group(1), true);
            }
            if ("https".equals(uri.getScheme()) && "w22ndc.sknt.ru".equals(uri.getRawAuthority())
                    && "/join/".equals(uri.getRawPath()) && uri.getRawQuery() == null
                    && fragment != null && CODE.matcher(fragment).matches()) {
                return new RoomInvitation(fragment, true);
            }
        } catch (IllegalArgumentException ignored) {
            // An unrecognized QR is handled by the scanner UI.
        }
        return null;
    }
}
