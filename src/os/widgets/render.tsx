/**
 * L2 rendering: a WidgetDoc paints itself from blocks and a snapshot.
 *
 * Every state is rendered, not skipped: `loading` draws skeletons, `empty` and
 * `error` draw their message, and only `ready` draws values. The composition
 * path uses this for widget layers, so the document — not the widget id — is
 * what a layer shows.
 */
import type { CSSProperties, ReactNode } from 'react'

import type { Binding, Block, WidgetDoc } from '../contracts/documents'
import { bindingVisible, resolveBinding, resolveRows, type WidgetSnapshot } from './sources'
import { widgetDensity, widgetFrameStyle, widgetSizeClass, widgetTone, type ResolvedTone } from './style'

const ROLE_SIZE: Record<string, string> = {
  display: 'clamp(28px, 9cqw, 44px)',
  title: '19px',
  body: '15px',
  caption: '12.5px',
  eyebrow: '11px',
  folio: '12px',
}

function spacing(doc: WidgetDoc): number {
  return widgetDensity(doc) === 'airy' ? 12 : widgetDensity(doc) === 'dense' ? 4 : 8
}

function textStyle(role: string): CSSProperties {
  return {
    fontSize: ROLE_SIZE[role] ?? ROLE_SIZE.body,
    letterSpacing: role === 'eyebrow' ? '0.08em' : undefined,
    textTransform: role === 'eyebrow' ? 'uppercase' : undefined,
    lineHeight: 1.15,
    margin: 0,
    overflow: 'hidden',
  }
}

function bindingText(binding: Binding, snapshotValue: WidgetSnapshot, fallback: string): string {
  const text = resolveBinding(binding, snapshotValue)
  return text === '' ? fallback : text
}

function Row({ children, gap }: { children: ReactNode; gap: number }) {
  return <div style={{ display: 'flex', gap, alignItems: 'center', justifyContent: 'space-between' }}>{children}</div>
}

function blockNode(block: Block, doc: WidgetDoc, snapshotValue: WidgetSnapshot, key: number): ReactNode {
  if ('binding' in block && block.binding && !bindingVisible(block.binding, snapshotValue)) return null
  switch (block.kind) {
    case 'label':
      return (
        <p key={key} data-block="label" style={{ ...textStyle(block.role ?? 'eyebrow'), opacity: 0.72 }}>
          {block.text}
        </p>
      )
    case 'text':
      return (
        <p key={key} data-block="text" data-role={block.role} style={{ ...textStyle(block.role), textAlign: block.align ?? 'left' }}>
          {block.binding ? bindingText(block.binding, snapshotValue, block.fallback) : block.fallback}
        </p>
      )
    case 'richtext':
      return (
        <p key={key} data-block="richtext" style={textStyle('body')}>
          {block.spans.map((span, index) => (
            <span key={index} style={{ ...textStyle(span.role), fontStyle: span.italic ? 'italic' : undefined, fontWeight: span.weight }}>
              {span.text}
            </span>
          ))}
        </p>
      )
    case 'number':
      return (
        <p key={key} data-block="number" style={textStyle('display')}>
          {resolveBinding(block.binding, snapshotValue)}
        </p>
      )
    case 'chart': {
      const value = Number(snapshotValue.values[block.binding.field] ?? 0)
      const max = block.max ?? 100
      const ratio = Math.max(0, Math.min(1, value / max))
      return (
        <div key={key} data-block="chart" data-variant={block.variant} data-ratio={ratio.toFixed(3)} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 44, height: 44, borderRadius: 999, background: `conic-gradient(currentColor ${ratio * 360}deg, color-mix(in srgb, currentColor 18%, transparent) 0)` }} aria-hidden />
          <span style={textStyle('caption')}>{resolveBinding(block.binding, snapshotValue)}</span>
        </div>
      )
    }
    case 'icon':
      return <span key={key} data-block="icon" aria-hidden style={{ width: 18, height: 18 }} />
    case 'icons':
      return (
        <Row key={key} gap={spacing(doc)}>
          {(block.ids ?? []).map((id) => <span key={id} data-block="icon" aria-hidden />)}
        </Row>
      )
    case 'image':
      return (
        <div
          key={key}
          data-block="image"
          data-asset={block.asset ?? 'bound'}
          style={{ borderRadius: 14, minHeight: 64, backgroundImage: block.asset ? `url(${block.asset})` : undefined, backgroundSize: 'cover', backgroundPosition: 'center' }}
          aria-hidden
        />
      )
    case 'shape':
      return (
        <div
          key={key}
          data-block="shape"
          data-shape={block.shape}
          style={
            block.shape === 'dot'
              ? { width: 8, height: 8, borderRadius: 999, background: block.fill ?? 'currentColor' }
              : { height: block.shape === 'rule' ? 1 : 10, background: block.fill ?? 'currentColor', opacity: block.shape === 'rule' ? 0.35 : 0.9, borderRadius: 4 }
          }
        />
      )
    case 'list': {
      const rows = resolveRows(block.binding, snapshotValue, block.rows)
      return (
        <div key={key} data-block="list" data-template={block.template} style={{ display: 'grid', gap: spacing(doc) / 2 }}>
          {rows.map((row, index) => (
            <Row key={index} gap={spacing(doc)}>
              {block.template === 'index' && <span style={{ ...textStyle('caption'), opacity: 0.6 }}>{index + 1}</span>}
              <span style={textStyle('body')}>{String(row[block.binding.field] ?? row.title ?? '—')}</span>
            </Row>
          ))}
        </div>
      )
    }
    case 'group':
      return (
        <div
          key={key}
          data-block="group"
          style={{
            display: 'flex',
            flexDirection: block.direction === 'row' ? 'row' : 'column',
            gap: block.gap,
            alignItems: block.align === 'center' ? 'center' : block.align === 'end' ? 'flex-end' : 'flex-start',
            justifyContent: block.align === 'between' ? 'space-between' : undefined,
          }}
        >
          {block.blocks.map((child, index) => blockNode(child, doc, snapshotValue, index))}
        </div>
      )
    case 'button':
      return (
        <button key={key} type="button" data-block="button" data-style={block.style ?? 'ghost'} style={{ ...textStyle('caption'), padding: '6px 12px', borderRadius: 999, border: '1px solid currentColor', background: 'transparent' }}>
          {block.label}
        </button>
      )
    case 'spacer':
      return <div key={key} data-block="spacer" style={{ flex: block.flex }} />
    case 'plugin':
      return (
        <p key={key} data-block="plugin" data-plugin={block.pluginId} style={{ ...textStyle('caption'), opacity: 0.7 }}>
          {block.fallback ?? 'Plugin unavailable'}
        </p>
      )
    case 'layer':
      return (
        <div key={key} data-block="layer">
          {block.blocks.map((child, index) => blockNode(child, doc, snapshotValue, index))}
        </div>
      )
  }
}

