package local.boussole.dor;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(BoussolePlugin.class);   // téléchargements et partage vers les réseaux
        super.onCreate(savedInstanceState);
    }
}
