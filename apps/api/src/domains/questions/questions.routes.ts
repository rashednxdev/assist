import { Router, type Response, type NextFunction, type RequestHandler } from 'express';
import { authenticate, type AuthRequest } from '../../middleware/auth.js';
import {
  requireModuleAccess,
  assertPaidIfNeeded,
  findAllStoppedModule,
  noGrantError,
} from '../../middleware/requireModuleAccess.js';
import { hasPackageAccess } from '../billing/entitlements.service.js';
import { requireModulePermission } from '../../middleware/requireModulePermission.js';
import { orQuestionManager, requireQuestionManager } from '../../middleware/requireQuestionManager.js';
import { asyncHandler } from '../../shared/asyncHandler.js';
import { forbidden, unauthorized } from '../../shared/errors/AppError.js';
import { hasModulePermission } from '../users/module-access.service.js';
import { getExamPrepScope } from '../exam-prep/exam-prep.service.js';
import { isQuestionVisibleInQotd } from '../qotd/qotd.service.js';
import {
  listQuestionTypesHandler,
  createQuestionTypeHandler,
  updateQuestionTypeHandler,
  deleteQuestionTypeHandler,
  listQuestionsHandler,
  listTrashedQuestionsHandler,
  listMarathonReviewHandler,
  questionsSyncHandler,
  similarQuestionsHandler,
  linkQuestionSearchHandler,
  getQuestionHandler,
  createQuestionHandler,
  batchImportMcqHandler,
  batchImportDescriptiveHandler,
  batchImportDifferencesHandler,
  updateQuestionHandler,
  deleteQuestionHandler,
  restoreQuestionHandler,
  permanentlyDeleteQuestionHandler,
  batchTrashQuestionsHandler,
  batchRestoreQuestionsHandler,
  batchPermanentlyDeleteQuestionsHandler,
  batchUnpublishQuestionsHandler,
  batchSubmitForQualityCheckQuestionsHandler,
  batchSubmitForPublishQuestionsHandler,
  submitQuestionForQualityCheckHandler,
  returnQuestionToDraftHandler,
  publishQuestionHandler,
  unpublishQuestionHandler,
  addQuestionBookLinkHandler,
  deleteQuestionBookLinkHandler,
  listQuestionSubjectCatalogHandler,
  listQuestionSubjectLinksHandler,
  addQuestionSubjectLinkHandler,
  deleteQuestionSubjectLinkHandler,
  batchAddQuestionSubjectLinksHandler,
  listQuestionBookCatalogHandler,
  addQuestionBookFirstChapterLinkHandler,
  deleteQuestionBookFirstChapterLinkHandler,
  batchAddQuestionBookFirstChapterLinksHandler,
  setMotherQuestionHandler,
  removeMotherQuestionHandler,
  exportAnswerPdfHandler,
  exportSingleAnswerPdfHandler,
} from './questions.controller.js';

export const questionsRouter = Router();

questionsRouter.use(authenticate);

/**
 * Users an admin allowed onto the web Questions page (QUESTIONS grant with create/update) manage
 * questions like an admin; trash / restore / permanent delete also need the grant's delete box.
 * The mobile Question Update grants (QUESTION_EDIT) keep their own access as the fallback.
 */
const manageQuestions = requireQuestionManager(['can_create', 'can_update', 'can_publish']);
const deleteQuestions = requireQuestionManager(['can_delete']);
const canBrowseQuestions = orQuestionManager(
  requireModulePermission([
    { moduleCode: 'QUESTIONS', permission: 'can_read' },
    { moduleCode: 'QUESTION_EDIT', permission: 'can_read' },
  ]),
);
const canEditQuestions = requireQuestionManager(
  ['can_create', 'can_update', 'can_publish'],
  requireModulePermission([{ moduleCode: 'QUESTION_EDIT', permission: 'can_update' }]),
);
const canTrashQuestions = requireQuestionManager(
  ['can_delete'],
  requireModulePermission([{ moduleCode: 'QUESTION_EDIT', permission: 'can_delete' }]),
);
const canDownloadAnswerPdf = requireModuleAccess('ANSWER_PDF');

