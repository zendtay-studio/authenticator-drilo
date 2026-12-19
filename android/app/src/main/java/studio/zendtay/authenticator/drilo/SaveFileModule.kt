package studio.zendtay.authenticator.drilo

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.provider.DocumentsContract
import android.util.Base64
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.util.concurrent.Executors

/**
 * Guardado con el Storage Access Framework:
 *  - pickFolder: elige una carpeta con permiso persistente (se reutiliza en las
 *    próximas exportaciones, sin volver a preguntar).
 *  - saveToFolder: escribe el .otp directamente en esa carpeta.
 *  - saveFile: respaldo «guardar como…» de una sola vez.
 */
class SaveFileModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext), ActivityEventListener {

  override fun getName(): String = "SaveFile"

  private val io = Executors.newSingleThreadExecutor()
  private val saveRequest = 4821
  private val folderRequest = 4822

  private var pendingName: String? = null
  private var pendingB64: String? = null
  private var pendingSave: Promise? = null
  private var pendingFolder: Promise? = null

  /** «Guardar como…»: el usuario elige archivo y carpeta en una sola pantalla. */
  @ReactMethod
  fun saveFile(fileName: String, dataBase64: String, promise: Promise) {
    val activity = reactApplicationContext.currentActivity
    if (activity == null) { promise.reject("NO_ACTIVITY", "Sin actividad en primer plano"); return }
    pendingName = fileName
    pendingB64 = dataBase64
    pendingSave = promise
    reactApplicationContext.addActivityEventListener(this)
    val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
      addCategory(Intent.CATEGORY_OPENABLE)
      type = "application/octet-stream"
      putExtra(Intent.EXTRA_TITLE, fileName)
    }
    try {
      activity.startActivityForResult(intent, saveRequest)
    } catch (e: Exception) {
      clear(); promise.reject("START", e.message)
    }
  }

  /** Elige una carpeta con permiso persistente para todas las exportaciones. */
  @ReactMethod
  fun pickFolder(promise: Promise) {
    val activity = reactApplicationContext.currentActivity
    if (activity == null) { promise.reject("NO_ACTIVITY", "Sin actividad en primer plano"); return }
    pendingFolder = promise
    reactApplicationContext.addActivityEventListener(this)
    val intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).apply {
      addFlags(
        Intent.FLAG_GRANT_READ_URI_PERMISSION or
          Intent.FLAG_GRANT_WRITE_URI_PERMISSION or
          Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION,
      )
    }
    try {
      activity.startActivityForResult(intent, folderRequest)
    } catch (e: Exception) {
      pendingFolder = null
      promise.reject("START", e.message)
    }
  }

  /** Escribe el archivo dentro de la carpeta ya elegida. */
  @ReactMethod
  fun saveToFolder(folderUri: String, fileName: String, dataBase64: String, promise: Promise) {
    io.execute {
      try {
        val resolver = reactApplicationContext.contentResolver
        val tree = Uri.parse(folderUri)
        val docId = DocumentsContract.getTreeDocumentId(tree)
        val parent = DocumentsContract.buildDocumentUriUsingTree(tree, docId)
        val children = DocumentsContract.buildChildDocumentsUriUsingTree(tree, docId)

        // Si ya existe un archivo con ese nombre, se reemplaza.
        var existing: Uri? = null
        resolver.query(
          children,
          arrayOf(DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME),
          null, null, null,
        )?.use { cursor ->
          while (cursor.moveToNext()) {
            if (cursor.getString(1) == fileName) {
              existing = DocumentsContract.buildDocumentUriUsingTree(tree, cursor.getString(0))
              break
            }
          }
        }
        existing?.let { runCatching { DocumentsContract.deleteDocument(resolver, it) } }

        val target = DocumentsContract.createDocument(resolver, parent, "application/octet-stream", fileName)
          ?: throw IllegalStateException("No se pudo crear el archivo en la carpeta")
        resolver.openOutputStream(target)?.use {
          it.write(Base64.decode(dataBase64, Base64.DEFAULT))
        } ?: throw IllegalStateException("No se pudo escribir el archivo")
        Handler(Looper.getMainLooper()).post { promise.resolve(target.toString()) }
      } catch (e: Exception) {
        Handler(Looper.getMainLooper()).post { promise.reject("WRITE", e.message) }
      }
    }
  }

  /** Deriva una clave con PBKDF2-HMAC-SHA256 en código nativo (mucho más rápido que JS). */
  @ReactMethod
  fun pbkdf2(password: String, saltBase64: String, iterations: Int, keyLenBytes: Int, promise: Promise) {
    io.execute {
      try {
        val salt = Base64.decode(saltBase64, Base64.DEFAULT)
        val spec = javax.crypto.spec.PBEKeySpec(password.toCharArray(), salt, iterations, keyLenBytes * 8)
        val factory = javax.crypto.SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
        val key = factory.generateSecret(spec).encoded
        spec.clearPassword()
        Handler(Looper.getMainLooper()).post { promise.resolve(Base64.encodeToString(key, Base64.NO_WRAP)) }
      } catch (e: Exception) {
        Handler(Looper.getMainLooper()).post { promise.reject("PBKDF2", e.message) }
      }
    }
  }

  override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
    if (requestCode == folderRequest) {
      val promise = pendingFolder ?: return
      pendingFolder = null
      if (resultCode != Activity.RESULT_OK || data?.data == null) {
        promise.reject("CANCELLED", "El usuario canceló"); return
      }
      val uri = data.data!!
      val takeFlags = data.flags and
        (Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
      runCatching {
        reactApplicationContext.contentResolver.takePersistableUriPermission(uri, takeFlags)
      }
      val result = Arguments.createMap()
      result.putString("uri", uri.toString())
      result.putString("name", folderName(uri) ?: "Carpeta")
      promise.resolve(result)
      return
    }

    if (requestCode != saveRequest) return
    val b64 = pendingB64
    val promise = pendingSave
    clear()
    if (promise == null) return
    if (resultCode != Activity.RESULT_OK || data?.data == null) {
      promise.reject("CANCELLED", "El usuario canceló"); return
    }
    val uri = data.data!!
    io.execute {
      try {
        reactApplicationContext.contentResolver.openOutputStream(uri)?.use {
          it.write(Base64.decode(b64 ?: "", Base64.DEFAULT))
        }
        Handler(Looper.getMainLooper()).post { promise.resolve(uri.toString()) }
      } catch (e: Exception) {
        Handler(Looper.getMainLooper()).post { promise.reject("WRITE", e.message) }
      }
    }
  }

  private fun folderName(tree: Uri): String? = runCatching {
    val docUri = DocumentsContract.buildDocumentUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree))
    reactApplicationContext.contentResolver.query(
      docUri,
      arrayOf(DocumentsContract.Document.COLUMN_DISPLAY_NAME),
      null, null, null,
    )?.use { if (it.moveToFirst()) it.getString(0) else null }
  }.getOrNull()

  override fun onNewIntent(intent: Intent) {}

  private fun clear() { pendingName = null; pendingB64 = null; pendingSave = null }
}
