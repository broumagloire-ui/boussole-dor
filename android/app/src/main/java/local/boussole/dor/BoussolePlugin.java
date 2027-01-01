package local.boussole.dor;

import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.MediaScannerConnection;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;

/**
 * Plugin « Boussole » : téléchargement des packs, écriture des images du Studio,
 * et partage direct vers l'appli d'un réseau (WhatsApp, Facebook, TikTok…).
 * Tous les fichiers restent dans le dossier privé de l'appli (getFilesDir()).
 */
@CapacitorPlugin(name = "Boussole")
public class BoussolePlugin extends Plugin {

    private File fichier(String chemin) throws IOException {
        if (chemin == null || chemin.isEmpty()) throw new IOException("Chemin manquant");
        File base = getContext().getFilesDir().getCanonicalFile();
        File f = new File(base, chemin).getCanonicalFile();
        if (!f.getPath().startsWith(base.getPath())) throw new IOException("Chemin interdit");
        return f;
    }

    private HttpURLConnection ouvrir(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(30000);
        c.setUseCaches(false);
        c.setInstanceFollowRedirects(true);
        c.setRequestProperty("Cache-Control", "no-cache");
        int code = c.getResponseCode();
        if (code != HttpURLConnection.HTTP_OK) {
            c.disconnect();
            throw new IOException("HTTP " + code);
        }
        return c;
    }

    @PluginMethod
    public void installees(PluginCall call) {
        JSArray paquets = call.getArray("paquets", new JSArray());
        JSArray res = new JSArray();
        PackageManager pm = getContext().getPackageManager();
        for (int i = 0; i < paquets.length(); i++) {
            String p = paquets.optString(i);
            try {
                pm.getPackageInfo(p, 0);
                res.put(p);
            } catch (PackageManager.NameNotFoundException ignore) {
                // pas installée
            }
        }
        JSObject r = new JSObject();
        r.put("installees", res);
        call.resolve(r);
    }

    @PluginMethod
    public void lireTexte(PluginCall call) {
        String url = call.getString("url");
        new Thread(() -> {
            try {
                HttpURLConnection c = ouvrir(url);
                ByteArrayOutputStream tampon = new ByteArrayOutputStream();
                try (InputStream in = new BufferedInputStream(c.getInputStream())) {
                    byte[] buf = new byte[16384];
                    int n;
                    while ((n = in.read(buf)) > 0) tampon.write(buf, 0, n);
                } finally {
                    c.disconnect();
                }
                JSObject r = new JSObject();
                r.put("texte", new String(tampon.toByteArray(), StandardCharsets.UTF_8));
                call.resolve(r);
            } catch (Exception e) {
                call.reject("Lecture impossible : " + e.getMessage());
            }
        }).start();
    }

