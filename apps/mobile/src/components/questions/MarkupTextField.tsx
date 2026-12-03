import { StyleSheet, Text, View, type TextInputProps } from 'react-native';
import { isRichText } from '@ibas/shared-types';
import { BookRichText } from '@/components/books/BookRichText';
import { TextField } from '@/components/ui/TextField';
import { colors, spacing } from '@/theme';

/**
 * A TextField for question content. Text written in the web rich editor is stored as HTML; a plain
 * input would show raw tags and could corrupt the formatting on save, so such values are shown as a
 * read-only formatted preview (the value itself is left untouched). Plain / markup text edits as before.
 */
export function MarkupTextField(props: TextInputProps & { label: string }) {
  const { value, editable } = props;
  if (value && isRichText(value)) {
    return (
      <View style={styles.box}>
        <BookRichText html={value} />
        <Text style={styles.hint}>
          {editable === false
            ? 'Formatted text'
            : 'Formatted text (bold, maths, tables…) — edit this on the web to keep its formatting.'}
        </Text>
      </View>
    );
  }
  return <TextField {...props} />;
}

const styles = StyleSheet.create({
  box: {
    gap: spacing.xs,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: spacing.md,
  },
  hint: {
    fontSize: 12,
    color: colors.textMuted,
  },
});
