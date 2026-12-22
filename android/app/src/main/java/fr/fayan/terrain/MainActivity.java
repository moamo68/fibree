package fr.fayan.terrain;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.view.WindowInsets;
import android.widget.FrameLayout;
import android.widget.Toast;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    private static final String HOME = "file:///android_asset/index.html";
    private static final int EXPORT = 10, IMPORT = 11, LIMIT = 2_000_000;
    private WebView web;
    private String pendingBackup;

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(17,44,46));
        web = new WebView(this);
        root.addView(web, new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        getWindow().setStatusBarColor(Color.rgb(17,44,46));
        getWindow().setNavigationBarColor(Color.rgb(17,44,46));
        if (android.os.Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets a = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(a.left,a.top,a.right,a.bottom);
                return insets;
            });
            root.requestApplyInsets();
        }
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setBlockNetworkLoads(true);
        web.getSettings().setJavaScriptCanOpenWindowsAutomatically(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) {
                return !r.getUrl().toString().equals(HOME);
            }
        });
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new BackupBridge(), "FayanAndroid");
        web.loadUrl(HOME);
    }

    private void message(String text) {
        Toast.makeText(this,text,Toast.LENGTH_LONG).show();
    }

    class BackupBridge {
        @JavascriptInterface public void exportBackup(String json) {
            runOnUiThread(() -> {
                if (json == null || json.getBytes(StandardCharsets.UTF_8).length > LIMIT) { message("Sauvegarde trop volumineuse."); return; }
                pendingBackup = json;
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("application/json");
                i.putExtra(Intent.EXTRA_TITLE,"fayan-terrain-sauvegarde.json");
                try { startActivityForResult(i,EXPORT); } catch (Exception e) { message("Aucun gestionnaire de fichiers."); }
            });
        }
        @JavascriptInterface public void importBackup() {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                try { startActivityForResult(i,IMPORT); } catch (Exception e) { message("Aucun gestionnaire de fichiers."); }
            });
        }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request,result,data);
        if (result != RESULT_OK || data == null || data.getData() == null) { if (request==EXPORT) pendingBackup=null; return; }
        Uri uri=data.getData();
        try {
            if (request==EXPORT && pendingBackup!=null) {
                try(OutputStream out=getContentResolver().openOutputStream(uri,"wt")) {
                    if(out==null) throw new Exception("Fichier inaccessible");
                    out.write(pendingBackup.getBytes(StandardCharsets.UTF_8));
                }
                message("Sauvegarde enregistrée.");
            } else if (request==IMPORT) {
                try(InputStream in=getContentResolver().openInputStream(uri); ByteArrayOutputStream out=new ByteArrayOutputStream()) {
                    if(in==null) throw new Exception("Fichier inaccessible");
                    byte[] buf=new byte[8192]; int n;
                    while((n=in.read(buf))!=-1) { if(out.size()+n>LIMIT) throw new Exception("Fichier trop volumineux"); out.write(buf,0,n); }
                    String json=new String(out.toByteArray(),StandardCharsets.UTF_8);
                    web.evaluateJavascript("window.receiveBackup("+JSONObject.quote(json)+")",null);
                }
            }
        } catch(Exception e) { message("Opération impossible : "+e.getMessage()); }
        finally { if(request==EXPORT) pendingBackup=null; }
    }
    @Override public void onBackPressed() {
        web.evaluateJavascript("window.goBack && window.goBack()",null);
    }
    @Override protected void onDestroy() {
        if(web!=null){web.removeJavascriptInterface("FayanAndroid");web.destroy();}
        super.onDestroy();
    }
}
