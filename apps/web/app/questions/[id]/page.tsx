'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Eye, Pencil, Trash2 } from 'lucide-react';
import { apiFetch, ApiError } from '@/lib/api-client';
import { ReviewStatusActions, ReviewStatusBadge, type ReviewStatus } from '@/components/questions/review-status';
import { confirmDelete } from '@/lib/confirm-action';
import { fetchMe } from '@/lib/auth';
import { canDeleteQuestions, canManageQuestions } from '@/lib/capabilities';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert } from '@/components/ui/alert';
import { serializeExplanationSections, type ComparisonTable, type ExplanationSection } from '@ibas/shared-types';
import {
  QuestionEditor,
  emptyQuestionForm,
  questionFormToPayload,
  validateQuestionForm,
  type QuestionBookLinkForm,
  type QuestionFormValues,
} from '@/components/questions/question-editor';
import { QuestionAnswerView } from '@/components/questions/question-answer-view';
import { useAnswerRead } from '@/lib/use-answer-read';
import { ModelAnswerLinkPanel } from '@/components/questions/model-answer-link';
import { taggedQuestionLocationHref } from '@/lib/book-links';
import { questionDetailToForm } from '@/lib/question-detail-form';
import { richToPlain } from '@ibas/shared-types';

interface QuestionType {
  id: string;
  code: string;
  name: string;
  has_options: boolean;
}

interface QuestionDetail {
  id: string;
  body_en: string;
  body_bn?: string;
  difficulty: string;
  marks: number;
  negative_marks?: number;
  time_seconds: number;
  is_published: boolean;
  review_status: ReviewStatus;
  /** Who most recently set the current review_status — undefined for legacy questions. */
  status_by_name?: string;
  question_type_id: string;
  question_type_code: string;
  question_type_name?: string;
  has_options: boolean;
  link_level?: 'chapter' | 'rule' | 'sub_rule';
  book_chapter_id?: string;
  book_topic_id?: string;
  book_sub_topic_id?: string;
  regulation_id?: string;
  book_links?: QuestionBookLinkForm[];
  explanation_sections?: ExplanationSection[];
  model_answer_sections?: ExplanationSection[];
  mother_question_id?: string;
  mother_question_label?: string;
  prototype_questions?: Array<{ id: string; label: string }>;
  model_answer_comparison?: ComparisonTable;
  note?: string;
  correct_true_false?: 'true' | 'false';
  options: {
    id: string;
    option_key: string;
    option_text_en: string;
    option_text_bn?: string;
    is_correct: boolean;
  }[];
  correct_option_key?: string;
  used_in_papers?: Array<{
    id: string;
    name: string;
    session_year?: string;
    session_label_en?: string;
    session_label_bn?: string;
    question_number?: number;
    via: 'direct' | 'child_part';
  }>;
}

function linkLabel(level?: string) {
  if (level === 'chapter') return 'Chapter';
  if (level === 'rule') return 'Rule';
  if (level === 'sub_rule') return 'Sub-rule';
  return null;
}

