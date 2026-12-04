package com.example.effects

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.theme.FlipTheme
import com.example.theme.JetBrainsMonoFontFamily

enum class StatusLevel {
    NORMAL,
    WARNING,
    CRITICAL,
    ACCENT
}

/**
 * Small pill: coloured dot + uppercase mono word (NORMAL / CRITICAL / ON).
 */
@Composable
fun StatusPill(
    label: String,
    level: StatusLevel = StatusLevel.NORMAL,
    modifier: Modifier = Modifier,
    darkBacking: Boolean = FlipTheme.look.isDark
) {
    val look = FlipTheme.look
    val dotColor = when (level) {
        StatusLevel.NORMAL -> look.statusNormal
        StatusLevel.WARNING -> look.statusWarning
        StatusLevel.CRITICAL -> look.statusCritical
        StatusLevel.ACCENT -> look.accent
    }
    val bgColor = if (darkBacking) {
        Color(0x660B0C0E)
    } else {
        look.ink.copy(alpha = 0.08f)
    }
    val textColor = if (darkBacking) look.ink else look.ink

    Row(
        modifier = modifier
            .clip(RoundedCornerShape(50))
            .background(bgColor)
            .border(0.75.dp, dotColor.copy(alpha = 0.35f), RoundedCornerShape(50))
            .padding(horizontal = 10.dp, vertical = 5.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        Box(
            modifier = Modifier
                .size(6.dp)
                .clip(CircleShape)
                .background(dotColor)
        )
        Text(
            text = label.uppercase(),
            fontFamily = JetBrainsMonoFontFamily,
            fontWeight = FontWeight.Medium,
            fontSize = 10.sp,
            letterSpacing = 1.2.sp,
            color = textColor,
            maxLines = 1
        )
    }
}
