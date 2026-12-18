import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js';
import { aiReliabilityPolicy, answerValue, relatedSources } from './ai-quality.js';
import { attemptEvidence, learningScopeId } from './learning-profile.js';
import { curriculumChapter, curriculumChapters } from './curriculum.js';
import { exerciseTaxonomyVersion, exerciseType, exerciseTypes, validExerciseAssignment } from './exercise-types.js';
import { gradingProjection, gradingSource, regradeAttempt } from './regrading.js';
import { resolveStudyQuestion, studyContextHistory } from './study-target.js';
import { studyDay, studyStreakState } from './study-streak.js';
import { studyWarmup, warmupSubjects } from './study-warmup.js';
import { chapterBankPriorities, hasPracticeMistake, practiceFingerprint, practiceTargets, practiceScopeKey, rankBankQuestions, verifiedPracticeResult } from './practice-bank.js';
import { assessLearning, chapterSkillSummary, learningDifficulties, learningModelVersion, learningObservation, learningSkills, mergeLearningObservations,
  selectPracticeQuestion, validLearningAssignment } from './learning-model.js';
import {
  connectAuthEmulator, createUserWithEmailAndPassword, getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, updateProfile,
} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js';
import {
  addDoc, Bytes, collection, connectFirestoreEmulator, deleteDoc, doc, documentId, getDoc, getDocs, getFirestore, limit, orderBy,
  onSnapshot, query, runTransaction, serverTimestamp, setDoc, startAfter, Timestamp, updateDoc, where, writeBatch,
} from 'https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js';

const usernamePattern = /^[a-z0-9_]{3,24}$/;
const loginDomain = '@users.onde-hoc-tap.web.app';
const classification = {
  subject: warmupSubjects,
  grade_level: ['9', '10', '11', '12'],
};
const questionPoints = { mcq: 25, true_false: 100, short: 50 };
const quizReactionChoices = ['like', 'love', 'care', 'haha', 'wow', 'sad', 'angry'];
const commentIdPattern = /^[A-Za-z0-9]{20}$/;

function fail(message, status = 400) {
  throw Object.assign(new Error(message), { status });
}