export default function QuestionDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [question, setQuestion] = useState<QuestionDetail | null>(null);
  const [types, setTypes] = useState<QuestionType[]>([]);
  const [loading, setLoading] = useState(true);
  /** Admin, or a user an admin allowed onto the Questions page. */
  const [isAdmin, setIsAdmin] = useState(false);
  const [canDelete, setCanDelete] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [form, setForm] = useState<QuestionFormValues>(emptyQuestionForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [showAnswer, setShowAnswer] = useState(false);
  useAnswerRead(id, showAnswer && !editMode);

  const reload = useCallback(() => {
    return apiFetch<{ data: QuestionDetail }>(`/questions/${id}`).then((r) => {
      setQuestion(r.data);
      setForm(questionDetailToForm(r.data));
    });
  }, [id]);

  useEffect(() => {
    Promise.all([
      reload().catch(() => setQuestion(null)),
      apiFetch<{ data: QuestionType[] }>('/questions/types')
        .then((r) => setTypes(r.data))
        .catch(() => undefined),
    ]).finally(() => setLoading(false));
    fetchMe()
      .then((res) => {
        setIsAdmin(canManageQuestions(res.data));
        setCanDelete(canDeleteQuestions(res.data));
      })
      .catch(() => {});
  }, [reload]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const validationError = validateQuestionForm(form);
      if (validationError) {
        setError(validationError);
        return;
      }
      const payload = questionFormToPayload(form, { includeBookLinks: false });
      await apiFetch(`/questions/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
      setMessage('Question saved');
      setEditMode(false);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  const REVIEW_TRANSITION_MESSAGE: Record<
    'submit-for-quality-check' | 'return-to-draft' | 'publish' | 'unpublish',
    string
  > = {
    'submit-for-quality-check': 'Submitted for quality check',
    'return-to-draft': 'Sent back to draft',
    publish: 'Published',
    unpublish: 'Sent to quality check',
  };

  async function transitionReviewStatus(
    action: 'submit-for-quality-check' | 'return-to-draft' | 'publish' | 'unpublish',
  ) {
    if (!question) return;
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/questions/${id}/${action}`, { method: 'POST' });
      await reload();
      setMessage(REVIEW_TRANSITION_MESSAGE[action]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!question) return;
    if (!confirmDelete(richToPlain(question.body_en).slice(0, 60) + (richToPlain(question.body_en).length > 60 ? '…' : ''))) {
      return;
    }
    setBusy(true);
    try {
      await apiFetch(`/questions/${id}`, { method: 'DELETE' });
      router.push('/questions');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!question) {
    return <Alert variant="error">Question not found.</Alert>;
  }

  const link = linkLabel(question.link_level);
  const bookLinks = question.book_links ?? [];
  const usedInPapers = question.used_in_papers ?? [];
  const isTextAnswerType = !question.has_options;

  return (
    <div className="space-y-6">
      <PageHeader
        title={question.question_type_name ?? question.question_type_code}
        description={richToPlain(question.body_en).slice(0, 120) + (richToPlain(question.body_en).length > 120 ? '…' : '')}
        action={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/questions">
                <ArrowLeft className="h-4 w-4" />
                Back
              </Link>
            </Button>
            {isAdmin && !editMode && (
              <>
                <Button size="sm" variant="outline" onClick={() => setEditMode(true)}>
                  <Pencil className="h-4 w-4" />
                  Edit
                </Button>
                <ReviewStatusActions
                  status={question.review_status}
                  busy={busy}
                  onSubmitForQualityCheck={() => transitionReviewStatus('submit-for-quality-check')}
                  onReturnToDraft={() => transitionReviewStatus('return-to-draft')}
                  onPublish={() => transitionReviewStatus('publish')}
                  onUnpublish={() => transitionReviewStatus('unpublish')}
                />
                {canDelete ? (
                  <Button size="sm" variant="outline" onClick={handleDelete} disabled={busy}>
                    <Trash2 className="h-4 w-4" />
                    Move to trash
                  </Button>
                ) : null}
              </>
            )}
          </div>
        }
      />

      {message && <Alert variant="success">{message}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      <div className="flex flex-wrap gap-2">
        <Badge variant="outline">{question.question_type_code}</Badge>
        {bookLinks.length > 0 ? (
          <Badge variant="secondary">{bookLinks.length} book link{bookLinks.length !== 1 ? 's' : ''}</Badge>
        ) : link ? (
          <Badge variant="secondary">Linked: {link}</Badge>
        ) : null}
        {usedInPapers.length > 0 ? (
          usedInPapers.map((paper) => {
            const session =
              paper.session_label_en?.trim() ||
              paper.session_year?.trim() ||
              paper.session_label_bn?.trim() ||
              '';
            const label = session ? `${session} · ${paper.name}` : paper.name;
            return (
              <Link key={paper.id} href={`/papers/${paper.id}`} title={label}>
                <Badge variant="secondary">{label}</Badge>
              </Link>
            );
          })
        ) : null}
        <Badge variant="secondary">{question.difficulty}</Badge>
        <Badge variant="outline">{question.marks} marks</Badge>
        {question.negative_marks ? <Badge variant="outline">−{question.negative_marks} wrong</Badge> : null}
        <ReviewStatusBadge status={question.review_status} by={question.status_by_name} />
      </div>

      {editMode && isAdmin ? (
        <QuestionEditor
          value={form}
          onChange={setForm}
          onSubmit={handleSave}
          questionTypes={types}
          busy={busy}
          error={error}
          submitLabel="Save changes"
          excludeQuestionId={id}
          questionId={id}
          isPublished={question.is_published}
          onBookLinksChange={() => {
            apiFetch<{ data: QuestionDetail }>(`/questions/${id}`)
              .then((r) => {
                setQuestion(r.data);
                setForm((f) => ({ ...f, book_links: r.data.book_links ?? [] }));
              })
              .catch(() => {});
          }}
          motherQuestionId={question.mother_question_id}
          motherQuestionLabel={question.mother_question_label}
          prototypeQuestions={question.prototype_questions}
          onMotherQuestionChange={() => void reload()}
        />
      ) : isAdmin ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-lg">Preview</CardTitle>
            <Button size="sm" variant="outline" onClick={() => setShowAnswer((v) => !v)}>
              <Eye className="h-4 w-4" />
              {showAnswer ? 'Hide answer' : 'Show answer'}
            </Button>
          </CardHeader>
          <CardContent className="space-y-6">
            <QuestionAnswerView
              body_en={question.body_en}
              body_bn={question.body_bn}
              has_options={question.has_options}
              options={question.options}
              model_answer_sections={question.model_answer_sections}
              model_answer_comparison={question.model_answer_comparison}
              explanation_sections={question.explanation_sections}
              answer_note={question.note}
              showAnswer={showAnswer}
            />

            {isAdmin && isTextAnswerType && (
              <div className="space-y-2 border-t border-border pt-4">
                <div className="text-sm font-semibold">Model answer sharing</div>
                <ModelAnswerLinkPanel
                  questionId={id}
                  motherQuestionId={question.mother_question_id}
                  motherQuestionLabel={question.mother_question_label}
                  prototypeQuestions={question.prototype_questions}
                  onChange={() => void reload()}
                />
              </div>
            )}

            {bookLinks.length > 0 && (
              <div className="space-y-2 border-t border-border pt-4">
                <div className="text-sm font-semibold">Tagged locations</div>
                <ul className="space-y-1.5">
                  {bookLinks.map((bl) => {
                    const href = taggedQuestionLocationHref({
                      book_info_id: bl.book_id,
                      book_chapter_id: bl.book_chapter_id,
                      book_topic_id: bl.book_topic_id,
                      book_sub_topic_id: bl.book_sub_topic_id,
                      regulation_id: bl.regulation_id,
                    });
                    return (
                      <li key={bl.id ?? bl.label} className="text-sm">
                        {href ? (
                          <Link href={href} className="text-primary hover:underline">
                            {bl.label || 'Book link'}
                          </Link>
                        ) : (
                          bl.label || 'Book link'
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button
              size="sm"
              className="bg-[#0f5c8c] text-white hover:bg-[#0a3d5c]"
              onClick={() => setShowAnswer((v) => !v)}
            >
              <Eye className="h-4 w-4" />
              {showAnswer ? 'Hide answer' : 'Show answer'}
            </Button>
          </div>
          <QuestionAnswerView
            body_en={question.body_en}
            body_bn={question.body_bn}
            has_options={question.has_options}
            options={question.options}
            model_answer_sections={question.model_answer_sections}
            model_answer_comparison={question.model_answer_comparison}
            explanation_sections={question.explanation_sections}
            answer_note={question.note}
            showAnswer={showAnswer}
          />
          {bookLinks.length > 0 ? (
            <div className="space-y-2 rounded-[14px] border border-[#e2e8f0] bg-white p-4">
              <div className="text-xs font-bold uppercase tracking-wide text-[#64748b]">Tagged locations</div>
              <ul className="space-y-1.5">
                {bookLinks.map((bl) => {
                  const href = taggedQuestionLocationHref({
                    book_info_id: bl.book_id,
                    book_chapter_id: bl.book_chapter_id,
                    book_topic_id: bl.book_topic_id,
                    book_sub_topic_id: bl.book_sub_topic_id,
                    regulation_id: bl.regulation_id,
                  });
                  return (
                    <li key={bl.id ?? bl.label} className="text-sm">
                      {href ? (
                        <Link href={href} className="font-semibold text-[#0f5c8c] hover:underline">
                          {bl.label || 'Book link'}
                        </Link>
                      ) : (
                        bl.label || 'Book link'
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
