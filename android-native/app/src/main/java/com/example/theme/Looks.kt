package com.example.theme

import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.Color
import kotlinx.serialization.Serializable

@Serializable
enum class LookId(val displayName: String, val subtitle: String) {
    NOCTURNE("Nocturne", "Black · Cream · Jade"),
    HAPPAI("Happai", "Ink · Soft White · Lime"),
    FOLIO("Folio", "Paper · Ink · Terracotta"),
    TIDAL("Tidal", "Abyssal Teal · Mist · Aqua")
}

@Immutable
data class LookTokens(
    val id: LookId,
    val name: String,
    val subtitle: String,
    val isDark: Boolean,
    val backdrop: Color,
    val coverSurface: Color,
    val surface: Color,
    val surfaceMuted: Color,
    val surfaceElevated: Color,
    val surfaceDarkPill: Color,
    val ink: Color,
    val inkMuted: Color,
    val inkSubtle: Color,
    val inkOnAccent: Color,
    val inkOnDarkPill: Color,
    val accent: Color,
    val accentSecondary: Color,
    val accentMuted: Color,
    val bentoPalette: List<Color>,
    val auroraColors: List<Color>,
    val thermalPalette: List<Color>,
    val statusNormal: Color,
    val statusWarning: Color,
    val statusCritical: Color,
    val hairline: Color,
    val glassFill: Color,
    val glassRim: Color,
    val grainAlpha: Float,
    val cardRadiusDp: Float,
    val pillRadiusDp: Float,
    val coverRadiusDp: Float,
    val defaultSpring: SpringKind
)

object Looks {
    val Nocturne = LookTokens(
        id = LookId.NOCTURNE,
        name = "Nocturne",
        subtitle = "Black · Cream · Jade",
        isDark = true,
        backdrop = Color(0xFF090A0C),
        coverSurface = Color(0xFF121417),
        surface = Color(0xFF16191D),
        surfaceMuted = Color(0xFF1D2226),
        surfaceElevated = Color(0xFF20242A),
        surfaceDarkPill = Color(0xFF0B0C0E),
        ink = Color(0xFFF3EFE6),
        inkMuted = Color(0xFFA9A69E),
        inkSubtle = Color(0xFF454950),
        inkOnAccent = Color(0xFF061612),
        inkOnDarkPill = Color(0xFFF3EFE6),
        accent = Color(0xFF2FA98C),
        accentSecondary = Color(0xFFE7895A),
        accentMuted = Color(0xFF173830),
        bentoPalette = listOf(
            Color(0xFF161C1B),
            Color(0xFF1D2428),
            Color(0xFF241D1B),
            Color(0xFF191A22),
            Color(0xFF1A231E)
        ),
        auroraColors = listOf(
            Color(0xFF2FA98C),
            Color(0xFFDD6B4D),
            Color(0xFF6B5CE7),
            Color(0xFFE8B44C)
        ),
        thermalPalette = listOf(
            Color(0xFF1E3A8A),
            Color(0xFF2FA98C),
            Color(0xFFF4D35E),
            Color(0xFFFF6B35)
        ),
        statusNormal = Color(0xFF2FA98C),
        statusWarning = Color(0xFFE8B44C),
        statusCritical = Color(0xFFEA5445),
        hairline = Color(0x2AF3EFE6),
        glassFill = Color(0xCC16191D),
        glassRim = Color(0x38F3EFE6),
        grainAlpha = 0.045f,
        cardRadiusDp = 30f,
        pillRadiusDp = 28f,
        coverRadiusDp = 42f,
        defaultSpring = SpringKind.BOUNCY
    )

    val Happai = LookTokens(
        id = LookId.HAPPAI,
        name = "Happai",
        subtitle = "Black · Soft White · Lime",
        isDark = true,
        backdrop = Color(0xFF08080A),
        coverSurface = Color(0xFF111214),
        surface = Color(0xFF17181B),
        surfaceMuted = Color(0xFF1E211C),
        surfaceElevated = Color(0xFF222428),
        surfaceDarkPill = Color(0xFF0B0C0D),
        ink = Color(0xFFF5F6F0),
        inkMuted = Color(0xFFA0A39A),
        inkSubtle = Color(0xFF42453E),
        inkOnAccent = Color(0xFF0D1204),
        inkOnDarkPill = Color(0xFFF5F6F0),
        accent = Color(0xFFD8F34E),
        accentSecondary = Color(0xFF7BE495),
        accentMuted = Color(0xFF2C3315),
        bentoPalette = listOf(
            Color(0xFF191D15),
            Color(0xFF181A20),
            Color(0xFF201D17),
            Color(0xFF151E1D),
            Color(0xFF1D1922)
        ),
        auroraColors = listOf(
            Color(0xFFD8F34E),
            Color(0xFF56D88C),
            Color(0xFFEA8A65),
            Color(0xFF78A1F5)
        ),
        thermalPalette = listOf(
            Color(0xFF1D4ED8),
            Color(0xFF22C55E),
            Color(0xFFD8F34E),
            Color(0xFFFF6E30)
        ),
        statusNormal = Color(0xFF69DB7C),
        statusWarning = Color(0xFFD8F34E),
        statusCritical = Color(0xFFFF5C5C),
        hairline = Color(0x28F5F6F0),
        glassFill = Color(0xCC151619),
        glassRim = Color(0x36F5F6F0),
        grainAlpha = 0.04f,
        cardRadiusDp = 32f,
        pillRadiusDp = 30f,
        coverRadiusDp = 42f,
        defaultSpring = SpringKind.SNAPPY
    )

