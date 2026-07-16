package com.mama.rider

import android.accessibilityservice.AccessibilityService
import android.util.Log
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

class EarningsAccessibilityService : AccessibilityService() {

    companion object {
        private const val TAG = "EarningsAccessibility"
        
        // Expose the last detected earnings amount to the rest of the app.
        private val _lastDetectedEarnings = MutableStateFlow<Double?>(null)
        val lastDetectedEarnings: StateFlow<Double?> = _lastDetectedEarnings

        fun clearLastEarnings() {
            _lastDetectedEarnings.value = null
        }
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent) {
        if (event.eventType != AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED && 
            event.eventType != AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED) {
            return
        }

        val rootNode = rootInActiveWindow ?: return
        val extractedAmount = extractCurrencyAmount(rootNode)
        
        if (extractedAmount != null) {
            Log.d(TAG, "Extracted earnings: $extractedAmount")
            _lastDetectedEarnings.value = extractedAmount
        }
    }

    private fun extractCurrencyAmount(node: AccessibilityNodeInfo): Double? {
        // Recursive search for nodes that look like a currency/earnings value.
        // E.g., "₹ 150.00", "Total Fare: 150", etc.
        val text = node.text?.toString() ?: node.contentDescription?.toString()
        
        if (text != null) {
            // Very naive regex for INR earnings.
            // Matches optional Rs/₹, followed by digits and optional decimal.
            val regex = Regex("(?:Rs\\.?|₹|Fare)\\s*([0-9,]+\\.?[0-9]*)", RegexOption.IGNORE_CASE)
            val match = regex.find(text)
            if (match != null) {
                val amountStr = match.groupValues[1].replace(",", "")
                return amountStr.toDoubleOrNull()
            }
        }

        // Recursively check children
        for (i in 0 until node.childCount) {
            val child = node.getChild(i)
            if (child != null) {
                val result = extractCurrencyAmount(child)
                if (result != null) return result
            }
        }
        
        return null
    }

    override fun onInterrupt() {
        Log.d(TAG, "Accessibility Service Interrupted")
    }
}
