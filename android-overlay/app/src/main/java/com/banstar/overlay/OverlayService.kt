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
    private lateinit var bubbleView: TextView
    private lateinit var bubbleParams: WindowManager.LayoutParams

    private lateinit var topPanel: LinearLayout
    private lateinit var topParams: WindowManager.LayoutParams
    private lateinit var topWebView: WebView

    private lateinit var leftPanel: FrameLayout
    private lateinit var leftParams: WindowManager.LayoutParams
    private lateinit var leftWebView: WebView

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

        val startX = (12 * density).toInt()
        val startY = (16 * density).toInt()
        val topHeight = (82 * density).toInt()

        // 1. Collapsed B★ Bubble (45% opacity)
        bubbleParams = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = startX
            y = startY
        }

        bubbleView = TextView(this).apply {
            text = "B★"
            textSize = 15f
            alpha = 0.45f
            setTextColor(Color.BLACK)
            gravity = Gravity.CENTER
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(Color.parseColor("#FFC800"))
                setStroke((2 * density).toInt(), Color.BLACK)
            }
            val size = (44 * density).toInt()
            layoutParams = FrameLayout.LayoutParams(size, size)
        }

        var initX = 0
        var initY = 0
        var touchX = 0f
        var touchY = 0f
        bubbleView.setOnTouchListener { _, ev ->
            when (ev.action) {
                MotionEvent.ACTION_DOWN -> {
                    initX = bubbleParams.x
                    initY = bubbleParams.y
                    touchX = ev.rawX
                    touchY = ev.rawY
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    bubbleParams.x = initX + (ev.rawX - touchX).toInt()
                    bubbleParams.y = initY + (ev.rawY - touchY).toInt()
                    wm.updateViewLayout(bubbleView, bubbleParams)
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

        // 2. Top Horizontal Bar Window (only covers top arm of L)
        topParams = WindowManager.LayoutParams(
            (560 * density).toInt(),
            topHeight,
            type,
            WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = startX
            y = startY
        }

        topPanel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            visibility = View.GONE
        }

        val topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding((8 * density).toInt(), (3 * density).toInt(), (8 * density).toInt(), (3 * density).toInt())
            background = GradientDrawable().apply {
                cornerRadius = 10 * density
                setColor(Color.parseColor("#CC0B1021"))
            }
        }
        val dragTitle = TextView(this).apply {
            text = "B★ 拖曳"
            setTextColor(Color.parseColor("#FFC800"))
            textSize = 11f
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        val btnMinimize = TextView(this).apply {
            text = " 收合 "
            setTextColor(Color.WHITE)
            textSize = 11f
            setOnClickListener { toggleExpand(false) }
        }
        topBar.addView(dragTitle)
        topBar.addView(btnMinimize)

        topBar.setOnTouchListener { _, ev ->
            when (ev.action) {
                MotionEvent.ACTION_DOWN -> {
                    initX = topParams.x
                    initY = topParams.y
                    touchX = ev.rawX
                    touchY = ev.rawY
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    val nx = initX + (ev.rawX - touchX).toInt()
                    val ny = initY + (ev.rawY - touchY).toInt()
                    topParams.x = nx
                    topParams.y = ny
                    leftParams.x = nx
                    leftParams.y = ny + topHeight + (2 * density).toInt()
                    wm.updateViewLayout(topPanel, topParams)
                    wm.updateViewLayout(leftPanel, leftParams)
                    true
                }
                else -> false
            }
        }

        topWebView = createOverlayWebView("https://ban-star.pages.dev/?overlay=1&part=top").apply {
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
        }
        topPanel.addView(topBar)
        topPanel.addView(topWebView)

        // 3. Left Vertical Column Window (only covers left arm of L; bottom-right is 100% passthrough)
        leftParams = WindowManager.LayoutParams(
            (74 * density).toInt(),
            (280 * density).toInt(),
            type,
            WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = startX
            y = startY + topHeight + (2 * density).toInt()
        }

        leftPanel = FrameLayout(this).apply {
            visibility = View.GONE
        }
        leftWebView = createOverlayWebView("https://ban-star.pages.dev/?overlay=1&part=left")
        leftPanel.addView(leftWebView)

        wm.addView(bubbleView, bubbleParams)
        wm.addView(topPanel, topParams)
        wm.addView(leftPanel, leftParams)
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun createOverlayWebView(url: String): WebView {
        return WebView(this).apply {
            setBackgroundColor(Color.TRANSPARENT)
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            webViewClient = WebViewClient()
            webChromeClient = object : WebChromeClient() {
                override fun onPermissionRequest(request: PermissionRequest?) {
                    request?.grant(request.resources)
                }
            }
            loadUrl(url)
        }
    }

    private fun toggleExpand(expand: Boolean) {
        bubbleView.visibility = if (expand) View.GONE else View.VISIBLE
        topPanel.visibility = if (expand) View.VISIBLE else View.GONE
        leftPanel.visibility = if (expand) View.VISIBLE else View.GONE
        if (expand) {
            topParams.x = bubbleParams.x
            topParams.y = bubbleParams.y
            leftParams.x = bubbleParams.x
            leftParams.y = bubbleParams.y + topParams.height + 4
            wm.updateViewLayout(topPanel, topParams)
            wm.updateViewLayout(leftPanel, leftParams)
        }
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
        if (::bubbleView.isInitialized) wm.removeView(bubbleView)
        if (::topPanel.isInitialized) wm.removeView(topPanel)
        if (::leftPanel.isInitialized) wm.removeView(leftPanel)
    }
}
