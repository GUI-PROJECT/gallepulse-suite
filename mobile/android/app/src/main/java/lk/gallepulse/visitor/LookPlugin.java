package lk.gallepulse.visitor;

import android.app.Activity;
import android.app.UiModeManager;
import android.content.Context;
import android.os.Build;
import android.view.View;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Gives the native window the same Day or Night colour as the page. The rule is the
 * one in src/theme/rule.js: Day is 06:00 to 18:00 in Galle, which is always UTC+05:30.
 */
@CapacitorPlugin(name = "Look")
public class LookPlugin extends Plugin {

    private static final String STORE = "look";
    private static final String CHOICE = "choice";

    @PluginMethod
    public void set(PluginCall call) {
        String choice = call.getString(CHOICE, "auto");
        getContext().getSharedPreferences(STORE, Context.MODE_PRIVATE).edit().putString(CHOICE, choice).apply();
        Activity activity = getActivity();
        activity.runOnUiThread(() -> {
            paint(activity, getBridge().getWebView());
            call.resolve();
        });
    }

    static boolean isNight(Context context) {
        String choice = context.getSharedPreferences(STORE, Context.MODE_PRIVATE).getString(CHOICE, "auto");
        if ("day".equals(choice)) return false;
        if ("night".equals(choice)) return true;
        long hour = ((System.currentTimeMillis() + 19800000L) / 3600000L) % 24;
        return hour < 6 || hour >= 18;
    }

    static void paint(Activity activity, View webView) {
        boolean night = isNight(activity);
        int colour = activity.getColor(night ? R.color.page_night : R.color.page_day);
        activity.getWindow().getDecorView().setBackgroundColor(colour);
        if (webView != null) webView.setBackgroundColor(colour);
        // Android 12 and newer remember this for the next launch splash.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            UiModeManager manager = activity.getSystemService(UiModeManager.class);
            if (manager != null) manager.setApplicationNightMode(night ? UiModeManager.MODE_NIGHT_YES : UiModeManager.MODE_NIGHT_NO);
        }
    }
}