    val Folio = LookTokens(
        id = LookId.FOLIO,
        name = "Folio",
        subtitle = "Blush · Peach · Terracotta",
        isDark = false,
        backdrop = Color(0xFFF3DDD6),
        coverSurface = Color(0xFFF6C6D4),
        surface = Color(0xFFFCF9F4),
        surfaceMuted = Color(0xFFEFE6DE),
        surfaceElevated = Color(0xFFFFFDFA),
        surfaceDarkPill = Color(0xFF141413),
        ink = Color(0xFF141413),
        inkMuted = Color(0xFF635B55),
        inkSubtle = Color(0xFFD6CCC4),
        inkOnAccent = Color(0xFFFFFBF7),
        inkOnDarkPill = Color(0xFFF9F6F0),
        accent = Color(0xFFFF6A33),
        accentSecondary = Color(0xFFF7A678),
        accentMuted = Color(0xFFF9DDD2),
        bentoPalette = listOf(
            Color(0xFFFCF9F4),
            Color(0xFFF7ECE6),
            Color(0xFFF8EEF2),
            Color(0xFFF7EFE6),
            Color(0xFFF4EAE4)
        ),
        auroraColors = listOf(
            Color(0xFFF4B6CE),
            Color(0xFFF7B997),
            Color(0xFFFADBC2),
            Color(0xFFED9BBF)
        ),
        thermalPalette = listOf(
            Color(0xFF1D3557),
            Color(0xFF2A9D8F),
            Color(0xFFE9C46A),
            Color(0xFFFF6A33)
        ),
        statusNormal = Color(0xFF2A9D8F),
        statusWarning = Color(0xFFE9A03B),
        statusCritical = Color(0xFFE8542F),
        hairline = Color(0x2E141413),
        glassFill = Color(0xE0FCF8F4),
        glassRim = Color(0x70FFFFFF),
        grainAlpha = 0.085f,
        cardRadiusDp = 30f,
        pillRadiusDp = 28f,
        coverRadiusDp = 42f,
        defaultSpring = SpringKind.GENTLE
    )

    val Tidal = LookTokens(
        id = LookId.TIDAL,
        name = "Tidal",
        subtitle = "Deep Blue-Green · Mist · Aqua",
        isDark = true,
        backdrop = Color(0xFF061619),
        coverSurface = Color(0xFF0B2227),
        surface = Color(0xFF0F2B30),
        surfaceMuted = Color(0xFF15363D),
        surfaceElevated = Color(0xFF183D45),
        surfaceDarkPill = Color(0xFF051114),
        ink = Color(0xFFE8F4F2),
        inkMuted = Color(0xFF8FB5B0),
        inkSubtle = Color(0xFF2B545C),
        inkOnAccent = Color(0xFF041A1C),
        inkOnDarkPill = Color(0xFFE8F4F2),
        accent = Color(0xFF3FE0C5),
        accentSecondary = Color(0xFFF27B58),
        accentMuted = Color(0xFF114440),
        bentoPalette = listOf(
            Color(0xFF0F2B30),
            Color(0xFF13333A),
            Color(0xFF1A2E38),
            Color(0xFF11352F),
            Color(0xFF232C36)
        ),
        auroraColors = listOf(
            Color(0xFF3FE0C5),
            Color(0xFF2671D9),
            Color(0xFFF27B58),
            Color(0xFF8250DF)
        ),
        thermalPalette = listOf(
            Color(0xFF1B3B8C),
            Color(0xFF3FE0C5),
            Color(0xFFF4D35E),
            Color(0xFFF27B58)
        ),
        statusNormal = Color(0xFF3FE0C5),
        statusWarning = Color(0xFFF4D35E),
        statusCritical = Color(0xFFF27B58),
        hairline = Color(0x2BE8F4F2),
        glassFill = Color(0xCC0D262B),
        glassRim = Color(0x36E8F4F2),
        grainAlpha = 0.045f,
        cardRadiusDp = 30f,
        pillRadiusDp = 28f,
        coverRadiusDp = 42f,
        defaultSpring = SpringKind.BOUNCY
    )

    val all: List<LookTokens> = listOf(Nocturne, Happai, Folio, Tidal)

    fun byId(id: LookId): LookTokens = when (id) {
        LookId.NOCTURNE -> Nocturne
        LookId.HAPPAI -> Happai
        LookId.FOLIO -> Folio
        LookId.TIDAL -> Tidal
    }
}