    @PluginMethod
    public void telecharger(PluginCall call) {
        String url = call.getString("url");
        String chemin = call.getString("chemin");
        new Thread(() -> {
            try {
                File dest = fichier(chemin);
                File dossier = dest.getParentFile();
                if (dossier != null) dossier.mkdirs();
                File tmp = new File(dest.getPath() + ".part");
                long total = 0;
                HttpURLConnection c = ouvrir(url);
                try (InputStream in = new BufferedInputStream(c.getInputStream()); OutputStream out = new FileOutputStream(tmp)) {
                    byte[] buf = new byte[65536];
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        out.write(buf, 0, n);
                        total += n;
                    }
                } finally {
                    c.disconnect();
                }
                if (dest.exists() && !dest.delete()) throw new IOException("Ancien fichier bloqué");
                if (!tmp.renameTo(dest)) throw new IOException("Écriture impossible");
                JSObject r = new JSObject();
                r.put("chemin", dest.getAbsolutePath());
                r.put("octets", total);
                call.resolve(r);
            } catch (Exception e) {
                call.reject("Téléchargement impossible : " + e.getMessage());
            }
        }).start();
    }

    @PluginMethod
    public void ecrireBase64(PluginCall call) {
        try {
            File dest = fichier(call.getString("chemin"));
            File dossier = dest.getParentFile();
            if (dossier != null) dossier.mkdirs();
            String data = call.getString("data", "");
            int virgule = data.indexOf(',');
            if (data.startsWith("data:") && virgule > 0) data = data.substring(virgule + 1);
            byte[] octets = Base64.decode(data, Base64.DEFAULT);
            try (FileOutputStream o = new FileOutputStream(dest)) {
                o.write(octets);
            }
            JSObject r = new JSObject();
            r.put("chemin", dest.getAbsolutePath());
            call.resolve(r);
        } catch (Exception e) {
            call.reject("Enregistrement impossible : " + e.getMessage());
        }
    }

    @PluginMethod
    public void existe(PluginCall call) {
        try {
            File f = fichier(call.getString("chemin"));
            JSObject r = new JSObject();
            r.put("existe", f.exists());
            r.put("octets", f.length());
            r.put("chemin", f.getAbsolutePath());
            call.resolve(r);
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    private void effacer(File f) {
        File[] enfants = f.listFiles();
        if (enfants != null) for (File e : enfants) effacer(e);
        //noinspection ResultOfMethodCallIgnored
        f.delete();
    }

    @PluginMethod
    public void supprimer(PluginCall call) {
        try {
            File f = fichier(call.getString("chemin"));
            if (f.exists()) effacer(f);
            call.resolve();
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    /** Ouvre l'appli « paquet » (ou le menu de partage si vide) avec le fichier et le texte. */
    @PluginMethod
    public void partager(PluginCall call) {
        try {
            JSArray fichiers = call.getArray("fichiers", new JSArray());
            String type = call.getString("type", "text/plain");
            String texte = call.getString("texte");
            String paquet = call.getString("paquet", "");
            String autorite = getContext().getPackageName() + ".fileprovider";
            ArrayList<Uri> uris = new ArrayList<>();
            for (int i = 0; i < fichiers.length(); i++) {
                File f = new File(fichiers.getString(i));
                if (!f.exists()) throw new IOException("Fichier introuvable");
                uris.add(FileProvider.getUriForFile(getContext(), autorite, f));
            }
            Intent it = new Intent(uris.size() > 1 ? Intent.ACTION_SEND_MULTIPLE : Intent.ACTION_SEND);
            it.setType(type);
            if (uris.size() == 1) {
                it.putExtra(Intent.EXTRA_STREAM, uris.get(0));
            } else if (uris.size() > 1) {
                it.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
            }
            if (!uris.isEmpty()) {
                ClipData clip = ClipData.newRawUri("", uris.get(0));
                for (int i = 1; i < uris.size(); i++) clip.addItem(new ClipData.Item(uris.get(i)));
                it.setClipData(clip);
            }
            if (texte != null && !texte.isEmpty()) it.putExtra(Intent.EXTRA_TEXT, texte);
            it.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            Intent lancer;
            if (paquet != null && !paquet.isEmpty()) {
                it.setPackage(paquet);
                lancer = it;
            } else {
                lancer = Intent.createChooser(it, "Partager avec…");
            }
            lancer.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getActivity().startActivity(lancer);
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("Cette application n'est pas installée sur le téléphone.");
        } catch (Exception e) {
            call.reject("Partage impossible : " + e.getMessage());
        }
    }

    private long tailleRec(File f) {
        if (f == null || !f.exists()) return 0;
        if (f.isFile()) return f.length();
        long s = 0;
        File[] enfants = f.listFiles();
        if (enfants != null) for (File e : enfants) s += tailleRec(e);
        return s;
    }

    /** Renvoie la taille totale (en octets) des packs et rendus en cache. */
    @PluginMethod
    public void tailleCache(PluginCall call) {
        try {
            long total = tailleRec(fichier("packs")) + tailleRec(fichier("rendus"));
            JSObject r = new JSObject();
            r.put("octets", total);
            call.resolve(r);
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    /** Enregistre un ou plusieurs fichiers (vidéo ou images/carrousel) dans la Galerie Android. */
    @PluginMethod
    public void enregistrerGalerie(PluginCall call) {
        JSArray fichiers = call.getArray("fichiers", new JSArray());
        String type = call.getString("type", "image/jpeg");
        new Thread(() -> {
            try {
                boolean estVideo = type != null && type.startsWith("video/");
                ContentResolver cr = getContext().getContentResolver();
                int faits = 0;
                for (int i = 0; i < fichiers.length(); i++) {
                    File src = new File(fichiers.getString(i));
                    if (!src.exists()) throw new IOException("Fichier introuvable : " + src.getName());
                    String nom = src.getName();
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        ContentValues cv = new ContentValues();
                        cv.put(MediaStore.MediaColumns.DISPLAY_NAME, nom);
                        cv.put(MediaStore.MediaColumns.MIME_TYPE, type);
                        cv.put(MediaStore.MediaColumns.RELATIVE_PATH,
                                (estVideo ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_PICTURES) + "/Boussole d'Or");
                        Uri collection = estVideo
                                ? MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
                                : MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY);
                        Uri destUri = cr.insert(collection, cv);
                        if (destUri == null) throw new IOException("Création impossible dans la Galerie");
                        try (InputStream in = new FileInputStream(src); OutputStream out = cr.openOutputStream(destUri)) {
                            if (out == null) throw new IOException("Écriture impossible dans la Galerie");
                            byte[] buf = new byte[65536];
                            int n;
                            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                        }
                    } else {
                        File dossier = new File(Environment.getExternalStoragePublicDirectory(
                                estVideo ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_PICTURES), "Boussole d'Or");
                        if (!dossier.exists()) dossier.mkdirs();
                        File dest = new File(dossier, nom);
                        try (InputStream in = new FileInputStream(src); OutputStream out = new FileOutputStream(dest)) {
                            byte[] buf = new byte[65536];
                            int n;
                            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                        }
                        MediaScannerConnection.scanFile(getContext(), new String[]{dest.getAbsolutePath()}, new String[]{type}, null);
                    }
                    faits++;
                }
                JSObject r = new JSObject();
                r.put("enregistres", faits);
                call.resolve(r);
            } catch (Exception e) {
                call.reject("Enregistrement Galerie impossible : " + e.getMessage());
            }
        }).start();
    }
}
