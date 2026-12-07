package io.github.superjbgit.examlet;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

public final class MainActivity extends Activity {
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Intent study = new Intent(Intent.ACTION_VIEW,
                Uri.parse("https://superjbgit.github.io/examlet/?android=1"));
        study.addCategory(Intent.CATEGORY_BROWSABLE);
        // Browsers supporting Custom Tabs render within the app task and share their profile.
        Bundle options = new Bundle();
        options.putBinder("android.support.customtabs.extra.SESSION", null);
        study.putExtras(options);
        study.putExtra("android.support.customtabs.extra.TOOLBAR_COLOR", 0xff24253d);
        try {
            startActivity(study);
            finish();
        } catch (ActivityNotFoundException missingBrowser) {
            new AlertDialog.Builder(this).setMessage("Install or enable an Android browser to open Examlet.")
                    .setPositiveButton(android.R.string.ok, (dialog, which) -> finish())
                    .setOnCancelListener(dialog -> finish()).show();
        }
    }
}
