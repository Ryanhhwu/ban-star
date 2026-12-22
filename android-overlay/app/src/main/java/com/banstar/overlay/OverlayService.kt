package com.banstar.overlay

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.IBinder
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView

class OverlayService : Service() {
    private lateinit var wm: WindowManager
    private lateinit var container: FrameLayout
    private lateinit var bubbleView: TextView
    private lateinit var panelView: LinearLayout
    private lateinit var webView: WebView
    private lateinit var params: WindowManager.LayoutParams
    private var isExpanded = false

    override fun onBind(intent: Intent?): IBinder? = null

    @SuppressLint("SetJavaScriptEnabled", "ClickableViewAccessibility")
    override fun onCreate() {
        super.onCreate()
        startForegroundNotification()

        wm = getSystemService(WINDOW_SERVICE) as WindowManager
        val density = resources.displayMetrics.density
        val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        // Default to Top-Left corner
        params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = (12 * density).toInt()
            y = (18 * density).toInt()
        }

        container = FrameLayout(this)

        // Collapsed B★ Bubble
        bubbleView = TextView(this).apply {
            text = "B★"
            textSize = 16f
            setTextColor(Color.BLACK)
            gravity = Gravity.CENTER
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(Color.parseColor("#FFC800"))
                setStroke((2 * density).toInt(), Color.BLACK)
            }
            val size = (48 * density).toInt()
            layoutParams = FrameLayout.LayoutParams(size, size)
        }

        var initX = 0
        var initY = 0
        var touchX = 0f
        var touchY = 0f
        bubbleView.setOnTouchListener { _, ev ->
            when (ev.action) {
                MotionEvent.ACTION_DOWN -> {
                    initX = params.x
                    initY = params.y
                    touchX = ev.rawX
                    touchY = ev.rawY
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    params.x = initX + (ev.rawX - touchX).toInt()
                    params.y = initY + (ev.rawY - touchY).toInt()
                    wm.updateViewLayout(container, params)
                    true
                }
                MotionEvent.ACTION_UP -> {
                    if (kotlin.math.abs(ev.rawX - touchX) < 10 && kotlin.math.abs(ev.rawY - touchY) < 10) {
                        toggleExpand(true)
                    }
                    true
                }
                else -> false
            }
        }

        // Expanded Overlay Panel
        panelView = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            visibility = View.GONE
            background = GradientDrawable().apply {
                cornerRadius = 16 * density
                setColor(Color.parseColor("#EB0B1021"))
                setStroke((2 * density).toInt(), Color.BLACK)
            }
            layoutParams = FrameLayout.LayoutParams(
                (350 * density).toInt(),
                (440 * density).toInt()
            )
        }

        val topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding((12 * density).toInt(), (8 * density).toInt(), (12 * density).toInt(), (8 * density).toInt())
        }
        val dragTitle = TextView(this).apply {
            text = "B★ Ban Star (拖曳)"
            setTextColor(Color.parseColor("#FFC800"))
            textSize = 12f
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        val btnRefresh = TextView(this).apply {
            text = " ↻ "
            setTextColor(Color.parseColor("#00E5FF"))
            textSize = 16f
            setOnClickListener { webView.reload() }
        }
        val btnMinimize = TextView(this).apply {
            text = " — "
            setTextColor(Color.WHITE)
            textSize = 16f
            setOnClickListener { toggleExpand(false) }
        }
        topBar.addView(dragTitle)
        topBar.addView(btnRefresh)
        topBar.addView(btnMinimize)

        topBar.setOnTouchListener { _, ev ->
            when (ev.action) {
                MotionEvent.ACTION_DOWN -> {
                    initX = params.x
                    initY = params.y
                    touchX = ev.rawX
                    touchY = ev.rawY
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    params.x = initX + (ev.rawX - touchX).toInt()
                    params.y = initY + (ev.rawY - touchY).toInt()
                    wm.updateViewLayout(container, params)
                    true
                }
                else -> false
            }
        }

        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            webViewClient = WebViewClient()
            webChromeClient = object : WebChromeClient() {
                override fun onPermissionRequest(request: PermissionRequest?) {
                    request?.grant(request.resources)
                }
            }
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
            loadUrl("https://ban-star.pages.dev/?overlay=1")
        }

        panelView.addView(topBar)
        panelView.addView(webView)
        container.addView(bubbleView)
        container.addView(panelView)
        wm.addView(container, params)
    }

    private fun toggleExpand(expand: Boolean) {
        isExpanded = expand
        bubbleView.visibility = if (expand) View.GONE else View.VISIBLE
        panelView.visibility = if (expand) View.VISIBLE else View.GONE
        params.flags = if (expand) {
            WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL
        } else {
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
        }
        wm.updateViewLayout(container, params)
    }

    private fun startForegroundNotification() {
        val channelId = "banstar_overlay"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val ch = NotificationChannel(
                channelId,
                "Ban Star Overlay",
                NotificationManager.IMPORTANCE_LOW
            )
            (getSystemService(NOTIFICATION_SERVICE) as NotificationManager).createNotificationChannel(ch)
        }
        val notif = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Notification.Builder(this, channelId)
                .setContentTitle("Ban Star 懸浮助手運作中")
                .setSmallIcon(android.R.drawable.ic_btn_speak_now)
                .build()
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this)
                .setContentTitle("Ban Star 懸浮助手運作中")
                .setSmallIcon(android.R.drawable.ic_btn_speak_now)
                .build()
        }
        startForeground(1, notif)
    }

    override fun onDestroy() {
        super.onDestroy()
        if (::container.isInitialized) {
            wm.removeView(container)
        }
    }
}