function isAdminUser(user: AuthRequest['user']): boolean {
  return !!user && (user.is_super_admin || user.user_type === 'system_admin' || user.user_type === 'admin');
}

/**
 * Question detail (includes answers). Allowed when:
 * - user has QUESTIONS / QUESTION_EDIT (paid grant), or
 * - the question is on a currently visible free QOTD set (no QUESTIONS grant needed).
 */
const canReadQuestionDetail: RequestHandler = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  if (!req.user) {
    next(unauthorized());
    return;
  }
  if (req.user.status !== 'active') {
    next(forbidden('Account is not active'));
    return;
  }
  if (isAdminUser(req.user)) {
    next();
    return;
  }

  try {
    const qotdStopped = await findAllStoppedModule(['QOTD']);
    let qotdAllowed = !qotdStopped;
    if (qotdStopped) {
      const { UserModuleAccess } = await import('../users/models/UserModuleAccess.model.js');
      const bypassStop = await UserModuleAccess.exists({
        user_id: req.user.id,
        module_code: 'QOTD',
        is_active: true,
        can_read: true,
        bypass_stop: true,
      });
      qotdAllowed = Boolean(bypassStop);
      if (!bypassStop) {
        // QOTD closed for this user — still may have paid QUESTIONS access below.
      }
    }

    if (qotdAllowed) {
      const scope = await getExamPrepScope(req.user, { paid: false });
      if (await isQuestionVisibleInQotd(String(req.params.id), false, scope)) {
        next();
        return;
      }
    }

    for (const moduleCode of ['QUESTIONS', 'QUESTION_EDIT'] as const) {
      const stopped = await findAllStoppedModule([moduleCode]);
      if (stopped) continue;
      if (moduleCode === 'QUESTIONS' && (await hasPackageAccess(req.user.id, [moduleCode]))) {
        next();
        return;
      }
      if (await hasModulePermission(req.user.id, moduleCode, 'can_read')) {
        await assertPaidIfNeeded(req.user.id, [moduleCode]);
        next();
        return;
      }
    }

    if (qotdStopped && !qotdAllowed) {
      next(forbidden(qotdStopped.stopped_reason || 'This module is temporarily unavailable.'));
      return;
    }

    await assertPaidIfNeeded(req.user.id, ['QUESTIONS']);
    next(await noGrantError(['QUESTIONS']));
  } catch (err) {
    next(err);
  }
};
questionsRouter.get('/types', canBrowseQuestions, asyncHandler(listQuestionTypesHandler));
questionsRouter.post('/types', manageQuestions, asyncHandler(createQuestionTypeHandler));
questionsRouter.patch('/types/:id', manageQuestions, asyncHandler(updateQuestionTypeHandler));
questionsRouter.delete('/types/:id', deleteQuestions, asyncHandler(deleteQuestionTypeHandler));

questionsRouter.get('/', canBrowseQuestions, asyncHandler(listQuestionsHandler));
questionsRouter.get('/trashed', deleteQuestions, asyncHandler(listTrashedQuestionsHandler));
questionsRouter.get('/subject-catalog', canBrowseQuestions, asyncHandler(listQuestionSubjectCatalogHandler));
questionsRouter.get('/book-catalog', canBrowseQuestions, asyncHandler(listQuestionBookCatalogHandler));
questionsRouter.get('/marathon-review', requireModuleAccess('QUESTIONS'), asyncHandler(listMarathonReviewHandler));
questionsRouter.get('/sync', requireModuleAccess('QUESTIONS'), asyncHandler(questionsSyncHandler));
questionsRouter.get('/similar', orQuestionManager(requireModuleAccess('QUESTIONS')), asyncHandler(similarQuestionsHandler));
questionsRouter.get('/link-search', canBrowseQuestions, asyncHandler(linkQuestionSearchHandler));
questionsRouter.post('/answer-pdf', canDownloadAnswerPdf, asyncHandler(exportAnswerPdfHandler));
questionsRouter.get('/:id', orQuestionManager(canReadQuestionDetail), asyncHandler(getQuestionHandler));
questionsRouter.get('/:id/answer-pdf', canDownloadAnswerPdf, asyncHandler(exportSingleAnswerPdfHandler));

