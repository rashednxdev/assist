'use client';

import { Plus, Trash2, Table2, ListChecks } from 'lucide-react';
import type { ExplanationSection } from '@ibas/shared-types';
import { emptyExplanationSection, emptyExplanationSubsection, emptyComparisonTable, toRichEditorValue } from '@ibas/shared-types';
import { RichEditor } from '@/components/ui/rich-editor';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ComparisonTableEditor } from './comparison-table-editor';
import { ProcessStepsEditor, emptyExplanationProcess } from './process-steps-editor';

interface ExplanationSectionsEditorProps {
  sections: ExplanationSection[];
  onChange: (sections: ExplanationSection[]) => void;
  disabled?: boolean;
  /** Details and notes use the rich editor (formatting, sub/superscripts, fractions, tables). */
  rich?: boolean;
}

/** A details / note box: plain textarea, or the compact rich editor with the maths palette. */
function TextBox({
  rich,
  value,
  onChange,
  disabled,
  placeholder,
  minHeight,
}: {
  rich: boolean;
  value: string;
  onChange: (text: string) => void;
  disabled?: boolean;
  placeholder: string;
  minHeight: number;
}) {
  if (rich) {
    return (
      <RichEditor
        value={toRichEditorValue(value)}
        onChange={onChange}
        placeholder={placeholder}
        minHeight={minHeight}
        disabled={disabled}
        compact
        math
      />
    );
  }
  return (
    <textarea
      disabled={disabled}
      rows={3}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className="ibas-textarea"
      style={{ minHeight }}
    />
  );
}

