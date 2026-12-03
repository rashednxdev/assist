import { useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View, type StyleProp, type TextStyle } from 'react-native';
import RenderHtml, {
  TNodeChildrenRenderer,
  type CustomBlockRenderer,
  type TNode,
} from 'react-native-render-html';
import { richScriptsToUnicode, sanitizeRichHtml } from '@ibas/shared-types';
import { colors } from '@/theme';

/**
 * Renders rich question text written in the web editor (bold, italic, underline, colours, lists,
 * sub/superscripts, fractions, tables). Output is sanitized with the same allow-list as the web.
 *
 * React Native cannot shift text baselines, so `<sub>/<sup>` made of digits, signs and common
 * letters are converted to Unicode (H₂O, x²). Anything unmappable stays a smaller inline run.
 */

const baseStyle = {
  color: colors.text,
  fontSize: 15,
  lineHeight: 24,
  textAlign: 'left' as const,
};

const tagsStyles = {
  body: baseStyle,
  p: { marginTop: 0, marginBottom: 6 },
  ul: { marginTop: 0, marginBottom: 6 },
  ol: { marginTop: 0, marginBottom: 6 },
  li: { marginBottom: 2 },
  strong: { fontWeight: '700' as const },
  b: { fontWeight: '700' as const },
  em: { fontStyle: 'italic' as const },
  i: { fontStyle: 'italic' as const },
  u: { textDecorationLine: 'underline' as const },
  s: { textDecorationLine: 'line-through' as const },
  mark: { backgroundColor: '#fef08a' },
  sub: { fontSize: 11 },
  sup: { fontSize: 11 },
  h1: { fontSize: 20, fontWeight: '700' as const, marginBottom: 6 },
  h2: { fontSize: 18, fontWeight: '700' as const, marginBottom: 6 },
  h3: { fontSize: 16, fontWeight: '700' as const, marginBottom: 4 },
  th: { fontWeight: '700' as const },
  blockquote: { marginLeft: 8, paddingLeft: 8, borderLeftWidth: 3, borderLeftColor: colors.border },
};

function collectRows(node: TNode, rows: TNode[]) {
  for (const child of node.children) {
    if (child.tagName === 'tr') rows.push(child);
    else if (child.tagName === 'thead' || child.tagName === 'tbody' || child.tagName === 'tfoot') {
      collectRows(child, rows);
    }
  }
}

function span(node: TNode): number {
  const raw = Number(node.attributes?.colspan);
  return Number.isFinite(raw) && raw >= 1 ? Math.min(Math.floor(raw), 50) : 1;
}

/** No table plugin is installed, so draw a simple bordered grid. */
const TableRenderer: CustomBlockRenderer = function TableRenderer({ tnode }) {
  const rows: TNode[] = [];
  collectRows(tnode, rows);
  if (rows.length === 0) return null;
  return (
    <View style={tableStyles.table}>
      {rows.map((row, ri) => (
        <View key={ri} style={tableStyles.row}>
          {row.children
            .filter((cell) => cell.tagName === 'td' || cell.tagName === 'th')
            .map((cell, ci) => (
              <View
                key={ci}
                style={[
                  tableStyles.cell,
                  { flex: span(cell) },
                  cell.tagName === 'th' ? tableStyles.headCell : null,
                ]}
              >
                <TNodeChildrenRenderer tnode={cell} />
              </View>
            ))}
        </View>
      ))}
    </View>
  );
};

const tableStyles = StyleSheet.create({
  table: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    marginVertical: 6,
    alignSelf: 'stretch',
  },
  row: { flexDirection: 'row' },
  cell: {
    flexBasis: 0,
    minWidth: 0,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  headCell: { backgroundColor: '#eaf4fc' },
});

const renderers = { table: TableRenderer };

export function RichHtmlView({ html, style }: { html: string; style?: StyleProp<TextStyle> }) {
  const { width } = useWindowDimensions();

  const source = useMemo(() => ({ html: sanitizeRichHtml(richScriptsToUnicode(html)) }), [html]);

  const mergedBase = useMemo(() => {
    const flat = StyleSheet.flatten(style) ?? {};
    return {
      ...baseStyle,
      ...(flat.color ? { color: flat.color as string } : null),
      ...(flat.fontSize ? { fontSize: flat.fontSize } : null),
      ...(flat.lineHeight ? { lineHeight: flat.lineHeight } : null),
      ...(flat.fontWeight ? { fontWeight: flat.fontWeight } : null),
      ...(flat.fontStyle ? { fontStyle: flat.fontStyle } : null),
      ...(flat.textAlign ? { textAlign: flat.textAlign } : null),
    };
  }, [style]);

  const mergedTags = useMemo(() => ({ ...tagsStyles, body: mergedBase }), [mergedBase]);

  return (
    <RenderHtml
      contentWidth={Math.max(width - 48, 200)}
      source={source}
      baseStyle={mergedBase}
      tagsStyles={mergedTags}
      renderers={renderers}
    />
  );
}