function text(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function followStatus(following, follower) {
  if (following) return follower ? 'friend' : 'following';
  return follower ? 'follower' : 'none';
}

function validPartPoints(questions, points) {
  if (!points || typeof points !== 'object') return false;
  const kinds = new Set(questions.map(question => question.kind));
  const values = Object.entries(points);
  return values.length === Object.keys(questionPoints).length && values.every(([kind, value]) =>
    Object.hasOwn(questionPoints, kind) && Number.isInteger(value) && (kinds.has(kind) ? value > 0 && value <= 1000 : value === 0),
  ) && values.reduce((sum, [, value]) => sum + value, 0) === 1000;
}

function imageItem(kind, value, index) {
  const label = (kind === 'mcq' ? 'ABCD' : kind === 'true_false' ? 'abcd' : '')[index];
  const content = typeof value === 'string' ? value.trim() : '';
  return label ? content.replace(new RegExp(`^(?:(?:\\(${label}\\)|${label}\\s*[.):．])(?:\\s+|$))+`, 'i'), '') : content;
}

function displayQuestion(value, generated) {
  if (!value || !Number.isSafeInteger(value.id) || value.id < 1 ||
      !Number.isInteger(value.number) || value.number < 1 || value.number > 9999 ||
      !Object.hasOwn(questionPoints, value.kind)) return null;
  const { id, number, kind } = value;
  const pages = Array.isArray(value.pages) ? value.pages.filter(page => Number.isInteger(page) && page >= 1 && page <= 60) : [];
  if (value.hasImage === true) return { id, number, kind, pages, hasImage: true, label: text(value.label, 160) };
  if (typeof value.content?.prompt !== 'string' || !Array.isArray(value.content?.items)) return null;
  return { id, number, kind, pages, ...(value.answer_status === 'source_unverified' ? { answer_status: 'source_unverified' } : {}), ...(value.source_quality ? { source_quality: value.source_quality } : {}), content: { prompt: text(value.content.prompt, 2000),
    items: value.content.items.slice(0, 4).map((item, index) => text(generated ? imageItem(kind, item, index) : item, 400)) } };
}

function gradeQuiz(quiz, answers, selected) {
  let correct = 0;
  let answered = 0;
  let points = 0;
  const counts = {};
  for (const { kind } of quiz.questions) counts[kind] = (counts[kind] || 0) + 1;
  const maximum = quiz.questions.reduce((sum, { kind }) => sum + questionPoints[kind], 0);
  const parts = Object.fromEntries(quiz.thpt || quiz.part_points ? Object.entries(counts).map(([kind, count]) => {
    const total = quiz.part_points?.[kind] ?? 1000 * questionPoints[kind] * count / maximum;
    return [kind, { correct: 0, total: 0, score: 0, max_score: total / 100 }];
  }) : []);
  const questions = quiz.questions.map(question => {
    const raw = selected[question.id];
    const given = raw === undefined ? null : answerValue(question.kind, raw, true);
    if (raw !== undefined && given === null) fail('Hãy kiểm tra định dạng câu trả lời.');
    const answer = answers[question.id];
    const units = question.kind === 'true_false' ? 4 : 1;
    const matched = units === 4 ? [...answer].filter((letter, i) => given?.[i] === letter).length : Number(given === answer);
    const mark = { ...question, answer, given: question.kind === 'short' && given !== null ? raw.trim() : given, units, matched };
    correct += Number(matched === units);
    answered += Number(given !== null);
    const part = parts[question.kind];
    if (part) {
      const available = part.max_score / counts[question.kind];
      const earned = available * (units === 4 ? [0, .1, .25, .5, 1][matched] : matched);
      part.correct += matched;
      part.total += units;
      part.score += earned;
      points += earned;
      Object.assign(mark, { score: earned, max_score: available });
    }
    return mark;
  });
  if (!answered) fail('Hãy trả lời ít nhất một câu trước khi nộp.');
  const earned = quiz.thpt || quiz.part_points ? points : 10 * correct / questions.length;
  return {
    correct, answered, questions, total: questions.length, parts, mode: 'practice',
    score: Math.round(100 * earned + 1e-9) / 100,
    max_score: 10,
  };
}

export function createFirebaseApi(config, useEmulator, imageAI) {
  window.ondeResolveStudyQuestion = resolveStudyQuestion;
  window.ondeStudyHistory = studyContextHistory;
  window.ondeStudyStreakState = studyStreakState;
  const firebase = initializeApp(config);
  const auth = getAuth(firebase);
  const db = getFirestore(firebase);
  if (useEmulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9106', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8093);
  }
  const quizzes = collection(db, 'quizzes');
  const profiles = collection(db, 'profiles');
  const follows = collection(db, 'follows');
  const followRef = (follower, followed) => doc(follows, `${follower}~${followed}`);
  const privateCollection = (uid, name) => collection(db, 'profiles', uid, name);
  const streakRef = uid => doc(privateCollection(uid, 'study-streaks'), 'current');
  const recordedStudyDays = new Map();

  async function readStudyStreak(uid) {
    const streak = (await getDoc(streakRef(uid))).data();
    return streak ? { days: streak.days, day: streak.day.toMillis() } : { days: 0, day: null };
  }

  async function recordStudyActivity() {
    const { uid } = currentUser();
    if (recordedStudyDays.get(uid) === studyDay(Date.now())) return {};
    const reference = streakRef(uid);
    const record = await runTransaction(db, async transaction => {
      const old = (await transaction.get(reference)).data();
      const now = Date.now();
      const day = studyDay(now);
      const previousDay = old?.day?.toMillis();
      if (previousDay != null && previousDay >= day) return { day: previousDay };
      const days = studyStreakState({ days: old?.days, day: previousDay }, now).days + 1;
      transaction.set(reference, { days, day: Timestamp.fromMillis(day) });
      return { day, earnedDays: days };
    });
    recordedStudyDays.set(uid, record.day);
    return record.earnedDays ? { earned_streak_days: record.earnedDays } : {};
  }

  async function addStudyActivity(result) {
    const activity = await recordStudyActivity().catch(() => ({}));
    return { ...result, ...activity };
  }

  function studySessionRow(snapshot) {
    const session = snapshot.data();
    return { id: snapshot.id, subject: session.subject, starts_at: session.starts_at.toMillis(),
      completed: Array.isArray(session.answers) };
  }

  async function studySchedule(id, action, method, values) {
    const sessions = privateCollection(currentUser().uid, 'study-schedule');
    const now = new Date();
    const midnight = (offset) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset).getTime();
    if (!id && method === 'GET') {
      const snapshot = await getDocs(query(sessions, where('starts_at', '>=', Timestamp.fromMillis(midnight(0))),
        where('starts_at', '<', Timestamp.fromMillis(midnight(2))), orderBy('starts_at'), limit(60)));
      return { sessions: snapshot.docs.map(studySessionRow) };
    }
    if (id && !/^[A-Za-z0-9]{20}$/.test(id)) fail('Không tìm thấy lịch học.', 404);
    const reference = id ? doc(sessions, id) : doc(sessions);
    if (id && action === 'warmup') {
      function warmup(session, answers = session.answers) {
        const all = studyWarmup(session.subject, id);
        const questions = all.map(({ answer, explanation, ...question }) => question);
        const result = answers ? {
          correct: all.filter((question, index) => question.answer === answers[index]).length,
          answers: all.map(({ answer, explanation }, index) => ({ answer, explanation, given: answers[index] })),
        } : null;
        return { id, subject: session.subject, questions, result };
      }
      if (method === 'GET') {
        const session = (await getDoc(reference)).data();
        if (!session) fail('Lịch học này không còn hoặc thuộc tài khoản khác.', 404);
        return warmup(session);
      }
      if (method === 'POST') {
        if (!Array.isArray(values.answers) || values.answers.length !== 3 ||
            values.answers.some(answer => !['A', 'B', 'C', 'D'].includes(answer))) fail('Hãy trả lời đủ 3 câu.');
        const result = await runTransaction(db, async transaction => {
          const session = (await transaction.get(reference)).data();
          if (!session) fail('Không tìm thấy lịch học.', 404);
          if (session.subject !== values.subject) fail('Môn học đã đổi. Hãy tải lại bài khởi động.', 409);
          transaction.update(reference, { answers: values.answers, completed_at: serverTimestamp() });
          return warmup(session, values.answers);
        });
        return addStudyActivity(result);
      }
    }
    if (id && action === 'delete' && method === 'POST') {
      await deleteDoc(reference);
      return { ok: true };
    }
    if (!action && method === 'POST') {
      const { subject, starts_at } = values;
      if (!warmupSubjects.includes(subject) || !Number.isSafeInteger(starts_at) ||
          starts_at < midnight(1) || starts_at >= midnight(2) || starts_at % 60000 !== 0) {
        fail('Hãy chọn môn và giờ học hợp lệ cho ngày mai.');
      }
      const session = { subject, starts_at: Timestamp.fromMillis(starts_at) };
      if (id) await runTransaction(db, async transaction => {
        const previous = (await transaction.get(reference)).data();
        if (!previous || previous.answers || previous.starts_at.toMillis() < midnight(1)) {
          fail('Chỉ sửa được lịch ngày mai chưa làm bài khởi động.', 409);
        }
        transaction.update(reference, session);
      });
      else await setDoc(reference, session);
      return { id: reference.id };
    }
    fail('Không tìm thấy thao tác lịch học.', 404);
  }

  // Read the sender's private ledger before any transaction writes. One event can
  // create exactly one inbox entry, even when transactions retry or tabs race.
  async function prepareNotification(transaction, quiz, quizId, kind, sourceId, parent = '') {
    const user = currentUser();
    if (quiz.owner === user.uid || !quizVisible(quiz)) return () => {};
    const event = doc(privateCollection(user.uid, 'notification-events'), `${kind}_${quizId}_${sourceId}`);
    if ((await transaction.get(event)).exists()) return () => {};
    const actor = kind === 'complete' ? null : (await transaction.get(doc(profiles, user.uid))).data();
    const notification = doc(privateCollection(quiz.owner, 'notifications'));
    return () => {
      transaction.set(event, { notification: notification.id });
      transaction.set(notification, { kind, quiz: quizId, title: quiz.title, actor,
        source_id: sourceId, parent, created: serverTimestamp(), read: false });
    };
  }

  async function interactionTransaction(update) {
    try { return await runTransaction(db, update); }
    catch (error) {
      // A concurrent sender may commit the event ledger before rules evaluate
      // our optimistic write. Re-read it once instead of surfacing a false error.
      if (error.code !== 'permission-denied') throw error;
      return runTransaction(db, update);
    }
  }

  window.ondeWatchNotifications = callback => {
    let stopFeed = () => {}, stopUnread = () => {};
    let generation = 0;
    const stopAuth = onAuthStateChanged(auth, user => {
      stopFeed(); stopUnread();
      const version = ++generation;
      let entries = [], unread = 0;
      const emit = extra => version === generation && callback({ signedIn: Boolean(user), entries, unread, ...extra });
      emit({ loading: Boolean(user), error: null });
      if (!user) return;
      const inbox = privateCollection(user.uid, 'notifications');
      const failed = () => emit({ loading: false, error: 'Chưa tải được thông báo. Hãy kiểm tra kết nối và tải lại trang.' });
      stopFeed = onSnapshot(query(inbox, orderBy('created', 'desc'), limit(80)), snapshot => {
        entries = snapshot.docs.map(item => ({ ...item.data(), id: item.id, created: timestamp(item.data().created) }));
        emit({ loading: false, error: null });
      }, failed);
      stopUnread = onSnapshot(query(inbox, where('read', '==', false), limit(100)), snapshot => {
        unread = snapshot.size;
        emit();
      }, failed);
    });
    return () => { generation++; stopAuth(); stopFeed(); stopUnread(); };
  };

  async function readNotifications(id) {
    const { uid } = currentUser();
    const inbox = privateCollection(uid, 'notifications');
    if (id !== 'read-all') {
      if (!commentIdPattern.test(id || '')) fail('Không tìm thấy thông báo.', 404);
      await updateDoc(doc(inbox, id), { read: true });
    } else {
      while (auth.currentUser?.uid === uid) {
        const page = await getDocs(query(inbox, where('read', '==', false), limit(200)));
        if (page.empty) break;
        const batch = writeBatch(db);
        page.docs.forEach(item => batch.update(item.ref, { read: true }));
        await batch.commit();
      }
    }
    return { ok: true };
  }
  const keyRef = id => doc(db, 'quizzes', id, 'keys', 'current');
  const solutionsRef = id => doc(db, 'quizzes', id, 'solutions', 'current');
  const imageRef = (id, asset) => doc(db, 'quizzes', id, 'assets', String(asset));
  const avatarRef = username => doc(db, 'avatars', username);
  const timestamp = value => (value?.toDate() || new Date()).toISOString().slice(0, 19).replace('T', ' ');
  const quizVisible = quiz => quiz.published || quiz.profile_published;
  const gradingRef = (quizId, attemptId) => doc(quizzes, quizId, 'grading-submissions', attemptId);

  function writeGradingSubmission(transaction, quizId, attemptId, attempt, revision = 0) {
    transaction.set(gradingRef(quizId, attemptId), { ...gradingSource(attempt),
      answer_revision: revision, score_entry: null, result: { ...regradeAttempt(attempt), questions: attempt.questions } });
    transaction.set(doc(gradingRef(quizId, attemptId), 'private', 'owner'), { uid: currentUser().uid });
  }

  async function attemptWithGrade(attempt, attemptId) {
    const snapshot = await getDoc(gradingRef(attempt.quiz, attemptId));
    const grading = snapshot.data();
    if (grading) return { ...attempt, ...gradingProjection(grading) };
    const quiz = await getDoc(doc(quizzes, attempt.quiz)).catch(error => {
      if (error.code === 'permission-denied') return null;
      throw error;
    });
    if (quiz && !quiz.exists()) return { ...attempt, answer_revision: 0 };
    // Old clients may still create submissions without the grading projection.
    // Keep their original responses and lazily register them for later corrections.
    const reference = gradingRef(attempt.quiz, attemptId);
    try {
      await runTransaction(db, async transaction => {
        if (!(await transaction.get(reference)).exists()) writeGradingSubmission(transaction, attempt.quiz, attemptId, attempt);
      });
    } catch (error) {
      if (error.code !== 'permission-denied') throw error; // A deleted quiz keeps its saved result.
    }
    return { ...attempt, answer_revision: 0 };
  }

  async function synchronizeQuizGrades(quizId) {
    const target = (await getDoc(doc(quizzes, quizId))).data();
    requireOwner(target);
    const targetRevision = target.answer_revision || 0;
    let cursor = null, total = 0;
    while (true) {
      const page = await getDocs(query(collection(quizzes, quizId, 'grading-submissions'), orderBy(documentId()),
        ...(cursor ? [startAfter(cursor)] : []), limit(50)));
      for (let start = 0; start < page.size; start += 8) {
        await Promise.all(page.docs.slice(start, start + 8).map(entry => runTransaction(db, async transaction => {
          const quiz = (await transaction.get(doc(quizzes, quizId))).data();
          requireOwner(quiz);
          const key = (await transaction.get(keyRef(quizId))).data();
          const source = (await transaction.get(entry.ref)).data();
          const revision = quiz.answer_revision || 0;
          const result = regradeAttempt(source, key?.answers);
          transaction.update(entry.ref, { result, answer_revision: revision });
          if (source.score_entry) transaction.update(doc(scoreCollection(quizId), source.score_entry), { score: result.score, max_score: result.max_score });
        })));
      }
      total += page.size;
      if (page.size < 50) break;
      cursor = page.docs.at(-1);
    }
    await runTransaction(db, async transaction => {
      const reference = doc(quizzes, quizId);
      const quiz = (await transaction.get(reference)).data();
      requireOwner(quiz);
      // A later correction has its own synchronization pass.
      if (quiz.regrade_pending && (quiz.answer_revision || 0) === targetRevision) transaction.update(reference, { regrade_pending: false });
    });
    return total;
  }

  window.ondeWatchAttemptGrade = (quizId, attemptId, callback) =>
    onSnapshot(gradingRef(quizId, attemptId), snapshot => {
      if (snapshot.exists()) callback(gradingProjection(snapshot.data()));
    }, () => {});
  const listQuizzes = (field, value) => getDocs(query(quizzes, where(field, '==', value), limit(80)));

  function quizClassification(quiz) {
    return {
      subject: classification.subject.includes(quiz.subject) ? quiz.subject : '',
      topic: text(quiz.topic, 100), grade_level: classification.grade_level.includes(quiz.grade_level) ? quiz.grade_level : '',
    };
  }

  async function prepareLearning(transaction, uid, quiz, result, attempt) {
    const sample = attemptEvidence(result, quiz.id, attempt.id, result.created?.toMillis() ?? Date.now());
    if (!sample) return () => {};
    const evidence = doc(privateCollection(uid, 'learning-evidence'), quiz.id);
    if ((await transaction.get(evidence)).exists()) return () => {};
    return () => {
      transaction.set(evidence, { quiz: quiz.id, attempt: attempt.id, created: serverTimestamp() });
    };
  }

  const automaticLearning = new Map();
  const automaticHistory = new Map();

  async function analyzeLearningQuestions(uid, quizId, source) {
    if (!imageAI?.gateway || auth.currentUser?.uid !== uid) return null;
    if (source.analysis?.version === learningModelVersion && source.analysis.policy === aiReliabilityPolicy &&
        source.analysis.taxonomy_version === exerciseTaxonomyVersion && Array.isArray(source.analysis.assignments) &&
        source.analysis.assignments.length === source.questions.length && source.questions.every(question =>
          source.analysis.assignments.filter(item => item.id === question.id && validLearningAssignment(item) &&
            (!item.chapter_id || curriculumChapter(item.chapter_id))).length === 1)) return source.analysis;
    const metadata = { title: source.title, ...quizClassification(source) };
    const content = source.questions.map(({ id, number, kind, content, label, pages, hasImage }) => ({ id, number, kind, content, label, pages, hasImage }));
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([aiReliabilityPolicy, learningModelVersion, exerciseTaxonomyVersion, quizId, metadata, content])));
    const hash = [...new Uint8Array(digest)].map(value => value.toString(16).padStart(2, '0')).join('');
    const reference = doc(privateCollection(uid, 'question-analyses'), hash);
    const cached = (await getDoc(reference)).data();
    if (cached?.version === learningModelVersion && cached.policy === aiReliabilityPolicy && cached.taxonomy_version === exerciseTaxonomyVersion) return cached;
    const generator = await getQuizAI();
    const assignments = [];
    for (let start = 0; start < source.questions.length; start += 15) {
      if (auth.currentUser?.uid !== uid) return null;
      const questions = await Promise.all(source.questions.slice(start, start + 15).map(async question => ({
        ...question, image: question.hasImage ? await quizImage(quizId, question.id) : null,
      })));
      const batch = await generator.classifyLearning(questions, metadata);
      if (batch.version !== learningModelVersion || !Array.isArray(batch.assignments) ||
          batch.assignments.length !== questions.length || new Set(batch.assignments.map(item => item.id)).size !== questions.length ||
          batch.assignments.some(item => !questions.some(question => question.id === item.id) ||
            (item.chapter_id !== '' && !curriculumChapter(item.chapter_id)) || !validLearningAssignment(item))) fail('Phân loại kỹ năng chưa hợp lệ.', 502);
      assignments.push(...batch.assignments);
    }
    const classified = { version: learningModelVersion, policy: aiReliabilityPolicy, taxonomy_version: exerciseTaxonomyVersion, quiz: quizId, assignments };
    if (auth.currentUser?.uid !== uid) return null;
    await setDoc(reference, { ...classified, updated: serverTimestamp() });
    return classified;
  }

  const learningRef = (uid, scope) => learningScopeId(scope.subject,
    `${learningModelVersion}/${scope.chapter_id || ''}/${scope.skill || ''}${scope.exercise_type ? '/' + scope.exercise_type : ''}`, scope.grade_level)
    .then(id => doc(privateCollection(uid, 'learning'), id));

  async function chapterLearning(chapterId) {
    const { uid } = currentUser();
    const chapter = curriculumChapter(chapterId);
    if (!chapter) fail('Không tìm thấy chương trong chương trình học.', 404);
    const snapshot = await getDocs(query(privateCollection(uid, 'learning'), where('chapter_id', '==', chapter.id)));
    const records = snapshot.docs.map(entry => entry.data()).filter(record =>
      record.subject === chapter.subject && record.grade_level === chapter.grade_level);
    const skills = exerciseTypes.filter(type => type.chapter_ids.includes(chapter.id)).flatMap(type => type.skills);
    return { chapter, skills: chapterSkillSummary(records, skills), records };
  }

  async function gardenChapterAssessment(chapterId) {
    const { chapter, skills } = await chapterLearning(chapterId);
    return { chapter, skills };
  }

  async function classifyLearningAttempt(uid, attemptId) {
    if (!imageAI?.gateway || auth.currentUser?.uid !== uid) return null;
    const stored = (await getDoc(doc(privateCollection(uid, 'attempts'), attemptId))).data();
    const attempt = stored ? await attemptWithGrade(stored, attemptId) : null;
    if (!attempt?.questions?.length) return null;
    const first = (await getDoc(doc(privateCollection(uid, 'learning-evidence'), attempt.quiz))).data();
    if (first?.attempt && first.attempt !== attemptId && !(await ensureAutomaticLearning(uid, first.attempt))) return null;
    const processed = doc(privateCollection(uid, 'learning-processing'), attemptId);
    const cached = (await getDoc(processed)).data();
    if (cached?.version === learningModelVersion && cached.taxonomy_version === exerciseTaxonomyVersion &&
        (cached.answer_revision || 0) === attempt.answer_revision) return analyzeLearningQuestions(uid, attempt.quiz, attempt);
    const classified = await analyzeLearningQuestions(uid, attempt.quiz, attempt);
    if (!classified) return null;
    if (auth.currentUser?.uid !== uid) return null;
    const seenRef = doc(privateCollection(uid, 'learning-questions'), attempt.quiz);
    const assignments = new Map(classified.assignments.map(item => [item.id, item]));
    return runTransaction(db, async transaction => {
      const previousProcessing = (await transaction.get(processed)).data();
      if (previousProcessing?.version === learningModelVersion && previousProcessing.taxonomy_version === exerciseTaxonomyVersion &&
          (previousProcessing.answer_revision || 0) === attempt.answer_revision) return classified;
      const seen = (await transaction.get(seenRef)).data();
      const known = new Set(seen?.question_ids || []);
      const groups = new Map();
      for (const question of attempt.questions) {
        const assignment = assignments.get(question.id);
        const chapter = curriculumChapter(assignment?.chapter_id);
        const observation = learningObservation(question, assignment, attempt.quiz, attemptId, attempt.created.toMillis());
        if (!chapter || !observation) continue;
        const { subject, grade_level } = chapter;
        const scopes = [
          { subject, grade_level, chapter_id: '', chapter: '', skill: '', skill_label: '' },
          { subject, grade_level, chapter_id: chapter.id, chapter: chapter.chapter, skill: '', skill_label: '' },
          { subject, grade_level, chapter_id: chapter.id, chapter: chapter.chapter, skill: assignment.skill,
            skill_label: assignment.skill_label || learningSkills[assignment.skill] },
        ];
        if (validExerciseAssignment(assignment)) scopes.push({ subject, grade_level, chapter_id: chapter.id, chapter: chapter.chapter,
          skill: assignment.skill, skill_label: assignment.skill_label || learningSkills[assignment.skill],
          exercise_type: assignment.exercise_type, exercise_status: 'verified', taxonomy_version: exerciseTaxonomyVersion });
        for (const scope of scopes) {
          const key = JSON.stringify([subject, grade_level, scope.chapter_id, scope.skill, scope.exercise_type || '']);
          if (!groups.has(key)) groups.set(key, { ...scope, observations: [] });
          groups.get(key).observations.push(observation);
        }
      }
      const scopes = await Promise.all([...groups.values()].map(async scope => ({ ...scope, ref: await learningRef(uid, scope) })));
      const previous = await Promise.all(scopes.map(scope => transaction.get(scope.ref)));
      scopes.forEach((scope, index) => {
        const record = previous[index].data();
        const broadIndex = scopes.findIndex(other => !other.exercise_type && other.chapter_id === scope.chapter_id && other.skill === scope.skill);
        const firstEvidence = scope.exercise_type && broadIndex >= 0 ? previous[broadIndex].data()?.observations : [];
        const observations = scope.observations.filter(item => !known.has(Number(item.key.split('/').at(-1))) ||
          (!record && firstEvidence?.some(existing => existing.key === item.key && existing.attempt === attemptId)) ||
          record?.observations?.some(existing => existing.key === item.key && existing.attempt === attemptId));
        const replaced = new Set(observations.map(item => item.key));
        transaction.set(scope.ref, {
          subject: scope.subject, grade_level: scope.grade_level, chapter_id: scope.chapter_id, chapter: scope.chapter,
          skill: scope.skill, skill_label: scope.skill_label, model_version: learningModelVersion,
          ...(scope.exercise_type ? { exercise_type: scope.exercise_type, exercise_status: 'verified', taxonomy_version: exerciseTaxonomyVersion } : {}),
          observations: mergeLearningObservations(record ? { ...record, observations: record.observations?.filter(item => !replaced.has(item.key)) } : null,
            observations), updated: serverTimestamp(),
        });
      });
      transaction.set(seenRef, { question_ids: [...new Set([...known, ...attempt.questions.map(question => question.id)])], updated: serverTimestamp() });
      transaction.set(processed, { version: learningModelVersion, taxonomy_version: exerciseTaxonomyVersion,
        quiz: attempt.quiz, answer_revision: attempt.answer_revision, updated: serverTimestamp() });
      return classified;
    });
  }

  async function ensureAutomaticLearning(uid, attemptId) {
    try {
      const stored = (await getDoc(doc(privateCollection(uid, 'attempts'), attemptId))).data();
      if (!stored) return null;
      const grading = (await getDoc(gradingRef(stored.quiz, attemptId))).data();
      const key = `${uid}/${attemptId}/${grading?.answer_revision || 0}`;
      if (!automaticLearning.has(key)) automaticLearning.set(key, classifyLearningAttempt(uid, attemptId).catch(() => null));
      return automaticLearning.get(key);
    } catch { return null; }
  }

  async function updateLearningInBackground(uid) {
    if (!imageAI?.gateway) return;
    await syncLearningHistory(uid);
    const recent = await getDocs(query(privateCollection(uid, 'attempts'), orderBy('created', 'desc'), limit(20)));
    for (const entry of [...recent.docs].reverse()) {
      if (auth.currentUser?.uid !== uid) return;
      await ensureAutomaticLearning(uid, entry.id);
    }
  }

  async function learnerForAttempt(attempt, questionId, attemptId) {
    const { uid } = currentUser();
    if (questionId) await syncLearningHistory(uid);
    const classified = questionId ? await ensureAutomaticLearning(uid, attemptId) : null;
    const assignment = classified?.assignments.find(item => item.id === questionId);
    const chapter = curriculumChapter(assignment?.chapter_id);
    const metadata = chapter || quizClassification(attempt);
    const broadRecord = chapter && assignment.skill ? (await getDoc(await learningRef(uid, {
      subject: chapter.subject, grade_level: chapter.grade_level, chapter_id: chapter.id, skill: assignment.skill,
    }))).data() : null;
    const formRecord = validExerciseAssignment(assignment) ? (await getDoc(await learningRef(uid, {
      subject: chapter.subject, grade_level: chapter.grade_level, chapter_id: chapter.id, skill: assignment.skill,
      exercise_type: assignment.exercise_type,
    }))).data() : null;
    const record = formRecord?.observations?.length ? formRecord : broadRecord;
    return { ...assessLearning(record), subject: metadata.subject, grade_level: metadata.grade_level,
      skill: assignment?.skill || '', skill_label: assignment?.skill_label || '',
      chapter_id: chapter?.id || '', chapter: chapter?.chapter || '', topic: chapter?.chapter || '',
      exercise_type: assignment?.exercise_type || '', exercise_status: assignment?.exercise_status || 'unresolved',
      taxonomy_version: assignment?.taxonomy_version || '' };
  }

  async function syncLearningHistory(uid) {
    const marker = doc(privateCollection(uid, 'learning-meta'), 'history-v2');
    if ((await getDoc(marker)).exists()) return;
    const seen = new Set();
    let cursor = null;
    while (true) {
      const page = await getDocs(query(privateCollection(uid, 'attempts'), orderBy('created'), orderBy(documentId()),
        ...(cursor ? [startAfter(cursor)] : []), limit(100)));
      for (const entry of page.docs) {
        const attempt = entry.data();
        if (seen.has(attempt.quiz)) continue;
        seen.add(attempt.quiz);
        await runTransaction(db, async transaction => {
          const applyLearning = await prepareLearning(transaction, uid, { id: attempt.quiz }, attempt, entry.ref);
          applyLearning();
        });
      }
      if (page.size < 100) break;
      cursor = page.docs.at(-1);
    }
    await runTransaction(db, async transaction => {
      if (!(await transaction.get(marker)).exists()) transaction.set(marker, { completed: serverTimestamp() });
    });
  }

  function currentUser() {
    if (!auth.currentUser) fail('Đăng nhập để tiếp tục.', 401);
    return auth.currentUser;
  }

  async function profile(user) {
    const reference = doc(profiles, user.uid);
    const existing = await getDoc(reference);
    if (existing.exists()) return existing.data();
    const username = user.email?.split('@')[0];
    const account = { username, display_name: text(user.displayName, 60) || username };
    await setDoc(reference, account);
    return account;
  }

  async function accountAction(action, values) {
    if (action === 'logout') {
      await signOut(auth);
      return { ok: true };
    }
    const username = text(values.username, 24).toLowerCase();
    if (!usernamePattern.test(username)) fail('Tên tài khoản gồm 3–24 chữ không dấu, số hoặc dấu gạch dưới.');
    const email = username + loginDomain;
    const password = values.password;
    if (action === 'register') {
      if (typeof password !== 'string' || password.length < 8 || password.length > 128) fail('Mật khẩu cần từ 8 đến 128 ký tự.');
      const { user } = await createUserWithEmailAndPassword(auth, email, password);
      const name = text(values.display_name, 60) || username;
      await updateProfile(user, { displayName: name });
      return profile(user);
    }
    const { user } = await signInWithEmailAndPassword(auth, email, password);
    return profile(user);
  }

  async function avatarAction(username, method, file) {
    if (!usernamePattern.test(username || '')) fail('Không tìm thấy ảnh đại diện.', 404);
    const reference = avatarRef(username);
    if (method === 'GET') {
      const snapshot = await getDoc(reference);
      if (!snapshot.exists()) fail('Chưa có ảnh đại diện.', 404);
      return new Blob([snapshot.data().jpeg.toUint8Array()], { type: 'image/jpeg' });
    }
    if (method !== 'POST') fail('Không tìm thấy thao tác ảnh đại diện.', 404);
    if (currentUser().email !== username + loginDomain) fail('Bạn chỉ có thể đổi ảnh của mình.', 403);
    if (!(file instanceof Blob) || file.type !== 'image/jpeg' || !file.size || file.size > 49152) {
      fail('Ảnh đại diện đã xử lý phải là JPG tối đa 48 KB.');
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255) fail('Không mở được ảnh đại diện.');
    await setDoc(reference, { jpeg: Bytes.fromUint8Array(bytes) });
    return { ok: true };
  }

  function summarize(snapshot) {
    const quiz = snapshot.data();
    return {
      ...quiz, id: snapshot.id, questions: undefined, total: quiz.questions.length, plays: 0,
      mine: quiz.owner === auth.currentUser?.uid,
    };
  }

  async function workspace() {
    const user = auth.currentUser;
    const [community, account, personal, attempts, saved, moderation] = await Promise.all([
      listQuizzes('published', true),
      user ? profile(user) : null,
      user ? listQuizzes('owner', user.uid) : null,
      user ? getDocs(query(privateCollection(user.uid, 'attempts'), orderBy('created', 'desc'), limit(80))) : null,
      user ? getDocs(query(privateCollection(user.uid, 'saved'), orderBy('savedAt', 'desc'), limit(60))) : null,
      user ? getDoc(doc(db, 'community-moderators', user.uid)) : null,
    ]);
    const savedQuizzes = await Promise.all((saved?.docs || []).map(async entry => {
      try {
        const quiz = await getDoc(doc(quizzes, entry.id));
        if (!quiz.exists()) return null;
        const { questions, ready } = quiz.data();
        const mcq_ready = ready === questions.length ? questions.filter(question => question.kind === 'mcq').length : 0;
        return { ...summarize(quiz), saved_at: 1, mcq_ready };
      } catch (error) {
        if (error.code !== 'permission-denied') throw error;
        return null;
      }
    }));
    // Resume an interrupted author-side pass without requiring students online.
    for (const entry of personal?.docs || []) {
      if (entry.data().regrade_pending) await synchronizeQuizGrades(entry.id).catch(() => {});
    }
    const gradedAttempts = await Promise.all((attempts?.docs || []).map(async entry => {
      const { title, score, max_score, created, mode = 'practice', regraded } = await attemptWithGrade(entry.data(), entry.id);
      return { id: entry.id, title, score, max_score, created: timestamp(created), review_available: true, mode, regraded };
    }));
    if (user && !automaticHistory.has(user.uid)) {
      automaticHistory.set(user.uid, updateLearningInBackground(user.uid).catch(() => {}));
    }
    return {
      community: community.docs.map(summarize), account, personal: personal?.docs.filter(entry => !entry.data().practice_only).map(summarize) || [],
      can_unpublish_community: moderation?.data()?.unpublish === true,
      saved: savedQuizzes.filter(Boolean),
      attempts: gradedAttempts,
      classification_choices: classification, public_url: location.origin, sample: false,
      image_quiz_available: true, answer_image_available: true, answer_suggestions_available: Boolean(imageAI?.gateway),
      study_chat_available: Boolean(imageAI?.gateway), direct_ai_available: Boolean(imageAI?.gateway),
    };
  }

  async function initialQuiz(title, source, code = null) {
    const user = currentUser();
    return {
      title, owner: user.uid, author: await profile(user), created: serverTimestamp(), questions: [], ready: 0,
      published: false, profile_published: false, thpt: false, subject: '', grade_level: '', topic: '', source, code,
    };
  }

  async function createQuiz(values) {
    const title = text(values.title, 150);
    if (!title) fail('Nhập tên đề trước khi lưu.');
    const quiz = await addDoc(quizzes, await initialQuiz(title, 'manual'));
    return { id: quiz.id };
  }

  async function importPdf(file) {
    currentUser();
    const { parseQuizPdf } = await import('./pdf-import.js');
    const { groups, report } = await parseQuizPdf(file);
    const filename = file.name;
    if (!groups.length) {
      throw Object.assign(new Error('Chưa đọc được câu hỏi từ PDF.'), { status: 422, data: { report, filename } });
    }
    const batch = writeBatch(db);
    const imported = [];
    const title = text(filename.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' '), 110) || 'Đề từ PDF';
    for (const group of groups) {
      const reference = doc(quizzes);
      const quiz = await initialQuiz(title + (group.code ? ' · Mã ' + group.code : ''), 'pdf', group.code);
      const answers = {};
      const pages = {};
      const counts = {};
      quiz.thpt = group.thpt;
      for (const [index, entry] of group.questions.entries()) {
        const { bytes, kind, number, label } = entry;
        const id = index + 1;
        const answer = answerValue(kind, entry.answer);
        if (answer) {
          answers[id] = answer;
          pages[id] = entry.page;
        }
        counts[kind] = (counts[kind] || 0) + 1;
        quiz.questions.push({ id, kind, number, label, pages: entry.pages, hasImage: true });
        batch.set(imageRef(reference.id, id), { jpeg: Bytes.fromUint8Array(bytes) });
      }
      quiz.ready = Object.keys(answers).length;
      batch.set(reference, quiz);
      if (quiz.ready) batch.set(keyRef(reference.id), { answers, pages });
      imported.push({ id: reference.id, title: quiz.title, code: group.code, total: quiz.questions.length, counts, skipped: group.skipped });
    }
    await batch.commit();
    return { filename, imported, report };
  }

  function getQuizAI() {
    if (!imageAI?.gateway) fail('Dịch vụ AI chưa được cấu hình cho website này.', 503);
    const user = currentUser();
    return import('./image-draft.js').then(module => module.createQuizAI(imageAI, () => user.getIdToken()));
  }

  async function readImages(files, task, values) {
    currentUser();
    const isAnswerKey = task === 'answer-key';
    const maxFiles = isAnswerKey ? 1 : 15;
    const maxMb = isAnswerKey ? 8 : 20;
    if (!Array.isArray(files) || files.length < 1 || files.length > maxFiles ||
        files.some(file => !(file instanceof Blob) || !file.size || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) ||
        files.reduce((size, file) => size + file.size, 0) > maxMb * 1024 * 1024) {
      fail(`Chọn tối đa ${maxFiles} ảnh JPG, PNG hoặc WebP, tổng dung lượng tối đa ${maxMb} MB.`);
    }
    if (imageAI?.gateway) {
      return (await getQuizAI()).readImages(files, task, values);
    }
    values.onLocal?.();
    const { questionsFromLocalImage, answersFromLocalImage } = await import('./local-ocr.js');
    return isAnswerKey ? answersFromLocalImage(files, values) : questionsFromLocalImage(files, values);
  }

  async function importImages(values) {
    const { kind, count } = values;
    if (!Object.hasOwn(questionPoints, kind) || !Number.isInteger(count) || count < 3 || count > 12) {
      fail('Chọn dạng câu hỏi và số câu từ 3 đến 12.');
    }
    const output = await readImages(values.files, 'questions', values);
    const reference = doc(quizzes);
    const quiz = await initialQuiz(text(output.title, 150) || 'Đề từ ảnh', 'image');
    quiz.thpt = kind !== 'mcq';
    const withAnswer = output.reader === 'local' || !imageAI?.gateway;
    const suggestions = {};
    const prompts = new Set();
    for (const entry of (Array.isArray(output.questions) ? output.questions : []).slice(0, count)) {
      const prompt = text(entry?.prompt, 1500);
      const items = Array.isArray(entry?.items) ? entry.items.map((item, index) => text(imageItem(kind, item, index), 400)) : [];
      const folded = prompt.toLowerCase().replace(/\s+/g, ' ');
      const answer = withAnswer ? answerValue(kind, entry?.answer) : null;
      if (!prompt || (withAnswer && !answer) || prompts.has(folded) || items.length !== (kind === 'short' ? 0 : 4) ||
          items.some(item => !item) || new Set(items.map(item => item.toLowerCase())).size !== items.length) continue;
      prompts.add(folded);
      const id = quiz.questions.length + 1;
      quiz.questions.push({ id, number: id, kind, pages: [], content: { prompt, items }, ...(entry.quality ? { source_quality: entry.quality } : {}) });
      if (answer) suggestions[id] = answer;
    }
    if (!quiz.questions.length) fail('Ảnh chưa đủ nội dung rõ để tạo câu hỏi.');
    const batch = writeBatch(db);
    batch.set(reference, quiz);
    if (Object.keys(suggestions).length) batch.set(keyRef(reference.id), { answers: {}, suggestions });
    await batch.commit();
    return { id: reference.id, total: quiz.questions.length, reader: output.reader };
  }

  async function getQuiz(reference) {
    const snapshot = await getDoc(reference);
    if (!snapshot.exists()) fail('Không tìm thấy đề này.', 404);
    const quiz = snapshot.data();
    const questions = quiz.questions.map(question => displayQuestion(question, quiz.source === 'image'));
    if (questions.some(question => question === null) || new Set(questions.map(question => question.id)).size !== questions.length) {
      fail('Đề chứa câu hỏi không đúng định dạng.', 422);
    }
    return { ...quiz, questions };
  }

  function requireOwner(quiz) {
    if (!quiz) fail('Không tìm thấy đề này.', 404);
    if (quiz.owner !== currentUser().uid) fail('Chỉ tác giả có thể sửa đề này.', 403);
  }

  const lastQuestionId = quiz => Math.max(quiz.last_question_id || 0, ...quiz.questions.map(question => question.id));

  const hasNoSuggestion = (question, key) => !key?.answers?.[question.id] && !key?.suggestions?.[question.id];

  async function saveSuggestions(reference, proposed) {
    return runTransaction(db, async transaction => {
      const quiz = (await transaction.get(reference)).data();
      requireOwner(quiz);
      if (quizVisible(quiz)) return 0;
      const key = keyRef(reference.id);
      const previous = (await transaction.get(key)).data() || { answers: {} };
      const additions = quiz.questions.filter(question => proposed.get(question.id) && hasNoSuggestion(question, previous));
      if (additions.length) transaction.set(key, {
        ...previous,
        suggestions: { ...previous.suggestions, ...Object.fromEntries(additions.map(({ id }) => [id, proposed.get(id).answer])) },
        suggestion_checks: { ...previous.suggestion_checks, ...Object.fromEntries(additions.flatMap(({ id }) => {
          const quality = proposed.get(id).quality;
          return quality ? [[id, quality]] : [];
        })) },
      });
      return additions.length;
    });
  }

  async function suggestQuizAnswers(reference, quiz, progress) {
    requireOwner(quiz);
    if (quizVisible(quiz)) fail('AI gợi ý đáp án cho đề nháp.', 409);
    if (!imageAI?.gateway) fail('Dịch vụ AI chưa được cấu hình cho website này.', 503);
    const [key, solutions] = (await Promise.all([getDoc(keyRef(reference.id)), getDoc(solutionsRef(reference.id))])).map(snapshot => snapshot.data());
    const examples = quiz.questions.map(question => {
      const answer = key?.answers?.[question.id];
      const solution = solutions?.entries?.[question.id];
      return { ...question, answer, explanation: solution?.answer === answer ? solution?.text : '' };
    });
    const pending = quiz.questions.filter(question => hasNoSuggestion(question, key));
    let saved = 0;
    let tried = 0;
    let interrupted = false;
    for (let offset = 0; offset < pending.length; offset += 8) {
      const batch = pending.slice(offset, offset + 8);
      const input = (await Promise.all(batch.map(async ({ id, kind, hasImage, content, pages, ...question }) => {
        const sources = relatedSources({ id, content, ...question }, examples);
        if (!hasImage) return { id, kind, content, sources };
        try {
          return { id, kind, pages, label: question.label, sources, image: await quizImage(reference.id, id) };
        } catch (error) {
          if (error.status !== 404) throw error;
          return null;
        }
      }))).filter(Boolean);
      let output;
      try {
        if (input.length) output = await (await getQuizAI()).suggestAnswers(input);
      } catch (error) {
        if (saved) {
          interrupted = true;
          break;
        }
        if (imageAI?.gateway && error.status) throw error;
        const message = /quota|429|overload|503/i.test(error.message)
          ? 'Dịch vụ AI đang bận hoặc đã chạm hạn mức. Hãy thử lại sau.'
          : 'Chưa lấy được gợi ý đáp án. Hãy thử tải lại trang.';
        fail(message, 503);
      }
      const proposed = new Map();
      for (const entry of Array.isArray(output?.answers) ? output.answers : []) {
        const question = input.find(item => item.id === entry?.id);
        const value = question && answerValue(question.kind, entry.answer);
        if (!value) continue;
        proposed.set(question.id, proposed.has(question.id) && proposed.get(question.id)?.answer !== value ? null : { answer: value, quality: entry.quality });
      }
      if (proposed.size) saved += await saveSuggestions(reference, proposed);
      tried += batch.length;
      progress?.(tried, pending.length);
    }
    const current = (await getDoc(keyRef(reference.id))).data();
    return { saved, pending: pending.filter(question => hasNoSuggestion(question, current)).length, interrupted };
  }

  async function saveTable(reference, entries) {
    let saved = 0;
    await runTransaction(db, async transaction => {
      const quiz = (await transaction.get(reference)).data();
      requireOwner(quiz);
      const key = keyRef(reference.id);
      const previous = (await transaction.get(key)).data();
      const answers = previous?.answers || {};
      const suggestions = previous?.suggestions || {};
      const checks = previous?.suggestion_checks || {};
      const pages = previous?.pages || {};
      let changed = 0;
      for (const [id, update] of Object.entries(entries || {})) {
        const question = quiz.questions.find(item => String(item.id) === id);
        const value = question && answerValue(question.kind, update.answer);
        if (!value) fail('Có đáp án sai định dạng. Hãy kiểm tra bảng trước khi lưu.');
        if (value === answers[id]) continue;
        if ((answers[id] ?? null) !== update.previous_answer) fail('Đáp án đã thay đổi. Hãy tải lại đề rồi thử lại.', 409);
        answers[id] = value;
        delete suggestions[id];
        delete checks[id];
        delete pages[id];
        changed++;
      }
      saved = changed;
      if (changed) {
        const solutions = solutionsRef(reference.id);
        const explanations = (await transaction.get(solutions)).data()?.entries || {};
        const unbound = Object.keys(entries).filter(id => explanations[id]?.answer === null);
        if (unbound.length) {
          for (const id of unbound) explanations[id].answer = answers[id];
          transaction.set(solutions, { entries: explanations });
        }
        transaction.set(key, {
          answers, ...(Object.keys(suggestions).length ? { suggestions } : {}), ...(Object.keys(pages).length ? { pages } : {}),
          ...(Object.keys(checks).length ? { suggestion_checks: checks } : {}),
        });
        transaction.update(reference, { ready: Object.keys(answers).length,
          answer_revision: (quiz.answer_revision || 0) + 1, regrade_pending: true });
      }
    });
    let regraded = 0, regrade_pending = false;
    if (saved) {
      try { regraded = await synchronizeQuizGrades(reference.id); }
      catch { regrade_pending = true; }
    }
    return { saved, regraded, regrade_pending };
  }

  async function addQuestion(reference, values) {
    const { kind } = values;
    if (!Object.hasOwn(questionPoints, kind)) fail('Hãy chọn dạng câu hỏi.');
    const prompt = text(values.prompt, 2000);
    const items = kind === 'short' ? [] : (values.items || []).map(item => text(item, 400));
    if (!prompt || (kind !== 'short' && (items.length !== 4 || items.some(item => !item)))) {
      fail('Điền nội dung câu hỏi và đủ bốn lựa chọn hoặc mệnh đề.');
    }
    await runTransaction(db, async transaction => {
      const quiz = (await transaction.get(reference)).data();
      requireOwner(quiz);
      if (quizVisible(quiz)) fail('Đề đã đăng. Bạn có thể sửa bảng đáp án.');
      if (quiz.questions.length >= 60) fail('Mỗi đề trên bản Firebase có tối đa 60 câu.');
      const id = lastQuestionId(quiz) + 1;
      const numbers = new Set(quiz.questions.filter(question => question.kind === kind).map(question => question.number));
      let number = Math.max(0, ...numbers) + 1;
      if (number > 9999) {
        number = 1;
        while (numbers.has(number)) number++;
      }
      transaction.update(reference, {
        questions: [...quiz.questions, { id, number, kind, pages: [], content: { prompt, items } }],
        last_question_id: id,
        thpt: quiz.thpt || kind !== 'mcq',
      });
    });
    return { ok: true };
  }

  async function saveExplanation(reference, { question_id: id, explanation }) {
    if (typeof explanation !== 'string' || explanation.length > 2000) fail('Lời giải dài tối đa 2.000 ký tự.');
    explanation = explanation.trim();
    await runTransaction(db, async transaction => {
      const quiz = (await transaction.get(reference)).data();
      requireOwner(quiz);
      if (!quiz.questions.some(question => question.id === id)) fail('Không tìm thấy câu hỏi trong đề.', 404);
      const solutions = solutionsRef(reference.id);
      const key = (await transaction.get(keyRef(reference.id))).data();
      const existing = (await transaction.get(solutions)).data()?.entries || {};
      if (explanation) existing[id] = { text: explanation, answer: key?.answers?.[id] ?? null };
      else delete existing[id];
      transaction.set(solutions, { entries: existing });
    });
    return { explanation };
  }

  async function removeQuestion(reference, id) {
    if (!Number.isSafeInteger(id) || id < 1) fail('Không tìm thấy câu hỏi.', 404);
    await runTransaction(db, async transaction => {
      const quiz = (await transaction.get(reference)).data();
      requireOwner(quiz);
      if (quizVisible(quiz)) fail('Hãy gỡ đề khỏi nơi đã đăng trước khi xóa câu hỏi.', 409);
      const questions = quiz.questions.filter(question => question.id !== id);
      if (questions.length === quiz.questions.length) return;
      const key = keyRef(reference.id);
      const previous = (await transaction.get(key)).data();
      const solutions = solutionsRef(reference.id);
      const explanations = (await transaction.get(solutions)).data()?.entries;
      const answers = previous?.answers || {};
      const suggestions = previous?.suggestions || {};
      const checks = previous?.suggestion_checks || {};
      const pages = previous?.pages || {};
      delete answers[id];
      delete suggestions[id];
      delete checks[id];
      delete pages[id];
      if (previous) transaction.set(key, {
        answers, ...(Object.keys(suggestions).length ? { suggestions } : {}), ...(Object.keys(pages).length ? { pages } : {}),
        ...(Object.keys(checks).length ? { suggestion_checks: checks } : {}),
      });
      if (explanations && Object.hasOwn(explanations, id)) {
        delete explanations[id];
        transaction.set(solutions, { entries: explanations });
      }
      // Keep question images available to students reviewing submissions that reference them.
      transaction.update(reference, { questions, ready: Object.keys(answers).length, last_question_id: lastQuestionId(quiz) });
    });
    return { ok: true };
  }

  function requirePartPoints(quiz) {
    if (quiz.part_points && !validPartPoints(quiz.questions, quiz.part_points)) {
      fail('Hãy cập nhật phân bổ điểm cho các phần đang có câu hỏi.', 409);
    }
  }

  async function setPartPoints(reference, points) {
    await runTransaction(db, async transaction => {
      const quiz = (await transaction.get(reference)).data();
      requireOwner(quiz);
      if (quizVisible(quiz)) fail('Hãy gỡ đề khỏi nơi đã đăng trước khi sửa phân bổ điểm.', 409);
      if (!validPartPoints(quiz.questions, points)) fail('Nhập điểm cho mỗi phần có câu hỏi sao cho tổng đúng 10 điểm.');
      transaction.update(reference, { part_points: points });
    });
    return { ok: true };
  }

  function scoreCollection(id) {
    return collection(quizzes, id, 'first-scores');
  }

  function scoreRow(data) {
    return { score: data.score, max_score: data.max_score, display_name: data.display_name };
  }

  async function firstPracticeAttempt(uid, id) {
    const page = await getDocs(query(privateCollection(uid, 'attempts'), where('quiz', '==', id)));
    return page.docs.filter(entry => (entry.data().mode || 'practice') === 'practice').sort((a, b) => {
      const left = a.data().created;
      const right = b.data().created;
      return left.seconds - right.seconds || left.nanoseconds - right.nanoseconds || a.id.localeCompare(b.id);
    })[0];
  }

  async function publishFirstScore(id, visibility, submittedAttempt) {
    if (!['anonymous', 'named'].includes(visibility)) fail('Hãy chọn ẩn danh hoặc hiện tên hiển thị.');
    const user = currentUser();
    const choice = doc(privateCollection(user.uid, 'first-scores'), id);
    const existing = await getDoc(choice);
    if (submittedAttempt && existing.exists()) return null;
    const first = await firstPracticeAttempt(user.uid, id);
    if (submittedAttempt && first?.id !== submittedAttempt) return null;
    if (!existing.exists() && !first) fail('Bạn chưa nộp bài làm đầy đủ cho đề này.', 409);
    if (first) await attemptWithGrade(first.data(), first.id);
    const displayName = visibility === 'named' ? (await profile(user)).display_name : null;
    return runTransaction(db, async transaction => {
      const current = await transaction.get(choice);
      if (submittedAttempt && current.exists()) return null;
      const grading = first ? (await transaction.get(gradingRef(id, first.id))).data() : null;
      if (current.exists()) {
        const entry = doc(scoreCollection(id), current.data().entry_id);
        const published = (await transaction.get(entry)).data();
        if (!published) fail('Không tìm thấy điểm đã đăng.', 404);
        const data = { ...published, display_name: displayName,
          ...(grading ? { score: grading.result.score, max_score: grading.result.max_score } : {}) };
        transaction.update(entry, data);
        if (grading && grading.score_entry !== entry.id) transaction.update(gradingRef(id, first.id), { score_entry: entry.id });
        return scoreRow(data);
      }
      const entry = doc(scoreCollection(id));
      const { score, max_score } = grading?.result || first.data();
      const data = { score, max_score, display_name: displayName };
      transaction.set(choice, { entry_id: entry.id });
      transaction.set(doc(entry, 'private', 'owner'), { uid: user.uid, attempt_id: first.id });
      transaction.set(entry, data);
      if (grading) transaction.update(gradingRef(id, first.id), { score_entry: entry.id });
      return scoreRow(data);
    });
  }

  async function quizFirstScores(id, method, action, values, before) {
    const quiz = await getDoc(doc(quizzes, id));
    if (!quiz.data()?.published) fail('Điểm lần đầu chỉ hiển thị cho đề đang đăng trên Cộng đồng.', 404);
    if (action === 'mine' && method === 'POST') return { entry: await publishFirstScore(id, values.visibility) };
    if (action === 'mine' && method === 'GET') {
      const { uid } = currentUser();
      const choice = (await getDoc(doc(privateCollection(uid, 'first-scores'), id))).data();
      const data = choice ? (await getDoc(doc(scoreCollection(id), choice.entry_id))).data() : null;
      return { entry: data ? scoreRow(data) : null };
    }
    if (action || method !== 'GET') fail('Không tìm thấy thao tác điểm lần đầu.', 404);
    if (before && !/^[A-Za-z0-9]{20}$/.test(before)) fail('Không tìm thấy trang điểm lần đầu.');
    const after = before ? [startAfter(before)] : [];
    const page = await getDocs(query(scoreCollection(id), orderBy(documentId()), ...after, limit(21)));
    const rows = page.docs.slice(0, 20);
    return { entries: rows.map(entry => scoreRow(entry.data())),
      next_before: page.size > 20 ? rows.at(-1).id : null };
  }

  async function submitQuiz(reference, quiz, selected, visibility) {
    const user = currentUser();
    if (!quiz.questions.length || quiz.ready !== quiz.questions.length) fail('Hãy hoàn tất bảng đáp án trước khi làm bài.', 409);
    requirePartPoints(quiz);
    if (!Object.keys(selected || {}).length) fail('Hãy trả lời ít nhất một câu trước khi nộp.');
    await syncLearningHistory(user.uid);
    await setDoc(doc(privateCollection(user.uid, 'submitted'), reference.id), { submittedAt: serverTimestamp() });
    const attempt = doc(privateCollection(user.uid, 'attempts'));
    const result = await interactionTransaction(async transaction => {
      const current = (await transaction.get(reference)).data();
      const key = (await transaction.get(keyRef(reference.id))).data();
      const answers = Object.fromEntries(quiz.questions.map(question => [question.id, answerValue(question.kind, key?.answers?.[question.id])]));
      if (Object.values(answers).some(answer => answer === null)) fail('Đề có đáp án sai định dạng.', 422);
      const result = gradeQuiz(quiz, answers, selected);
      const applyLearning = await prepareLearning(transaction, user.uid, { ...quiz, id: reference.id }, result, attempt);
      const notify = await prepareNotification(transaction, quiz, reference.id, 'complete', attempt.id);
      const data = {
        quiz: reference.id, title: quiz.title, thpt: quiz.thpt, created: serverTimestamp(), score: result.score,
        max_score: result.max_score, questions: result.questions, ...quizClassification(quiz),
      };
      transaction.set(attempt, data);
      writeGradingSubmission(transaction, reference.id, attempt.id, data, current.answer_revision || 0);
      applyLearning();
      notify();
      return result;
    });
    void ensureAutomaticLearning(user.uid, attempt.id);
    let firstScoreWarning = false;
    let firstScorePrompt = false;
    if (quiz.published) {
      try {
        if (['anonymous', 'named'].includes(visibility)) await publishFirstScore(reference.id, visibility, attempt.id);
        else {
          const existing = await getDoc(doc(privateCollection(user.uid, 'first-scores'), reference.id));
          firstScorePrompt = !existing.exists() && (await firstPracticeAttempt(user.uid, reference.id))?.id === attempt.id;
        }
      } catch { firstScoreWarning = true; }
    }
    return { ...result, attempt_id: attempt.id, first_score_prompt: firstScorePrompt, first_score_warning: firstScoreWarning };
  }

  async function startQuickRun(values) {
    const { uid } = currentUser();
    const { quiz_id: id, count } = values;
    if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(id) || !Number.isInteger(count) || count < 5 || count > 10) {
      fail('Hãy chọn đề đã lưu và số câu từ 5 đến 10.');
    }
    const saved = await getDoc(doc(privateCollection(uid, 'saved'), id));
    if (!saved.exists()) fail('Hãy lưu đề trước khi luyện nhanh.', 409);
    const quiz = await getQuiz(doc(quizzes, id));
    const choices = quiz.questions.filter(question => question.kind === 'mcq').map(question => question.id);
    if (quiz.ready !== quiz.questions.length || choices.length < count) fail('Đề chưa đủ câu trắc nghiệm có đáp án.', 409);
    for (let index = 0; index < count; index++) {
      const selected = index + Math.floor(Math.random() * (choices.length - index));
      [choices[index], choices[selected]] = [choices[selected], choices[index]];
    }
    const run = await addDoc(privateCollection(uid, 'quick-runs'), {
      quiz: id, title: quiz.title, question_ids: choices.slice(0, count), created: serverTimestamp(),
    });
    return { id: run.id };
  }

  function practiceQuestionSignature(question) {
    return JSON.stringify([question.id, question.kind, question.number, question.content?.prompt || '',
      question.content?.items || [], Boolean(question.hasImage), question.label || '', question.pages || []]);
  }

  async function startAdaptivePractice(attempt, attemptId, questionId, afterAttempt) {
    const { uid } = currentUser();
    if (!attempt.questions.some(question => question.id === questionId)) fail('Không tìm thấy câu hỏi cần luyện.', 404);
    if (afterAttempt && (typeof afterAttempt !== 'string' || !(await ensureAutomaticLearning(uid, afterAttempt)))) {
      fail('Chưa cập nhật được lượt luyện vừa làm. Hãy thử lại sau.', 503);
    }
    const learner = await learnerForAttempt(attempt, questionId, attemptId);
    if (!learner.chapter_id || !learner.skill) return { available: false, message: 'Chưa xác định được kỹ năng của câu này. Bạn có thể hỏi gia sư thêm về cách giải.' };
    const [saved, community] = await Promise.all([
      getDocs(query(privateCollection(uid, 'saved'), orderBy('savedAt', 'desc'), limit(30))), listQuizzes('published', true),
    ]);
    const available = new Map(community.docs.map(entry => [entry.id, entry.data()]));
    for (const entry of saved.docs) {
      if (available.has(entry.id)) continue;
      const snapshot = await getDoc(doc(quizzes, entry.id)).catch(() => null);
      if (snapshot?.exists()) available.set(entry.id, snapshot.data());
    }
    const savedIds = new Set(saved.docs.map(entry => entry.id));
    const sources = [...available].filter(([, quiz]) => quiz.owner !== uid &&
      quiz.subject === learner.subject && quiz.grade_level === learner.grade_level && quiz.ready === quiz.questions.length && quiz.ready > 0)
      .sort(([a], [b]) => Number(savedIds.has(b)) - Number(savedIds.has(a)));
    const candidates = [];
    const seen = new Set();
    let analyzed = 0;
    for (const [id, quiz] of sources) {
      const known = (await getDoc(doc(privateCollection(uid, 'learning-questions'), id))).data();
      if (!known && (await getDoc(doc(privateCollection(uid, 'submitted'), id))).exists()) continue;
      const exposed = new Set(known?.question_ids || []);
      const allQuestions = quiz.questions.map(question => displayQuestion(question, quiz.source === 'image')).filter(Boolean);
      const firstNew = allQuestions.findIndex(question => !exposed.has(question.id));
      if (firstNew === -1) continue;
      const start = Math.floor(firstNew / 15) * 15;
      const questions = allQuestions.slice(start, start + 15);
      const analysis = await analyzeLearningQuestions(uid, id, { ...quiz, questions });
      if (!analysis) continue;
      for (const question of questions) {
        const assignment = analysis.assignments.find(item => item.id === question.id);
        if (assignment && !exposed.has(question.id)) candidates.push({ quiz: id, question, assignment, metadata: quiz });
      }
      analyzed++;
      const best = selectPracticeQuestion(candidates, learner, seen);
      if (best?.assignment.difficulty === learner.target_difficulty || analyzed >= 3) break;
    }
    const selected = selectPracticeQuestion(candidates, learner, seen);
    if (!selected) return { available: false, message: 'Chưa tìm được câu mới cùng kỹ năng trong các đề phù hợp. Bạn có thể lưu thêm đề từ Cộng đồng rồi thử lại.' };
    const reason = learner.assessment_status === 'conflicting'
      ? 'Kiểm tra lại kiến thức nền bằng một câu mới.'
      : learner.assessment_status === 'insufficient' ? 'Thêm một câu mới để gia sư hiểu cách bạn làm bài.'
        : 'Luyện một câu mới phù hợp với kết quả các lượt trước.';
    const adaptive = { attempt_id: attemptId, question_id: questionId, chapter_id: learner.chapter_id, skill: learner.skill, reason };
    const run = await addDoc(privateCollection(uid, 'quick-runs'), {
      quiz: selected.quiz, title: selected.metadata.title, question_ids: [selected.question.id],
      adaptive, analysis: { version: learningModelVersion, policy: aiReliabilityPolicy, assignments: [selected.assignment] },
      question_signature: practiceQuestionSignature(selected.question), created: serverTimestamp(),
    });
    return { available: true, id: run.id };
  }

  const bankSettingsRef = () => doc(db, 'question-bank-config', 'current');

  // A reward is tied to the original attempt and question, so retries and tabs cannot double-award it.
  async function petGame(previous = []) {
    if (!Array.isArray(previous) || previous.length > 40 * 60 ||
        previous.some(key => typeof key !== 'string' || !/^[A-Za-z0-9]{20}_\d{1,16}$/.test(key))) {
      fail('Danh sách câu đã ôn không hợp lệ.');
    }
    const { uid } = currentUser();
    const [pet, history, earned] = await Promise.all([
      getDoc(doc(privateCollection(uid, 'pet-game'), 'current')),
      getDocs(query(privateCollection(uid, 'attempts'), orderBy('created', 'desc'), limit(40))),
      getDocs(privateCollection(uid, 'pet-game-rewards')),
    ]);
    const rewarded = new Set(earned.docs.map(entry => entry.id));
    const answered = new Set(previous);
    const seen = new Set();
    for (const entry of history.docs) {
      const attempt = await attemptWithGrade(entry.data(), entry.id);
      const quiz = await getDoc(doc(quizzes, attempt.quiz)).catch(error => {
        if (error.code === 'permission-denied') return null;
        throw error;
      });
      if (!quiz?.exists()) continue;
      for (const question of attempt.questions || []) {
        const key = `${entry.id}_${question.id}`;
        const unique = `${attempt.quiz}_${question.id}`;
        if (seen.has(unique)) continue;
        seen.add(unique);
        if (answered.has(key) || rewarded.has(key) || !hasPracticeMistake(question) || !answerValue(question.kind, question.answer) ||
            !quiz.data().questions?.some(item => item.id === question.id)) continue;
        const { answer, given, matched, units, explanation, ...display } = question;
        return { pet: pet.data() || { food: 0, fed: 0 }, question: display,
          attempt_id: entry.id, quiz: attempt.quiz, title: attempt.title };
      }
    }
    return { pet: pet.data() || { food: 0, fed: 0 }, question: null };
  }

  async function petAnswer(values) {
    const { uid } = currentUser();
    if (!/^[A-Za-z0-9]{20}$/.test(values.attempt_id || '') || !Number.isSafeInteger(values.question_id)) fail('Câu hỏi không hợp lệ.');
    const entry = await getDoc(doc(privateCollection(uid, 'attempts'), values.attempt_id));
    if (!entry.exists()) fail('Không tìm thấy bài làm.', 404);
    const attempt = await attemptWithGrade(entry.data(), entry.id);
    const original = await getQuiz(doc(quizzes, attempt.quiz));
    const question = attempt.questions.find(item => item.id === values.question_id);
    if (!question || !hasPracticeMistake(question) || !original.questions.some(item => item.id === question.id)) fail('Câu hỏi đã thay đổi. Hãy chọn câu khác.', 409);
    const given = answerValue(question.kind, values.answer);
    const answer = answerValue(question.kind, question.answer);
    if (!given) fail('Hãy trả lời đầy đủ và đúng định dạng.');
    if (!answer) fail('Đáp án không còn khả dụng. Hãy chọn câu khác.', 409);
    const correct = given === answer;
    let awarded = false;
    if (correct) {
      const reward = doc(privateCollection(uid, 'pet-game-rewards'), `${entry.id}_${question.id}`);
      const pet = doc(privateCollection(uid, 'pet-game'), 'current');
      awarded = await runTransaction(db, async transaction => {
        const [oldReward, oldPet] = await Promise.all([transaction.get(reward), transaction.get(pet)]);
        if (oldReward.exists()) return false;
        const data = oldPet.data() || { food: 0, fed: 0 };
        transaction.set(reward, { attempt: entry.id, question: question.id, created: serverTimestamp() });
        transaction.set(pet, { food: data.food + 1, fed: data.fed, updated: serverTimestamp() });
        return true;
      });
    }
    const explanations = await attemptExplanations(attempt).catch(() => attempt.questions);
    const explanation = explanations.find(item => item.id === question.id)?.explanation || '';
    return { correct, awarded, answer: question.answer, given, explanation };
  }

  async function petBankStart(targetId = null, chapterId = null) {
    if (chapterId !== null) return await chapterBankStart(chapterId);
    const plan = await personalPracticePlan();
    if (!plan.settings.enabled || !plan.settings.total_items) return { available: false,
      message: 'Ngân hàng câu hỏi tương tự chưa sẵn sàng. Bạn có thể tiếp tục làm đề để ôn câu sai.' };
    if (targetId && !plan.targets.some(item => item.id === targetId)) return { available: false,
      message: 'Gợi ý đã thay đổi. Hãy cập nhật lại danh sách.' };
    const targets = targetId ? plan.targets.filter(item => item.id === targetId) :
      plan.targets.filter(item => item.reason === 'previous_mistake');
    for (const target of targets) {
      const result = await startBankPractice(target.id, null, true);
      if (!result.available) continue;
      const run = await quickRun(result.id, 'GET');
      return { available: true, run_id: result.id, question: run.quiz.questions[0], quiz: run.quiz.id, title: run.quiz.title };
    }
    return { available: false, message: 'Chưa có câu tương tự đã kiểm tra phù hợp với câu bạn từng làm sai.' };
  }

  async function chapterBankStart(chapterId) {
    const { uid } = currentUser();
    if (typeof chapterId !== 'string' || !curriculumChapter(chapterId)) fail('Hãy chọn một chương hợp lệ.', 400);
    const root = doc(db, 'question-banks', chapterId);
    const [settings, catalog] = await Promise.all([getDoc(bankSettingsRef()), getDoc(root)]);
    if (!settings.data()?.enabled || !settings.data()?.total_items) return {
      available: false, message: 'Ngân hàng câu hỏi chưa được mở trên Mindclock.',
    };
    if (!catalog.data()?.active) return {
      available: false, message: 'Ngân hàng chưa có câu hỏi cho chương này. Bạn có thể chọn chương khác.',
    };
    const [{ chapter, skills, records }, exposures] = await Promise.all([
      chapterLearning(chapterId),
      getDocs(query(privateCollection(uid, 'practice-items'), where('chapter_id', '==', chapterId))),
    ]);
    const seen = new Set(exposures.docs.map(entry => entry.id));
    const priorities = chapterBankPriorities(skills, records);
    for (const skill of priorities.skills) {
      const target = learningDifficulties[skill.target_difficulty];
      const distance = difficulty => Math.abs(target - learningDifficulties[difficulty]);
      const range = skill.status === 'insufficient' ? 0 : 1.5;
      const difficulties = Object.keys(learningDifficulties).filter(difficulty => distance(difficulty) <= range)
        .sort((a, b) => distance(a) - distance(b) || learningDifficulties[a] - learningDifficulties[b]);
      const reason = skill.level === 'foundation' ? 'Củng cố kỹ năng bạn đang yếu.' :
        skill.status === 'conflicting' ? 'Kiểm tra lại kỹ năng có kết quả chưa nhất quán.' :
        skill.status === 'insufficient' ? 'Lấy thêm dữ liệu để đánh giá kỹ năng này.' : 'Luyện theo mức hiện tại của bạn.';
      for (const verified of [true, false]) {
        for (const difficulty of difficulties) {
          const filters = [where('skill', '==', skill.skill), where('verified', '==', verified), where('difficulty', '==', difficulty)];
          let cursor = null;
          const pageSize = 24;
          while (true) {
            const page = await getDocs(query(collection(root, 'items'), ...filters, ...(cursor ? [startAfter(cursor)] : []), limit(pageSize)));
            const items = page.docs.map(entry => ({ ...entry.data(), id: entry.id })).filter(item =>
              item.active === true && item.chapter_id === chapterId && !seen.has(item.id) && validExerciseAssignment(item) &&
              (verified || item.answer_status === 'source_unverified'));
            const formPriority = item => priorities.forms.get(practiceScopeKey(item)) ?? 2;
            items.sort((a, b) => formPriority(a) - formPriority(b));
            for (const item of items) {
              const adaptive = { chapter_id: chapterId, skill: skill.skill, reason, catalog: true, bank_item_id: item.id };
              const id = await createBankRun(uid, chapter, item, adaptive);
              if (!id) continue;
              const { quiz } = await quickRun(id, 'GET');
              return { available: true, run_id: id, question: quiz.questions[0], quiz: quiz.id, title: quiz.title,
                skill_label: skill.label, exercise_label: exerciseType(item.exercise_type)?.label || '', difficulty, reason };
            }
            if (page.size < pageSize) break;
            cursor = page.docs.at(-1);
          }
        }
      }
    }
    return { available: false, message: 'Chưa còn câu mới phù hợp với kỹ năng và độ khó của bạn trong chương này.' };
  }

  async function petBankAnswer(values) {
    const { uid } = currentUser();
    if (!/^[A-Za-z0-9]{20}$/.test(values.run_id || '') || !Number.isSafeInteger(values.question_id)) fail('Câu hỏi không hợp lệ.');
    const reference = doc(privateCollection(uid, 'quick-runs'), values.run_id);
    const run = (await getDoc(reference)).data();
    if (!run || run.adaptive?.source !== 'bank' || run.question_ids.length !== 1 || run.question_ids[0] !== values.question_id) fail('Không tìm thấy câu hỏi trong ngân hàng.', 404);
    const result = await quickRun(values.run_id, 'POST', { [values.question_id]: values.answer });
    const question = result.questions[0];
    const correct = question.matched === question.units;
    let awarded = false;
    if (correct) {
      const reward = doc(privateCollection(uid, 'pet-game-rewards'), `${result.attempt_id}_${question.id}`);
      const pet = doc(privateCollection(uid, 'pet-game'), 'current');
      awarded = await runTransaction(db, async transaction => {
        const [oldReward, oldPet] = await Promise.all([transaction.get(reward), transaction.get(pet)]);
        if (oldReward.exists()) return false;
        const data = oldPet.data() || { food: 0, fed: 0 };
        transaction.set(reward, { attempt: result.attempt_id, question: question.id, created: serverTimestamp() });
        transaction.set(pet, { food: data.food + 1, fed: data.fed, updated: serverTimestamp() });
        return true;
      });
    }
    if (run.adaptive.bank_item_id && question.answer_status !== 'source_unverified') {
      await ensureAutomaticLearning(uid, result.attempt_id);
    }
    return { correct, awarded, answer: question.answer, attempt_id: result.attempt_id, explanation: '' };
  }

  async function feedPet() {
    const pet = doc(privateCollection(currentUser().uid, 'pet-game'), 'current');
    return await runTransaction(db, async transaction => {
      const data = (await transaction.get(pet)).data();
      if (!data?.food) fail('Hãy làm đúng một câu để nhận sách nhé.');
      const next = { food: data.food - 1, fed: data.fed + 1, updated: serverTimestamp() };
      transaction.set(pet, next);
      return { food: next.food, fed: next.fed };
    });
  }

  async function personalPracticePlan(refresh = false) {
    const { uid } = currentUser();
    const settings = (await getDoc(bankSettingsRef())).data() || {};
    const recent = await getDocs(query(privateCollection(uid, 'attempts'), orderBy('created', 'desc'), limit(40)));
    if (refresh && settings.enabled) {
      for (const attempt of recent.docs.slice(0, 3)) await ensureAutomaticLearning(uid, attempt.id);
    }
    const records = (await getDocs(query(privateCollection(uid, 'learning'), orderBy('updated', 'desc'), limit(200))))
      .docs.map(entry => entry.data()).filter(record => record.model_version === learningModelVersion && record.chapter_id && record.skill);
    const evidence = new Map();
    for (const record of records.filter(validExerciseAssignment)) for (const observation of record.observations || []) {
      evidence.set(`${observation.attempt}/${observation.key}`, { id: Number(observation.key.split('/').at(-1)),
        chapter_id: record.chapter_id, skill: record.skill, skill_label: record.skill_label,
        difficulty: observation.difficulty, evidence_status: 'verified', exercise_type: record.exercise_type || '',
        exercise_status: record.exercise_status || 'unresolved', taxonomy_version: record.taxonomy_version || '' });
    }
    const mistakes = [];
    let unclassified = 0;
    for (const entry of recent.docs) {
      const attempt = await attemptWithGrade(entry.data(), entry.id);
      for (const question of attempt.questions) {
        if (!hasPracticeMistake(question)) continue;
        const assignment = (attempt.analysis?.policy === aiReliabilityPolicy && attempt.analysis?.version === learningModelVersion &&
          attempt.analysis?.taxonomy_version === exerciseTaxonomyVersion
          ? attempt.analysis.assignments?.find(item => item.id === question.id && item.evidence_status === 'verified') : null) ||
          evidence.get(`${entry.id}/${attempt.quiz}/${question.id}`);
        if (!assignment || !validExerciseAssignment(assignment)) { unclassified++; continue; }
        mistakes.push({ attempt_id: entry.id, quiz: attempt.quiz, question, assignment,
          created: attempt.created.toMillis(), title: attempt.title });
      }
    }
    const targets = practiceTargets(records, mistakes);
    return { settings, targets, unclassified };
  }

  async function practiceRecommendations(refresh = false, focus = null) {
    const plan = await personalPracticePlan(refresh);
    return { ready: plan.settings.enabled === true && plan.settings.total_items > 0,
      mode: 'hybrid', unclassified: plan.unclassified,
      targets: plan.targets.map(target => {
        const chapter = curriculumChapter(target.chapter_id);
        return { id: target.id, subject: chapter?.subject || '', grade_level: chapter?.grade_level || '',
          chapter: chapter?.chapter || '', skill_label: target.skill_label || learningSkills[target.skill],
          exercise_label: exerciseType(target.exercise_type)?.label || '',
          reason: target.reason, source_title: target.seed?.title || '', focused: focus ?
            target.seed?.attempt_id === focus.attempt && target.seed?.question.id === Number(focus.question) ||
            target.observations?.some(item => item.attempt === focus.attempt && item.key.endsWith('/' + focus.question)) === true : false };
      }) };
  }

  async function bankTargetAnchor(target) {
    if (target.seed) return { attempt: target.seed.attempt_id, question: target.seed.question.id };
    const observation = target.observations?.find(item => item.correct < 1) || target.observations?.[0];
    if (!observation) return null;
    return { attempt: observation.attempt, question: Number(observation.key.split('/').at(-1)) };
  }

  async function createBankRun(uid, chapter, item, adaptive, anchorQuestion = null) {
    const run = doc(privateCollection(uid, 'quick-runs'));
    const exposure = doc(privateCollection(uid, 'practice-items'), item.id);
    const reference = doc(quizzes, item.quiz_id);
    const created = await interactionTransaction(async transaction => {
      if ((await transaction.get(exposure)).exists()) return false;
      const known = (await transaction.get(doc(privateCollection(uid, 'learning-questions'), item.quiz_id))).data();
      if (known?.question_ids?.includes(item.question_id)) return false;
      const quiz = (await transaction.get(reference)).data();
      const question = quiz?.questions.find(question => question.id === item.question_id);
      if (!question || quiz.ready !== quiz.questions.length || !(quiz.bank_catalog === true || quizVisible(quiz)) ||
          (anchorQuestion && practiceFingerprint(question) === practiceFingerprint(anchorQuestion))) return false;
      const assignment = { id: question.id, chapter_id: chapter.id, skill: item.skill,
        skill_label: item.skill_label, difficulty: item.difficulty, evidence_status: 'verified', exercise_type: item.exercise_type,
        exercise_status: 'verified', taxonomy_version: exerciseTaxonomyVersion };
      transaction.set(exposure, { chapter_id: chapter.id, quiz: item.quiz_id, question_id: item.question_id,
        ...(adaptive.bank_item_id ? { run_id: run.id } : {}), created: serverTimestamp() });
      transaction.set(run, { quiz: item.quiz_id, title: 'Luyện cá nhân · ' + chapter.chapter, question_ids: [question.id],
        adaptive: { ...adaptive, source: 'bank' }, analysis: { version: learningModelVersion, policy: aiReliabilityPolicy,
          taxonomy_version: exerciseTaxonomyVersion, assignments: [assignment] },
        question_signature: practiceQuestionSignature(question), created: serverTimestamp() });
      return true;
    });
    return created ? run.id : null;
  }

  async function startBankPractice(targetId, afterAttempt = null, bankOnly = false) {
    const { uid } = currentUser();
    if (afterAttempt) await ensureAutomaticLearning(uid, afterAttempt);
    const plan = await personalPracticePlan();
    if (!plan.settings.enabled || !plan.settings.total_items) return { available: false,
      message: 'Kho tài liệu chưa được kết nối. Các câu luyện sẽ khả dụng sau khi kho có câu hỏi đã kiểm tra.' };
    const target = plan.targets.find(item => item.id === targetId);
    if (!target) fail('Gợi ý đã thay đổi. Hãy cập nhật lại gợi ý trong Vườn ôn tập.', 409);
    const anchor = await bankTargetAnchor(target);
    if (!anchor) return { available: false, message: 'Cần thêm một bài làm đã phân loại để chọn câu luyện phù hợp.' };
    const anchorSnapshot = await getDoc(doc(privateCollection(uid, 'attempts'), anchor.attempt));
    const anchorQuestion = anchorSnapshot.data()?.questions.find(question => question.id === anchor.question);
    if (!anchorQuestion) fail('Không tìm thấy bài làm nguồn.', 409);
    const chapter = curriculumChapter(target.chapter_id);
    if (!chapter) fail('Chưa xác định được chương để luyện.', 409);
    const root = doc(db, 'question-banks', target.chapter_id);
    if (!(await getDoc(root)).data()?.active) return { available: false, message: 'Kho đang được bổ sung tài liệu cho chương này.' };
    const page = await getDocs(query(collection(root, 'items'), where('exercise_type', '==', target.exercise_type), limit(120)));
    const items = page.docs.map(entry => ({ ...entry.data(), id: entry.id }));
    const ranked = rankBankQuestions(items, target);
    const kind = target.seed?.question.kind;
    const adaptive = { attempt_id: anchor.attempt, question_id: anchor.question, chapter_id: target.chapter_id,
      skill: target.skill, reason: 'Luyện kiến thức từ những câu đã làm sai hoặc cần ôn thêm.', catalog: true };
    const matching = ranked.filter(item => !kind || item.kind === kind);
    for (const item of matching) {
      if (Math.abs(learningDifficulties[item.difficulty] - learningDifficulties[target.target_difficulty || 'basic']) > 1.5) continue;
      const id = await createBankRun(uid, chapter, item, adaptive, anchorQuestion);
      if (id) return { available: true, id, source: 'bank' };
    }
    if (bankOnly || !plan.settings.generation_enabled || !ranked.length) return { available: false,
      message: 'Chưa có câu mới đúng kỹ năng trong kho. Cần bổ sung câu hỏi hoặc tài liệu cùng dạng trước khi tạo thêm.' };
    // Generation is grounded in an actual verified bank item, never an empty catalog.
    const seedItem = matching.find(item => item.answer_status !== 'source_unverified') || ranked.find(item => item.answer_status !== 'source_unverified');
    if (!seedItem) return { available: false, message: 'Chưa có câu đã kiểm tra để tạo bài luyện mới.' };
    const seedQuiz = await getQuiz(doc(quizzes, seedItem.quiz_id));
    const seedQuestion = seedQuiz.questions.find(question => question.id === seedItem.question_id);
    if (!seedQuestion?.content?.prompt) return { available: false, message: 'Câu nguồn cần nội dung bằng chữ để tạo câu luyện mới.' };
    await setDoc(doc(privateCollection(uid, 'submitted'), seedItem.quiz_id), { submittedAt: serverTimestamp() });
    const [key, solutions, recent] = await Promise.all([getDoc(keyRef(seedItem.quiz_id)), getDoc(solutionsRef(seedItem.quiz_id)),
      getDocs(query(privateCollection(uid, 'attempts'), orderBy('created', 'desc'), limit(20)))]);
    const entry = solutions.data()?.entries?.[seedQuestion.id];
    const sourceAnswer = key.data()?.answers?.[seedQuestion.id];
    const explanation = entry?.text;
    if (!explanation || entry.answer !== sourceAnswer) return { available: false,
      message: 'Cần lời giải đã kiểm tra, khớp đáp án hiện tại của câu nguồn để tạo biến thể đáng tin cậy.' };
    const output = await (await getQuizAI()).generatePracticeQuestion({ seed: { ...seedQuestion,
      answer: key.data()?.answers?.[seedQuestion.id], explanation, chapter_id: target.chapter_id, skill: target.skill,
      source_title: seedQuiz.title, exercise_type: target.exercise_type, exercise_status: 'verified', taxonomy_version: exerciseTaxonomyVersion },
      target: { chapter_id: target.chapter_id, skill: target.skill, exercise_type: target.exercise_type,
      skill_label: target.skill_label, difficulty: target.target_difficulty, kind: kind || seedItem.kind },
      avoid: recent.docs.flatMap(entry => entry.data().questions.map(question => question.content?.prompt).filter(Boolean)).slice(0, 20) });
    const generated = output.question;
    if (!verifiedPracticeResult(generated, { ...target, kind: kind || seedItem.kind })) fail('Câu mới chưa đạt kiểm chứng.', 422);
    const reference = doc(quizzes), run = doc(privateCollection(uid, 'quick-runs'));
    const question = displayQuestion({ id: 1, number: 1, kind: generated.kind, pages: [], content: generated.content }, true);
    if (!question) fail('Câu mới chưa đúng định dạng.', 422);
    const quiz = { ...await initialQuiz('Bài luyện cá nhân · ' + chapter.chapter, 'manual'), questions: [question], ready: 1,
      subject: chapter.subject, grade_level: chapter.grade_level, topic: target.skill_label || chapter.chapter, practice_only: true };
    const batch = writeBatch(db);
    batch.set(reference, quiz);
    batch.set(keyRef(reference.id), { answers: { 1: generated.answer } });
    batch.set(solutionsRef(reference.id), { entries: { 1: { text: generated.explanation.slice(0, 2000), answer: generated.answer } } });
    batch.set(run, { quiz: reference.id, title: quiz.title, question_ids: [1], adaptive: { ...adaptive, source: 'generated' },
      analysis: { version: learningModelVersion, policy: aiReliabilityPolicy, taxonomy_version: exerciseTaxonomyVersion, assignments: [generated.assignment] },
      question_signature: practiceQuestionSignature(question), created: serverTimestamp() });
    await batch.commit();
    return { available: true, id: run.id, source: 'generated' };
  }

  function completedQuickRun(run) {
    return { quiz: { id: run.quiz, title: run.title, questions: run.result.questions, thpt: false, max_score: 10 },
      result: run.result, adaptive: run.adaptive || null };
  }

  async function quickRun(id, method, selected) {
    const { uid } = currentUser();
    const reference = doc(privateCollection(uid, 'quick-runs'), id);
    const run = (await getDoc(reference)).data();
    if (!run) fail('Không tìm thấy lượt luyện này. Hãy tạo lượt mới trong Đề đã lưu.', 404);
    if (run.result) {
      const attempt = (await getDoc(doc(privateCollection(uid, 'attempts'), run.result.attempt_id))).data();
      const result = attempt ? { ...run.result, ...await attemptWithGrade(attempt, run.result.attempt_id) } : run.result;
      return method === 'GET' ? completedQuickRun({ ...run, result }) : result;
    }
    const original = await getQuiz(doc(quizzes, run.quiz));
    const questions = run.question_ids.map(id => original.questions.find(question => question.id === id && (run.adaptive || question.kind === 'mcq')));
    if (questions.some(question => !question) || original.ready !== original.questions.length) {
      fail('Đề đã thay đổi. Hãy tạo lượt luyện mới.', 409);
    }
    if (run.adaptive && run.question_signature !== practiceQuestionSignature(questions[0])) {
      fail('Câu hỏi đã thay đổi. Hãy để gia sư chọn một câu mới.', 409);
    }
    const quiz = { id: run.quiz, title: run.title, questions, thpt: false, max_score: 10, ...quizClassification(original) };
    if (method === 'GET') return { quiz, result: null, adaptive: run.adaptive || null };
    const entries = Object.entries(selected || {});
    if (!entries.length || entries.some(([id, value]) => {
      const question = questions.find(question => String(question.id) === id);
      return !question || !answerValue(question.kind, value, true);
    })) {
      fail('Hãy chọn ít nhất một đáp án hợp lệ trong lượt luyện này.');
    }
    await syncLearningHistory(uid);
    await setDoc(doc(privateCollection(uid, 'submitted'), run.quiz), { submittedAt: serverTimestamp() });
    const attempt = doc(privateCollection(uid, 'attempts'));
    const completed = await interactionTransaction(async transaction => {
      const latest = (await transaction.get(reference)).data();
      if (latest.result) return latest.result;
      const key = (await transaction.get(keyRef(run.quiz))).data();
      const currentQuiz = (await transaction.get(doc(quizzes, run.quiz))).data();
      const answers = Object.fromEntries(questions.map(({ id, kind }) => [id, answerValue(kind, key?.answers?.[id])]));
      if (Object.values(answers).some(answer => !answer)) fail('Đề đã thay đổi. Hãy tạo lượt luyện mới.', 409);
      const result = { ...gradeQuiz(quiz, answers, selected), attempt_id: attempt.id, mode: 'quick' };
      const applyLearning = await prepareLearning(transaction, uid, quiz, result, attempt);
      const notify = await prepareNotification(transaction, original, run.quiz, 'complete', attempt.id);
      const data = {
        quiz: run.quiz, title: run.title, thpt: false, mode: 'quick', created: serverTimestamp(), score: result.score,
        max_score: result.max_score, questions: result.questions, ...quizClassification(quiz),
        ...(run.analysis ? { analysis: run.analysis } : {}),
      };
      transaction.set(attempt, data);
      writeGradingSubmission(transaction, run.quiz, attempt.id, data, currentQuiz.answer_revision || 0);
      transaction.update(reference, { result });
      applyLearning();
      notify();
      return result;
    });
    void ensureAutomaticLearning(uid, completed.attempt_id);
    return completed;
  }

  async function quizAction(id, action, method, values) {
    const reference = doc(quizzes, id);
    if (action === 'delete' && method === 'POST') {
      currentUser();
      await runTransaction(db, async transaction => {
        const existing = (await transaction.get(reference)).data();
        if (!existing) return;
        requireOwner(existing);
        transaction.delete(reference);
        transaction.delete(keyRef(id));
        transaction.delete(solutionsRef(id));
      });
      return { ok: true };
    }
    if (action === 'regrade' && method === 'POST') return { regraded: await synchronizeQuizGrades(id) };
    if (action === 'save') {
      const saved = doc(privateCollection(currentUser().uid, 'saved'), id);
      await interactionTransaction(async transaction => {
        const quiz = (await transaction.get(reference)).data();
        if (!quiz && values.saved) fail('Đề này đã được xóa.', 404);
        const existing = await transaction.get(saved);
        const notify = values.saved && !existing.exists()
          ? await prepareNotification(transaction, quiz, id, 'save', id) : () => {};
        if (values.saved && !existing.exists()) transaction.set(saved, { savedAt: serverTimestamp() });
        if (!values.saved && existing.exists()) transaction.delete(saved);
        notify();
      });
      return { ok: true };
    }
    if (action === 'unpublish' && method === 'POST') {
      currentUser();
      await updateDoc(reference, { published: false });
      return { ok: true };
    }
    if (action === 'question') return addQuestion(reference, values);
    if (action === 'remove-question' && method === 'POST') return removeQuestion(reference, values.question_id);
    if (action === 'part-points' && method === 'POST') return setPartPoints(reference, values.part_points);
    if (action === 'explanation' && method === 'POST') return saveExplanation(reference, values);
    if (action === 'answer-table') return saveTable(reference, values.answers);
    if (action === 'confirm-key') return saveTable(reference, Object.fromEntries(
      Object.entries(values.answers || {}).map(([id, answer]) => [id, { answer, previous_answer: null }]),
    ));

    const quiz = await getQuiz(reference);
    if (action === 'suggest-answers' && method === 'POST') return suggestQuizAnswers(reference, quiz, values.onProgress);
    if (action === 'grade') return addStudyActivity(await submitQuiz(reference, quiz, values.answers, values.first_score_visibility));
    if (action === 'streak-start' && method === 'POST') {
      if (!quiz.questions.length || quiz.ready !== quiz.questions.length) fail('Đề chưa có đủ đáp án.', 409);
      requirePartPoints(quiz);
      return recordStudyActivity();
    }
    if (method === 'GET' && (action === 'edit' || action === 'play')) {
      const editing = action === 'edit';
      if (editing) requireOwner(quiz);
      else if (!quiz.questions.length || quiz.ready !== quiz.questions.length) fail('Đề chưa có đủ đáp án.', 409);
      if (!editing) requirePartPoints(quiz);
      const [key, explanations] = editing ? (await Promise.all([getDoc(keyRef(id)), getDoc(solutionsRef(id))])).map(snapshot => snapshot.data()) : [];
      const sourceNames = { pdf: 'Đề từ PDF', image: 'Đề từ ảnh' };
      return {
        ...quiz, id, author: quizVisible(quiz) ? quiz.author : null, filename: editing ? sourceNames[quiz.source] || 'Đề nhập tay' : undefined,
        questions: quiz.questions.map(question => {
          if (!editing) return question;
          const answer = key?.answers?.[question.id] ?? null;
          const solution = explanations?.entries?.[question.id];
          return { ...question, answer, answer_page: key?.pages?.[question.id], suggested_answer: key?.suggestions?.[question.id],
            suggestion_quality: key?.suggestion_checks?.[question.id],
            explanation: text(solution?.text, 2000), explanation_stale: solution?.answer != null && solution.answer !== answer };
        }),
        max_score: 10, part_points_valid: !quiz.part_points || validPartPoints(quiz.questions, quiz.part_points),
      };
    }
    requireOwner(quiz);
    if (action === 'publish' || action === 'profile-visibility') {
      const shown = action === 'publish' || values.visible === true;
      await runTransaction(db, async transaction => {
        const current = (await transaction.get(reference)).data();
        requireOwner(current);
        if (shown) {
          if (!current.questions.length || current.ready !== current.questions.length) fail('Hãy hoàn tất bảng đáp án trước khi đăng.', 409);
          requirePartPoints(current);
        }
        transaction.update(reference, action === 'publish' ? { published: true } : { profile_published: shown });
      });
    } else if (action === 'rename') {
      const title = text(values.title, 150);
      if (!title) fail('Hãy nhập tên đề.');
      await updateDoc(reference, { title });
    } else if (action === 'classification') {
      const { subject, grade_level: grade } = values;
      if ((subject && !classification.subject.includes(subject)) || (grade && !classification.grade_level.includes(grade))) {
        fail('Hãy chọn môn học và lớp trong danh sách.');
      }
      await updateDoc(reference, { subject: subject || '', grade_level: grade || '', topic: text(values.topic, 100) });
    } else return fail('Chức năng này chưa có trên bản Firebase.', 404);
    return { ok: true };
  }

  async function reactionView(snapshot) {
    const counts = snapshot.data()?.reaction_counts || {};
    const uid = auth.currentUser?.uid;
    const own = uid && Object.values(counts).some(Boolean) ? await getDoc(doc(snapshot.ref, 'votes', uid)) : null;
    return { counts, mine: own?.data()?.choice || null };
  }

  async function setReaction(reference, choice, allowCreate, quizId = null) {
    const { uid } = currentUser();
    return interactionTransaction(async transaction => {
      const snapshot = await transaction.get(reference);
      if (!allowCreate && !snapshot.exists()) fail('Không tìm thấy bình luận.', 404);
      const vote = doc(reference, 'votes', uid);
      const current = (await transaction.get(vote)).data()?.choice || null;
      const counts = snapshot.data()?.reaction_counts || {};
      const quiz = quizId && choice && current !== choice ? (await transaction.get(doc(quizzes, quizId))).data() : null;
      const notify = quiz ? await prepareNotification(transaction, quiz, quizId, 'reaction', quizId) : () => {};
      if (current !== choice) {
        if (current) counts[current]--;
        if (choice) counts[choice] = (counts[choice] || 0) + 1;
        if (snapshot.exists()) transaction.update(reference, { reaction_counts: counts });
        else transaction.set(reference, { reaction_counts: counts });
        if (choice) transaction.set(vote, { choice });
        else transaction.delete(vote);
        notify();
      }
      return { counts, mine: choice };
    });
  }

  async function quizReactions(id, method, choice) {
    const reference = doc(quizzes, id, 'reactions', 'current');
    if (method === 'GET') return reactionView(await getDoc(reference));
    if (method !== 'POST' || (choice !== null && !quizReactionChoices.includes(choice))) fail('Cảm xúc không hợp lệ.');
    return setReaction(reference, choice, true, id);
  }

  async function quizComments(id, method, action, values, before, parent) {
    const quiz = await getDoc(doc(quizzes, id));
    if (!quiz.data()?.published) fail('Bình luận dành cho đề đang đăng trên Cộng đồng.', 404);
    let comments = collection(quiz.ref, 'comments');
    if (parent != null) {
      if (typeof parent !== 'string' || !commentIdPattern.test(parent)) fail('Không tìm thấy bình luận gốc.', 404);
      const root = await getDoc(doc(comments, parent));
      if (!root.exists()) fail('Không tìm thấy bình luận gốc.', 404);
      comments = collection(root.ref, 'replies');
    }
    if (method === 'GET' && !action) {
      const cursor = before ? /^(\d{1,12})\.(\d{1,9})\.([A-Za-z0-9]{20})$/.exec(before) : null;
      if (before && !cursor) fail('Không tìm thấy trang bình luận.');
      const after = cursor ? [startAfter(new Timestamp(Number(cursor[1]), Number(cursor[2])), cursor[3])] : [];
      const page = await getDocs(query(comments, orderBy('created', 'desc'), orderBy(documentId(), 'desc'), ...after, limit(21)));
      const docs = page.docs.slice(0, 20);
      const last = docs.at(-1)?.data().created;
      return { comments: await Promise.all(docs.map(async item => {
        const { body, author, created, owner } = item.data();
        const { counts, mine } = await reactionView(item);
        return { id: item.id, body, author, created: timestamp(created), mine: owner === auth.currentUser?.uid,
          likes: counts.like || 0, liked: mine === 'like', reactions: { counts, mine } };
      })), next_before: page.size > 20 ? `${last.seconds}.${last.nanoseconds}.${docs.at(-1).id}` : null };
    }
    if (method !== 'POST') fail('Không tìm thấy thao tác bình luận.', 404);
    const user = currentUser();
    if (action === 'like' || action === 'reaction') {
      if (typeof values.id !== 'string' || !commentIdPattern.test(values.id)) fail('Không tìm thấy bình luận.', 404);
      if (action === 'like' && typeof values.liked !== 'boolean') fail('Lượt thích không hợp lệ.');
      const choice = action === 'like' ? (values.liked ? 'like' : null) : values.reaction;
      if (choice !== null && !quizReactionChoices.includes(choice)) fail('Cảm xúc không hợp lệ.');
      const result = await setReaction(doc(comments, values.id), choice, false);
      if (action === 'reaction') return result;
      return { likes: result.counts.like || 0, liked: result.mine === 'like' };
    }
    if (action === 'remove') {
      if (typeof values.id !== 'string' || !commentIdPattern.test(values.id)) fail('Không tìm thấy bình luận.', 404);
      const reference = doc(comments, values.id);
      const existing = await getDoc(reference);
      if (existing.exists()) {
        if (existing.data().owner !== user.uid) fail('Bạn chỉ có thể xóa bình luận của mình.', 403);
        await deleteDoc(reference);
      }
      return { ok: true };
    }
    if (action) fail('Không tìm thấy thao tác bình luận.', 404);
    const body = typeof values.body === 'string' ? values.body.trim() : '';
    if (!body || body.length > 1000) fail('Nhập bình luận từ 1 đến 1.000 ký tự.');
    const author = await profile(user);
    const comment = doc(comments);
    await interactionTransaction(async transaction => {
      const notify = await prepareNotification(transaction, quiz.data(), id, 'comment', comment.id, parent || '');
      transaction.set(comment, { body, owner: user.uid, author, created: serverTimestamp() });
      notify();
    });
    return { comment: { id: comment.id, body, author, created: timestamp(), mine: true,
      likes: 0, liked: false, reactions: { counts: {}, mine: null } } };
  }

  async function quizImage(id, asset) {
    const snapshot = await getDoc(imageRef(id, asset));
    if (!snapshot.exists()) fail('Không tìm thấy ảnh câu hỏi.', 404);
    return new Blob([snapshot.data().jpeg.toUint8Array()], { type: 'image/jpeg' });
  }

  async function attemptExplanations(attempt) {
    const snapshot = await getDoc(solutionsRef(attempt.quiz)).catch(error => {
      if (error.code === 'permission-denied' || error.code === 'unavailable') return null;
      throw error;
    });
    const entries = snapshot?.data()?.entries;
    return attempt.questions.map(question => {
      const solution = entries?.[question.id];
      if (!solution || (solution.answer != null && solution.answer !== question.answer)) return question;
      return { ...question, explanation: text(solution.text, 2000) };
    });
  }

  async function explainAttemptQuestion(attempt, attemptReference, values) {
    if (!imageAI?.gateway) fail('Gia sư AI đang chờ cấu hình.', 503);
    const message = typeof values.message === 'string' ? values.message.trim() : '';
    if (!message || message.length > 1000) fail('Hãy nhập câu hỏi từ 1 đến 1.000 ký tự.');
    const target = resolveStudyQuestion(attempt.questions, values.question_id, message);
    if (target.error) fail(target.error);
    const question = target.question;
    if (!question) fail('Không tìm thấy câu hỏi trong bài làm của bạn.', 404);
    const { kind, number, content, label, pages } = question;
    const unverified = question.answer_status === 'source_unverified';
    const answer = unverified ? null : question.answer;
    const given = question.id === values.question_id && answerValue(kind, values.practice_answer) || question.given;
    const helpMode = values.help_mode || 'explain';
    if (!['hint', 'explain'].includes(helpMode)) fail('Hãy chọn gợi ý hoặc giải thích.');
    const [withExplanations, rating, learner] = await Promise.all([attemptExplanations(attempt),
      getDoc(doc(attemptReference, 'ai-feedback', String(question.id))), learnerForAttempt(attempt, question.id, attemptReference.id)]);
    const explanation = unverified ? null : withExplanations.find(item => item.id === question.id)?.explanation;
    const sources = relatedSources(question, withExplanations.filter(item => item.answer_status !== 'source_unverified'));
    if (explanation) sources.unshift({ kind: 'author', title: 'Lời giải của tác giả', text: explanation });
    const feedback = {
      review: 'Học sinh báo lời giải trước chưa đúng hoặc chưa rõ. Hãy kiểm tra lại và thử cách giải khác.',
      useful: 'Học sinh đánh giá cách giải trước dễ hiểu. Giữ cách trình bày khi trả lời tiếp.',
    }[rating.data()?.rating] || '';
    const history = question.id === values.question_id && Array.isArray(values.history) ? studyContextHistory(values.history).slice(-7).map(turn => ({
      question: text(turn?.question, 1000), reply: text(turn?.reply, 4000),
    })).filter(turn => turn.question && turn.reply) : [];
    const image = question.hasImage ? await quizImage(attempt.quiz, question.id) : null;
    let output;
    try {
      output = await (await getQuizAI()).explainAttemptQuestion({ question: { kind, number, content, answer, given, label, pages },
        image, message, history, sources, feedback, learner, help_mode: helpMode });
    } catch (error) {
      if (explanation && helpMode === 'explain') return { reply: explanation, learner,
        quality: { status: 'author', sources: [{ title: 'Lời giải của tác giả' }] } };
      if (imageAI?.gateway && error.status) throw error;
      if (Number(error.status ?? error.customData?.httpStatus) === 429 || /quota|429/i.test(error.message)) {
        fail('Dịch vụ AI đã chạm hạn mức. Hãy thử lại sau.', 429);
      }
      if (/abort|timeout|timed out/i.test(error.message)) fail('Dịch vụ AI phản hồi chậm. Bạn có thể gửi lại câu hỏi.', 504);
      fail('AI chưa trả lời được. Hãy thử gửi lại câu hỏi.', 502);
    }
    const reply = text(output?.reply, 4000);
    if (!reply) fail('AI chưa có câu trả lời. Hãy thử diễn đạt câu hỏi rõ hơn.', 502);
    if (explanation && helpMode === 'explain' && output.quality?.status === 'insufficient') {
      return { reply: explanation, learner, quality: { status: 'author', sources: [{ title: 'Lời giải của tác giả' }] } };
    }
    return { reply, quality: output.quality, learner };
  }

  async function previewAnswers(id, input, fromImage) {
    const quiz = await quizAction(id, 'edit', 'GET', {});
    if (!fromImage) {
      const { previewPdfKey } = await import('./pdf-import.js');
      return previewPdfKey(input, quiz);
    }
    const pending = quiz.questions.filter(question => !question.answer);
    const response = await readImages([input], 'answer-key', {
      code: quiz.code, questions: pending.map(({ number, kind }) => ({ number, kind })),
    });
    const matches = [];
    for (const question of pending) {
      const found = [...new Set((Array.isArray(response.answers) ? response.answers : []).flatMap(entry => {
        if (entry?.kind !== question.kind || entry.number !== question.number) return [];
        const value = answerValue(question.kind, entry.answer);
        return value ? [value] : [];
      }))];
      if (found.length === 1) {
        const entry = response.answers.find(entry => entry.kind === question.kind && entry.number === question.number &&
          answerValue(question.kind, entry.answer) === found[0]);
        matches.push({ id: question.id, kind: question.kind, number: question.number, answer: found[0], quality: entry?.quality });
      }
    }
    if (!matches.length) fail('Chưa ghép được đáp án. Hãy dùng ảnh có số câu và đáp án rõ ràng.');
    return { answers: matches, pending: pending.length, ignored: Math.max(0, (response.answers?.length || 0) - matches.length) };
  }

  async function profileByUsername(username) {
    const key = username.toLowerCase();
    if (!usernamePattern.test(key)) return null;
    const matches = await getDocs(query(profiles, where('username', '==', key), limit(1)));
    return matches.docs[0] || null;
  }

  async function findPeople(value) {
    const name = (value || '').replace(/^@/, '').trim().toLowerCase();
    if (!name) return { people: [] };
    const exact = await profileByUsername(name);
    if (exact) return { people: [exact.data()] };
    const candidates = await getDocs(query(profiles, limit(50)));
    return { people: candidates.docs.map(item => item.data()).filter(person => person.display_name.toLowerCase().includes(name)) };
  }

  async function relationship(uid) {
    const viewer = auth.currentUser?.uid;
    if (!viewer) return 'guest';
    if (viewer === uid) return 'self';
    const [outgoing, incoming] = await Promise.all([getDoc(followRef(viewer, uid)), getDoc(followRef(uid, viewer))]);
    return followStatus(outgoing.exists(), incoming.exists());
  }

  async function publicProfile(username) {
    const match = await profileByUsername(username);
    if (!match) fail('Không tìm thấy hồ sơ.', 404);
    const [visible, status, streak] = await Promise.all([
      getDocs(query(quizzes, where('owner', '==', match.id), where('profile_published', '==', true), limit(60))),
      relationship(match.id),
      readStudyStreak(match.id).catch(() => null),
    ]);
    return { ...match.data(), quizzes: visible.docs.map(summarize), relationship: status, study_streak: streak };
  }

  async function setFollow(username, following) {
    const user = currentUser();
    if (typeof following !== 'boolean') fail('Thao tác theo dõi không hợp lệ.');
    const target = await profileByUsername(username);
    if (!target) fail('Không tìm thấy hồ sơ.', 404);
    if (target.id === user.uid) fail('Bạn không thể theo dõi chính mình.');
    const reference = followRef(user.uid, target.id);
    await runTransaction(db, async transaction => {
      const exists = (await transaction.get(reference)).exists();
      if (following && !exists) transaction.set(reference, { follower: user.uid, followed: target.id });
      if (!following && exists) transaction.delete(reference);
    });
    return { relationship: await relationship(target.id) };
  }

  async function contacts() {
    const { uid } = currentUser();
    const [outgoing, incoming] = await Promise.all([
      getDocs(query(follows, where('follower', '==', uid))),
      getDocs(query(follows, where('followed', '==', uid))),
    ]);
    const following = new Set(outgoing.docs.map(edge => edge.data().followed));
    const followers = new Set(incoming.docs.map(edge => edge.data().follower));
    const people = (await Promise.all([...new Set([...following, ...followers])].map(async other => {
      const profile = await getDoc(doc(profiles, other));
      if (!profile.exists()) return null;
      return { ...profile.data(), relationship: followStatus(following.has(other), followers.has(other)) };
    }))).filter(Boolean).sort((a, b) =>
      a.display_name.localeCompare(b.display_name, 'vi') || a.username.localeCompare(b.username)
    );
    return {
      friends: people.filter(person => person.relationship === 'friend'),
      following: people.filter(person => person.relationship !== 'follower'),
      followers: people.filter(person => person.relationship !== 'following'),
    };
  }

  return async (path, options) => {
    await auth.authStateReady();
    const url = new URL(path, 'https://local.onde/');
    const [route, id, action, asset] = url.pathname.slice(1).split('/').map(decodeURIComponent);
    const method = options?.method || 'GET';
    const values = typeof options?.body === 'string' ? JSON.parse(options.body) : options?.body || {};
    try {
      if (route === 'workspace') return await workspace();
      if (route === 'study-streak' && !id && method === 'GET') return await readStudyStreak(currentUser().uid);
      if (route === 'study-schedule' && !asset) return await studySchedule(id, action, method, values);
      if (route === 'pet-game' && id === 'status' && method === 'GET') {
        const snapshot = await getDoc(doc(privateCollection(currentUser().uid, 'pet-game'), 'current'));
        return snapshot.data() || { food: 0, fed: 0 };
      }
      if (route === 'pet-game' && !id && method === 'GET') return await petGame();
      if (route === 'pet-game' && id === 'next' && method === 'POST') return await petGame(values.seen);
      if (route === 'pet-game' && id === 'answer' && method === 'POST') return await addStudyActivity(await petAnswer(values));
      if (route === 'pet-game' && id === 'bank-start' && method === 'POST') return await petBankStart(values.target_id, values.chapter_id);
      if (route === 'pet-game' && id === 'bank-answer' && method === 'POST') return await addStudyActivity(await petBankAnswer(values));
      if (route === 'pet-game' && id === 'feed' && method === 'POST') return await feedPet();
      if (route === 'garden-assessment' && method === 'GET') {
        currentUser();
        return id ? await gardenChapterAssessment(id) : { chapters: curriculumChapters };
      }
      if (route === 'practice-recommendations' && method === 'GET') return await practiceRecommendations(false,
        { attempt: url.searchParams.get('attempt'), question: url.searchParams.get('question') });
      if (route === 'practice-recommendations' && id === 'refresh' && method === 'POST') return await practiceRecommendations(true);
      if (route === 'practice-recommendations' && id === 'start' && method === 'POST') return await startBankPractice(values.target_id, values.after_attempt);
      if (route === 'notifications' && method === 'POST') return await readNotifications(id);
      if (route === 'account') return await accountAction(id, values);
      if (route === 'avatars') return await avatarAction(id, method, values);
      if (route === 'import') return await importPdf(values);
      if (route === 'image-quiz') return await importImages(values);
      if (route === 'quick-runs' && !id && method === 'POST') return await startQuickRun(values);
      if (route === 'quick-runs' && id && method === 'GET') return await quickRun(id, method);
      if (route === 'quick-runs' && id && method === 'POST') return await addStudyActivity(await quickRun(id, method, values.answers));
      if (route === 'quizzes' && id === 'manual') return await createQuiz(values);
      if (route === 'quizzes' && id && action === 'comments') return await quizComments(id, method, asset, values, url.searchParams.get('before'),
        method === 'GET' ? url.searchParams.get('parent') : values.parent);
      if (route === 'quizzes' && id && action === 'first-scores') return await quizFirstScores(id, method, asset, values, url.searchParams.get('before'));
      if (route === 'quizzes' && id && action === 'reactions' && !asset) return await quizReactions(id, method, values.reaction);
      if (route === 'quizzes' && action === 'image' && asset) return await quizImage(id, asset);
      if (route === 'quizzes' && ['answer-key', 'answer-key-image'].includes(action)) return await previewAnswers(id, values, action === 'answer-key-image');
      if (route === 'quizzes' && id && action) return await quizAction(id, action, method, values);
      if (route === 'friends' && method === 'GET') return await contacts();
      if (route === 'people' && id && action === 'follow' && method === 'POST') return await setFollow(id, values.following);
      if (route === 'people' && method === 'GET') return id ? await publicProfile(id) : await findPeople(url.searchParams.get('q'));
      if (route === 'attempts' && id && ((!action && method === 'GET') || (['study-chat', 'study-feedback', 'adaptive-practice'].includes(action) && method === 'POST' && !asset))) {
        const reference = doc(privateCollection(currentUser().uid, 'attempts'), id);
        const attempt = await getDoc(reference);
        if (!attempt.exists()) fail('Không tìm thấy bài làm.', 404);
        const data = await attemptWithGrade(attempt.data(), id);
        if (action === 'adaptive-practice' && values.bank === true) {
          const learner = await learnerForAttempt(data, values.question_id, id);
          return await startBankPractice(practiceScopeKey(learner), values.after_attempt);
        }
        if (action === 'adaptive-practice') return await startAdaptivePractice(data, id, values.question_id, values.after_attempt);
        if (action === 'study-chat') return await explainAttemptQuestion(data, reference, values);
        if (action === 'study-feedback') {
          if (!data.questions.some(question => question.id === values.question_id) || !['useful', 'review'].includes(values.rating)) {
            fail('Phản hồi không hợp lệ.');
          }
          await setDoc(doc(reference, 'ai-feedback', String(values.question_id)), { rating: values.rating, updated: serverTimestamp() });
          return { ok: true };
        }
        const [questions, quiz] = await Promise.all([attemptExplanations(data), getDoc(doc(quizzes, data.quiz)).catch(error => {
          if (error.code === 'permission-denied') return null;
          throw error;
        })]);
        void ensureAutomaticLearning(currentUser().uid, id);
        return { ...data, questions, learner: await learnerForAttempt(data), published: Boolean(quiz?.data()?.published),
          attempt_id: id, mode: data.mode || 'practice', created: timestamp(data.created) };
      }
      fail('Chức năng này chưa có trên bản Firebase.', 404);
    } catch (error) {
      if (error.code === 'permission-denied') fail('Bạn không có quyền truy cập nội dung này.', 403);
      if (error.code === 'auth/email-already-in-use') fail('Tên tài khoản đã được sử dụng.');
      if (error.code?.startsWith('auth/')) fail('Kiểm tra tên tài khoản, mật khẩu và kết nối rồi thử lại.');
      throw error;
    }
  };
}
