package lk.gallepulse.visitor;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(LookPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // Before the page has drawn anything, so no white is ever visible.
        LookPlugin.paint(this, getBridge() == null ? null : getBridge().getWebView());
    }
}
