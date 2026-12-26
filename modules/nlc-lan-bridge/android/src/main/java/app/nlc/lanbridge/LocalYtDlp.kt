package app.nlc.lanbridge

import android.content.Context
import com.yausername.ffmpeg.FFmpeg
import com.yausername.youtubedl_android.YoutubeDL
import com.yausername.youtubedl_android.YoutubeDLRequest
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors

object LocalYtDlp {
  private val initLock = Any()
  @Volatile private var initialized = false
  private val executor = Executors.newFixedThreadPool(2)
  private val jobs = ConcurrentHashMap<String, JobRecord>()

  private data class JobRecord(
    val id: String,
    val url: String,
    val kind: String,
    @Volatile var status: String = "queued",
    @Volatile var resolvedKind: String = kind,
    @Volatile var title: String? = null,
    @Volatile var filename: String? = null,
    @Volatile var filePath: String? = null,
    @Volatile var error: String? = null,
    @Volatile var progress: Double? = null,
    @Volatile var eta: String? = null,
    val log: MutableList<String> = mutableListOf(),
    val dir: File,
  ) {
    fun toJson(): JSONObject = JSONObject().apply {
      put("id", id)
      put("status", status)
      put("url", url)
      put("kind", kind)
      put("resolvedKind", resolvedKind)
      put("title", title ?: JSONObject.NULL)
      put("filename", filename ?: JSONObject.NULL)
      put("filePath", filePath ?: JSONObject.NULL)
      put("error", error ?: JSONObject.NULL)
      put("progress", progress ?: JSONObject.NULL)
      put("eta", eta ?: JSONObject.NULL)
      put("log", JSONArray(synchronized(log) { log.toList() }))
    }
  }

  private fun ensureInit(ctx: Context) {
    if (initialized) return
    synchronized(initLock) {
      if (initialized) return
      val appCtx = ctx.applicationContext
      YoutubeDL.getInstance().init(appCtx)
      FFmpeg.getInstance().init(appCtx)
      initialized = true
    }
  }

  fun startDownload(ctx: Context, url: String, kind: String, query: String? = null): String {
    val appCtx = ctx.applicationContext
    val id = "apk-${UUID.randomUUID().toString().replace("-", "").take(12)}"
    val dir = File(appCtx.cacheDir, "ytdlp/$id").apply { mkdirs() }
    val resolved = if (kind == "video") "video" else if (kind == "podcast") "podcast" else "song"
    val source = if (!query.isNullOrBlank()) "ytsearch1:${query.trim()}" else url.trim()
    val job = JobRecord(id = id, url = source, kind = kind, resolvedKind = resolved, dir = dir)
    jobs[id] = job

    executor.execute {
      job.status = "running"
      try {
        ensureInit(appCtx)
        val req = YoutubeDLRequest(source)
        req.addOption("--no-playlist")
        if (resolved == "video") {
          req.addOption("-f", "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best")
          req.addOption("--merge-output-format", "mp4")
        } else {
          req.addOption("--extract-audio")
          req.addOption("--audio-format", "mp3")
          req.addOption("--audio-quality", "0")
          req.addOption("--embed-thumbnail")
          req.addOption("--add-metadata")
        }
        req.addOption("-o", "${dir.absolutePath}/%(title).120s.%(ext)s")

        YoutubeDL.getInstance().execute(req, id) { progress, etaInSeconds, line ->
          if (progress >= 0f) job.progress = progress.toDouble()
          if (etaInSeconds >= 0L) job.eta = "${etaInSeconds}s"
          if (!line.isNullOrBlank()) {
            synchronized(job.log) {
              job.log.add(line)
              if (job.log.size > 40) job.log.removeAt(0)
            }
          }
        }

        val outFile = dir.listFiles()
          ?.filter { it.isFile && !it.name.endsWith(".part") && !it.name.endsWith(".ytdl") }
          ?.maxByOrNull { it.length() }
          ?: throw IllegalStateException("No se generó el archivo descargado.")

        job.filePath = outFile.absolutePath
        job.filename = outFile.name
        job.title = outFile.nameWithoutExtension
        job.progress = 100.0
        job.status = "done"
      } catch (t: Throwable) {
        job.error = t.message ?: t.javaClass.simpleName
        job.status = "error"
      }
    }

    return JSONObject().apply {
      put("id", id)
      put("status", job.status)
    }.toString()
  }

  fun getJob(id: String): String {
    val job = jobs[id] ?: throw IllegalArgumentException("job_not_found")
    return job.toJson().toString()
  }

  fun listJobs(): String {
    val arr = JSONArray()
    for (job in jobs.values) arr.put(job.toJson())
    return JSONObject().put("jobs", arr).toString()
  }

  fun cleanupJob(id: String) {
    jobs[id]?.dir?.deleteRecursively()
  }

  fun update(ctx: Context): String {
    ensureInit(ctx)
    val status = YoutubeDL.getInstance().updateYoutubeDL(ctx.applicationContext)
    return status?.name ?: "DONE"
  }
}