export function ExplanationSectionsEditor({ sections, onChange, disabled, rich = false }: ExplanationSectionsEditorProps) {
  function updateSection(index: number, patch: Partial<ExplanationSection>) {
    onChange(sections.map((section, i) => (i === index ? { ...section, ...patch } : section)));
  }

  function removeSection(index: number) {
    onChange(sections.filter((_, i) => i !== index));
  }

  function addSection() {
    onChange([...sections, emptyExplanationSection()]);
  }

  function updateSubsection(sectionIndex: number, subIndex: number, patch: Partial<ExplanationSection['subsections'][number]>) {
    const section = sections[sectionIndex];
    if (!section) return;
    const subsections = section.subsections.map((sub, i) => (i === subIndex ? { ...sub, ...patch } : sub));
    updateSection(sectionIndex, { subsections });
  }

  function addSubsection(sectionIndex: number) {
    const section = sections[sectionIndex];
    if (!section) return;
    updateSection(sectionIndex, {
      subsections: [...section.subsections, emptyExplanationSubsection()],
    });
  }

  function removeSubsection(sectionIndex: number, subIndex: number) {
    const section = sections[sectionIndex];
    if (!section) return;
    updateSection(sectionIndex, {
      subsections: section.subsections.filter((_, i) => i !== subIndex),
    });
  }

  return (
    <div className="space-y-4">
      {sections.length === 0 && (
        <p className="text-sm text-muted">
          No explanation blocks yet. Add a title section, then optional sub-titles under it.
        </p>
      )}

      {sections.map((section, sectionIndex) => (
        <div key={sectionIndex} className="rounded-xl border border-border bg-slate-50/40 p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-foreground">Title {sectionIndex + 1}</p>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="text-destructive"
              disabled={disabled}
              onClick={() => removeSection(sectionIndex)}
            >
              <Trash2 className="h-4 w-4" />
              Remove title
            </Button>
          </div>

          <div className="space-y-1.5">
            <Label>Title</Label>
            <Input
              disabled={disabled}
              value={section.title}
              placeholder="e.g. Legal basis"
              onChange={(e) => updateSection(sectionIndex, { title: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Details</Label>
            <TextBox
              rich={rich}
              disabled={disabled}
              value={section.details ?? ''}
              placeholder="Main explanation for this title"
              minHeight={rich ? 120 : 88}
              onChange={(details) => updateSection(sectionIndex, { details })}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Note</Label>
            <TextBox
              rich={rich}
              disabled={disabled}
              value={section.note ?? ''}
              placeholder="Optional note for this title"
              minHeight={rich ? 64 : 72}
              onChange={(note) => updateSection(sectionIndex, { note })}
            />
          </div>

          <div className="space-y-1.5 border-t border-border pt-4">
            <div className="flex items-center justify-between gap-2">
              <Label>Comparison table (optional)</Label>
              {section.table ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-destructive"
                  disabled={disabled}
                  onClick={() => updateSection(sectionIndex, { table: undefined })}
                >
                  <Trash2 className="h-4 w-4" />
                  Remove table
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={disabled}
                  onClick={() => updateSection(sectionIndex, { table: emptyComparisonTable(2) })}
                >
                  <Table2 className="h-4 w-4" />
                  Add table
                </Button>
              )}
            </div>
            {section.table ? (
              <ComparisonTableEditor
                value={section.table}
                onChange={(table) => updateSection(sectionIndex, { table })}
                disabled={disabled}
              />
            ) : (
              <p className="text-xs text-muted">
                Add a Differences-style table under this title (e.g. compare two items side by side).
              </p>
            )}
          </div>

          <div className="space-y-1.5 border-t border-border pt-4">
            <div className="flex items-center justify-between gap-2">
              <Label>Process (optional)</Label>
              {section.process ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-destructive"
                  disabled={disabled}
                  onClick={() => updateSection(sectionIndex, { process: undefined })}
                >
                  <Trash2 className="h-4 w-4" />
                  Remove process
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={disabled}
                  onClick={() => updateSection(sectionIndex, { process: emptyExplanationProcess() })}
                >
                  <ListChecks className="h-4 w-4" />
                  Add process
                </Button>
              )}
            </div>
            {section.process ? (
              <ProcessStepsEditor
                value={section.process}
                onChange={(process) => updateSection(sectionIndex, { process })}
                disabled={disabled}
              />
            ) : (
              <p className="text-xs text-muted">
                Add a step-by-step process under this title (e.g. a submission or approval procedure).
              </p>
            )}
          </div>

          <div className="space-y-3 border-t border-border pt-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium text-muted">Sub-titles under this title</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={disabled}
                onClick={() => addSubsection(sectionIndex)}
              >
                <Plus className="h-4 w-4" />
                Add sub-title
              </Button>
            </div>

            {section.subsections.length === 0 && (
              <p className="text-xs text-muted">No sub-titles yet.</p>
            )}

            {section.subsections.map((sub, subIndex) => (
              <div key={subIndex} className="rounded-lg border border-dashed border-border bg-background p-3 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                    Sub-title {sectionIndex + 1}.{subIndex + 1}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 text-xs text-destructive"
                    disabled={disabled}
                    onClick={() => removeSubsection(sectionIndex, subIndex)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </Button>
                </div>

                <div className="space-y-1.5">
                  <Label>Sub-title</Label>
                  <Input
                    disabled={disabled}
                    value={sub.subtitle}
                    placeholder="e.g. Rule 45(1)"
                    onChange={(e) => updateSubsection(sectionIndex, subIndex, { subtitle: e.target.value })}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Details</Label>
                  <TextBox
                    rich={rich}
                    disabled={disabled}
                    value={sub.details ?? ''}
                    placeholder="Details for this sub-title"
                    minHeight={rich ? 90 : 72}
                    onChange={(details) => updateSubsection(sectionIndex, subIndex, { details })}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Note</Label>
                  <TextBox
                    rich={rich}
                    disabled={disabled}
                    value={sub.note ?? ''}
                    placeholder="Optional note"
                    minHeight={rich ? 56 : 64}
                    onChange={(note) => updateSubsection(sectionIndex, subIndex, { note })}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}

      <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={addSection}>
        <Plus className="h-4 w-4" />
        Add title
      </Button>
    </div>
  );
}