questionsRouter.post('/batch-import', manageQuestions, asyncHandler(batchImportMcqHandler));
questionsRouter.post(
  '/batch-import-descriptive',
  manageQuestions,
  asyncHandler(batchImportDescriptiveHandler),
);
questionsRouter.post(
  '/batch-import-differences',
  manageQuestions,
  asyncHandler(batchImportDifferencesHandler),
);
questionsRouter.post('/batch-trash', deleteQuestions, asyncHandler(batchTrashQuestionsHandler));
questionsRouter.post('/batch-restore', deleteQuestions, asyncHandler(batchRestoreQuestionsHandler));
questionsRouter.post(
  '/batch-permanent-delete',
  deleteQuestions,
  asyncHandler(batchPermanentlyDeleteQuestionsHandler),
);
questionsRouter.post('/batch-unpublish', manageQuestions, asyncHandler(batchUnpublishQuestionsHandler));
questionsRouter.post(
  '/batch-submit-for-quality-check',
  manageQuestions,
  asyncHandler(batchSubmitForQualityCheckQuestionsHandler),
);
questionsRouter.post(
  '/batch-submit-for-publish',
  manageQuestions,
  asyncHandler(batchSubmitForPublishQuestionsHandler),
);
questionsRouter.post(
  '/batch-subject-links',
  manageQuestions,
  asyncHandler(batchAddQuestionSubjectLinksHandler),
);
questionsRouter.post(
  '/batch-book-first-chapter-links',
  manageQuestions,
  asyncHandler(batchAddQuestionBookFirstChapterLinksHandler),
);
questionsRouter.post('/', manageQuestions, asyncHandler(createQuestionHandler));
questionsRouter.patch('/:id', canEditQuestions, asyncHandler(updateQuestionHandler));
questionsRouter.post('/:id/restore', deleteQuestions, asyncHandler(restoreQuestionHandler));
questionsRouter.delete('/:id/permanent', deleteQuestions, asyncHandler(permanentlyDeleteQuestionHandler));
questionsRouter.delete('/:id', canTrashQuestions, asyncHandler(deleteQuestionHandler));
questionsRouter.post(
  '/:id/submit-for-quality-check',
  canEditQuestions,
  asyncHandler(submitQuestionForQualityCheckHandler),
);
questionsRouter.post(
  '/:id/return-to-draft',
  canEditQuestions,
  asyncHandler(returnQuestionToDraftHandler),
);
questionsRouter.post('/:id/publish', canEditQuestions, asyncHandler(publishQuestionHandler));
questionsRouter.post('/:id/unpublish', canEditQuestions, asyncHandler(unpublishQuestionHandler));
questionsRouter.post('/:id/book-links', manageQuestions, asyncHandler(addQuestionBookLinkHandler));
questionsRouter.delete('/:id/book-links/:linkId', manageQuestions, asyncHandler(deleteQuestionBookLinkHandler));
questionsRouter.get('/:id/subject-links', canBrowseQuestions, asyncHandler(listQuestionSubjectLinksHandler));
questionsRouter.post('/:id/subject-links', canEditQuestions, asyncHandler(addQuestionSubjectLinkHandler));
questionsRouter.delete(
  '/:id/subject-links/:examSubjectId',
  canEditQuestions,
  asyncHandler(deleteQuestionSubjectLinkHandler),
);
questionsRouter.post(
  '/:id/book-first-chapter-links',
  canEditQuestions,
  asyncHandler(addQuestionBookFirstChapterLinkHandler),
);
questionsRouter.delete(
  '/:id/book-first-chapter-links/:bookInfoId',
  canEditQuestions,
  asyncHandler(deleteQuestionBookFirstChapterLinkHandler),
);
questionsRouter.post('/:id/mother-question', canEditQuestions, asyncHandler(setMotherQuestionHandler));
questionsRouter.delete('/:id/mother-question', canEditQuestions, asyncHandler(removeMotherQuestionHandler));
