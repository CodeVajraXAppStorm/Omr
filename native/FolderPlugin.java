package com.omr.checker;
import android.content.Intent;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import java.io.OutputStream;

@CapacitorPlugin(name = "Folder")
public class FolderPlugin extends Plugin {
  @PluginMethod public void pick(PluginCall c) {
    startActivityForResult(c, new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE), "picked");
  }
  @ActivityCallback private void picked(PluginCall c, ActivityResult r) {
    if (c == null) return;
    if (r.getData() == null) { c.reject("No folder"); return; }
    Uri u = r.getData().getData();
    getContext().getContentResolver().takePersistableUriPermission(u,
      Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
    c.resolve(new JSObject().put("uri", u.toString()).put("name", DocumentsContract.getTreeDocumentId(u).replace("primary:", "Internal storage/")));
  }
  @PluginMethod public void save(PluginCall c) {
    try {
      Uri t = Uri.parse(c.getString("tree"));
      Uri dir = DocumentsContract.buildDocumentUriUsingTree(t, DocumentsContract.getTreeDocumentId(t));
      Uri f = DocumentsContract.createDocument(getContext().getContentResolver(), dir, c.getString("type", "image/jpeg"), c.getString("name"));
      try (OutputStream o = getContext().getContentResolver().openOutputStream(f)) {
        o.write(Base64.decode(c.getString("data"), Base64.DEFAULT));
      }
      c.resolve(new JSObject().put("uri", f.toString()));
    } catch (Exception e) { c.reject(e.getMessage()); }
  }
  private Uri backup(Uri t) {
    Uri kids = DocumentsContract.buildChildDocumentsUriUsingTree(t, DocumentsContract.getTreeDocumentId(t));
    String[] cols = {DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME};
    try (android.database.Cursor q = getContext().getContentResolver().query(kids, cols, null, null, null)) {
      while (q.moveToNext()) if ("omr_backup.json".equals(q.getString(1))) return DocumentsContract.buildDocumentUriUsingTree(t, q.getString(0));
    }
    return null;
  }
  @PluginMethod public void readBackup(PluginCall c) {
    try {
      Uri f = backup(Uri.parse(c.getString("tree")));
      JSObject out = new JSObject();
      if (f != null) try (java.io.InputStream in = getContext().getContentResolver().openInputStream(f)) {
        java.io.ByteArrayOutputStream b = new java.io.ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        for (int n; (n = in.read(buf)) > 0;) b.write(buf, 0, n);
        out.put("text", b.toString("UTF-8"));
      }
      c.resolve(out);
    } catch (Exception e) { c.reject(e.getMessage()); }
  }
  @PluginMethod public void writeBackup(PluginCall c) {
    try {
      Uri t = Uri.parse(c.getString("tree"));
      Uri f = backup(t);
      if (f == null) f = DocumentsContract.createDocument(getContext().getContentResolver(),
        DocumentsContract.buildDocumentUriUsingTree(t, DocumentsContract.getTreeDocumentId(t)), "application/json", "omr_backup.json");
      try (OutputStream o = getContext().getContentResolver().openOutputStream(f, "wt")) {
        o.write(c.getString("text").getBytes("UTF-8"));
      }
      c.resolve();
    } catch (Exception e) { c.reject(e.getMessage()); }
  }
  @PluginMethod public void pdf(PluginCall c) {
    android.graphics.pdf.PdfDocument doc = new android.graphics.pdf.PdfDocument();
    try {
      String[] lines = c.getString("text").split("\n");
      android.graphics.Paint p = new android.graphics.Paint();
      p.setTextSize(13);
      for (int i = 0, n = 1; i < lines.length; n++) {
        android.graphics.pdf.PdfDocument.Page page = doc.startPage(new android.graphics.pdf.PdfDocument.PageInfo.Builder(595, 842, n).create());
        for (int y = 50; y < 800 && i < lines.length; y += 20) page.getCanvas().drawText(lines[i++], 40, y, p);
        doc.finishPage(page);
      }
      Uri t = Uri.parse(c.getString("tree"));
      Uri f = DocumentsContract.createDocument(getContext().getContentResolver(),
        DocumentsContract.buildDocumentUriUsingTree(t, DocumentsContract.getTreeDocumentId(t)), "application/pdf", c.getString("name"));
      try (OutputStream o = getContext().getContentResolver().openOutputStream(f)) { doc.writeTo(o); }
      c.resolve(new JSObject().put("uri", f.toString()));
    } catch (Exception e) { c.reject(e.getMessage()); }
    finally { doc.close(); }
  }
  @PluginMethod public void remove(PluginCall c) {
    try { DocumentsContract.deleteDocument(getContext().getContentResolver(), Uri.parse(c.getString("uri"))); c.resolve(); }
    catch (Exception e) { c.reject(e.getMessage()); }
  }
  @PluginMethod public void share(PluginCall c) {
    Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, c.getString("text"));
    String u = c.getString("uri");
    if (u != null) i.setType(c.getString("type", "image/jpeg")).putExtra(Intent.EXTRA_STREAM, Uri.parse(u)).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
    getActivity().startActivity(Intent.createChooser(i, "Share"));
    c.resolve();
  }
}
