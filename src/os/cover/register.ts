/**
 * Declare the ported cover face as the cover surface's painter.
 *
 * The face paints `lumen.cover.v1`, not a `LayoutDoc`, so it is a surface painter
 * rather than a `CompositionRenderer`: there is no render function to hand over.
 * Without this declaration `composeEntry('cover')` credited `layout-document`
 * with the cover, which no part of the shell does — `OsRoot` mounts `CoverFace`.
 *
 * Imported by `OsRoot`, next to `layout/register`, so both declarations exist
 * before any surface asks `composeEntry`.
 */
import { registerSurfacePainter } from '../compose'

export const COVER_FACE_PAINTER_ID = 'cover-face'

registerSurfacePainter('cover', COVER_FACE_PAINTER_ID)