function stateMessage(snapshotValue: WidgetSnapshot): string {
  if (snapshotValue.message) return snapshotValue.message
  return snapshotValue.state === 'empty' ? 'Nothing to show yet' : snapshotValue.state === 'error' ? 'Could not refresh' : 'Loading'
}

export interface WidgetDocumentProps {
  doc: WidgetDoc
  snapshot: WidgetSnapshot
  surfaceTone?: ResolvedTone
}

export function WidgetDocument({ doc, snapshot: snapshotValue, surfaceTone = 'dark' }: WidgetDocumentProps) {
  const loading = snapshotValue.state === 'loading'
  return (
    <div
      className={`widget-document ${widgetSizeClass(doc)}`}
      data-widget-doc={doc.id}
      data-widget-size={doc.size}
      data-widget-state={snapshotValue.state}
      data-widget-tone={widgetTone(doc, surfaceTone)}
      data-widget-recipe={doc.recipe}
      style={{ ...widgetFrameStyle(doc), containerType: 'inline-size', display: 'flex', flexDirection: 'column', gap: spacing(doc), height: '100%' }}
    >
      {loading && (
        <div data-widget-skeleton aria-hidden style={{ display: 'grid', gap: 8 }}>
          <div style={{ height: 10, width: '40%', borderRadius: 4, background: 'currentColor', opacity: 0.18 }} />
          <div style={{ height: 22, width: '72%', borderRadius: 6, background: 'currentColor', opacity: 0.14 }} />
          <div style={{ height: 8, width: '55%', borderRadius: 4, background: 'currentColor', opacity: 0.1 }} />
        </div>
      )}
      {!loading && snapshotValue.state !== 'ready' && (
        <p data-widget-message={snapshotValue.state} style={{ ...textStyle('caption'), opacity: 0.7, margin: 'auto 0' }}>
          {stateMessage(snapshotValue)}
        </p>
      )}
      {!loading && snapshotValue.state === 'ready' && doc.blocks.map((block, index) => blockNode(block, doc, snapshotValue, index))}
    </div>
  )
}
