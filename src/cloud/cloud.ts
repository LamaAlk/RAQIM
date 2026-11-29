/**
 * Shared database layer (Firebase Auth + Firestore).
 *
 * Accounts
 *   - Every user gets a random 7-character code. Reserving it with a name and a
 *     password creates a Firebase Auth account whose e-mail is `<code>@raqim.codes`,
 *     so the code + password pair is what signs the user in on any device.
 *   - The admin (ADMIN_EMAIL) signs in with Google instead of a code.
 *
 * Collections (see /firestore.rules for who may read and write each one)
 *   codes/{CODE}                         → { uid, name }            code → account lookup
 *   profiles/{uid}                       → public card: name, code, privacy choices
 *   users/{uid}/blobs/{name}_meta|_c{i}  → the user's own data, split into chunks
 *   users/{uid}/friends/{friendUid}      → people this user added
 *   users/{uid}/planPerms/{planId}       → follow / details / posts permission per plan
 *   users/{uid}/planFollowers/{planId}__{followerUid}
 *   users/{uid}/inbox/{id}               → notifications (gifts, follows, new posts…)
 *   views/{uid}/levels/{friends|public}  → what friends / everyone can see of the sahifa
 *   posts/{id}                           → shared posts (from the side panel)
 *   flags/{id}                           → flags (hashtags), issued by the admin only
 */
import { FirebaseApp, initializeApp } from 'firebase/app';
import {
  Auth,
  GoogleAuthProvider,
  User,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
} from 'firebase/auth';
import {
  Firestore,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { ADMIN_EMAIL, FIREBASE_CONFIG } from '../firebaseConfig';
import { PlanSharing, PrivacyLevel } from '../types';
import { generateRandomUserCode, isValidUserCode, normalizeCode } from '../utils/userCodeAuth';

// ─────────────────────────────────────────────────────────────── setup

export const isCloudConfigured = Boolean(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId);

let _app: FirebaseApp | null = null;
let _auth: Auth | null = null;
let _db: Firestore | null = null;

function cloud(): { auth: Auth; db: Firestore } {
  if (!isCloudConfigured) {
    throw new CloudError('not_configured', 'قاعدة البيانات المشتركة غير مربوطة بعد.');
  }
  if (!_app) {
    _app = initializeApp(FIREBASE_CONFIG);
    _auth = getAuth(_app);
    _db = getFirestore(_app);
  }
  return { auth: _auth!, db: _db! };
}

export class CloudError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

const CODE_EMAIL_DOMAIN = 'raqim.codes';
export const MIN_PASSWORD_LENGTH = 6;

export function codeToEmail(code: string): string {
  return `${normalizeCode(code).toLowerCase()}@${CODE_EMAIL_DOMAIN}`;
}

export function isAdminUser(user: User | null | undefined): boolean {
  return Boolean(user && user.email === ADMIN_EMAIL && user.emailVerified);
}

function authErrorToArabic(err: unknown): CloudError {
  const code = (err as { code?: string })?.code || '';
  const map: Record<string, string> = {
    'auth/invalid-credential': 'الكود أو الرقم السري غير صحيح.',
    'auth/wrong-password': 'الرقم السري غير صحيح.',
    'auth/user-not-found': 'لا يوجد حساب بهذا الكود.',
    'auth/invalid-email': 'الكود غير صالح.',
    'auth/email-already-in-use': 'هذا الكود محجوز، جرّب كودًا آخر.',
    'auth/weak-password': `الرقم السري قصير، ${MIN_PASSWORD_LENGTH} خانات على الأقل.`,
    'auth/too-many-requests': 'محاولات كثيرة، انتظر قليلًا ثم حاول مرة أخرى.',
    'auth/network-request-failed': 'لا يوجد اتصال بالإنترنت.',
    'auth/popup-closed-by-user': 'أُغلقت نافذة الدخول قبل الإكمال.',
    'auth/unauthorized-domain': 'نطاق الموقع غير مضاف في إعدادات Firebase (Authorized domains).',
    'auth/operation-not-allowed': 'طريقة الدخول هذه غير مفعّلة في إعدادات Firebase.',
    'auth/requires-recent-login': 'لأمانك، سجّل الدخول من جديد ثم أعد المحاولة.',
    'permission-denied': 'لا تملك صلاحية لهذا الإجراء.',
  };
  if (err instanceof CloudError) return err;
  return new CloudError(code || 'unknown', map[code] || 'تعذر الاتصال بقاعدة البيانات، حاول مرة أخرى.');
}

// ─────────────────────────────────────────────────────────────── types

export interface CloudProfile {
  uid: string;
  code: string;
  name: string;
  nowStatus: string;
  /** Who can see the sahifa (calendar, notebook style, stickers, shared plans). */
  sahifaPrivacy: PrivacyLevel;
  /** Who can gift stickers onto the sahifa. */
  giftPrivacy: PrivacyLevel;
  isAdmin?: boolean;
  updatedAt?: unknown;
}

export interface FriendRecord {
  uid: string;
  code: string;
  name: string;
  addedAt: number;
}

export type InboxType = 'sticker_gift' | 'friend_added' | 'plan_follow' | 'plan_post';

export interface InboxItem {
  id: string;
  type: InboxType;
  fromUid: string;
  fromCode: string;
  fromName: string;
  createdAt: number;
  read: boolean;
  /** sticker_gift */
  imageDataUrl?: string;
  note?: string;
  accepted?: boolean;
  /** plan_follow / plan_post */
  planId?: string;
  planName?: string;
  postId?: string;
  postTitle?: string;
}

export interface FlagDef {
  id: string;
  label: string;
  /** daily: one hall per day that closes when the day ends. standing: one permanent hall. */
  kind: 'daily' | 'standing';
  active: boolean;
  order: number;
}

export interface SharedPost {
  id: string;
  authorUid: string;
  authorCode: string;
  authorName: string;
  title: string;
  text: string;
  imageDataUrl?: string;
  flags: string[];
  visibility: 'friends' | 'public';
  dateStr: string;
  planId?: string;
  planName?: string;
  createdAt: number;
}

/** What a visitor can see of someone's sahifa. Built by the owner's app. */
export interface SahifaView {
  ownerUid: string;
  ownerCode: string;
  ownerName: string;
  nowStatus: string;
  level: 'friends' | 'public';
  /** JSON of a partial AppState (projects, calendar look, time config). */
  stateJson: string;
  /** JSON of CalendarSticker[] (images compressed). */
  stickersJson: string;
  giftAllowed: boolean;
  updatedAt: number;
}

// ─────────────────────────────────────────────────────────────── built-in flags

/** The flags that exist before the admin adds any in the database. */
export const DEFAULT_FLAGS: FlagDef[] = [
  { id: 'today', label: 'اليوم', kind: 'daily', active: true, order: 1 },
  { id: 'project_journey', label: 'رحلة مشروع', kind: 'standing', active: true, order: 2 },
];

export function todayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** The hall a flag points to. Daily flags get one hall per day. */
export function flagHallKey(flag: FlagDef, dateStr = todayKey()): string {
  return flag.kind === 'daily' ? `${flag.id}:${dateStr}` : flag.id;
}

export function parseHallKey(key: string): { flagId: string; dateStr?: string } {
  const [flagId, dateStr] = key.split(':');
  return { flagId, dateStr };
}

/** A daily hall closes when its day is over. */
export function isHallOpen(key: string): boolean {
  const { dateStr } = parseHallKey(key);
  return !dateStr || dateStr === todayKey();
}

// ─────────────────────────────────────────────────────────────── auth

export function watchAuth(cb: (user: User | null) => void): () => void {
  if (!isCloudConfigured) {
    cb(null);
    return () => undefined;
  }
  return onAuthStateChanged(cloud().auth, cb);
}

/**
 * Reserves a fresh random code for a new user and signs them in.
 * Retries with a new code in the (rare) case the code is taken.
 */
export async function reserveCodeAccount(params: {
  name: string;
  password: string;
  preferredCode?: string;
}): Promise<{ user: User; profile: CloudProfile }> {
  const name = params.name.trim();
  const password = params.password;
  if (name.length < 2) throw new CloudError('name', 'اكتب اسمك (حرفان على الأقل).');
  if (password.length < MIN_PASSWORD_LENGTH)
    throw new CloudError('password', `الرقم السري ${MIN_PASSWORD_LENGTH} خانات على الأقل.`);

  const { auth, db } = cloud();
  let code = params.preferredCode && isValidUserCode(params.preferredCode)
    ? normalizeCode(params.preferredCode)
    : generateRandomUserCode();

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const cred = await createUserWithEmailAndPassword(auth, codeToEmail(code), password);
      const profile = await createProfileDocs(db, cred.user.uid, code, name);
      return { user: cred.user, profile };
    } catch (err) {
      if ((err as { code?: string })?.code === 'auth/email-already-in-use') {
        code = generateRandomUserCode();
        continue;
      }
      throw authErrorToArabic(err);
    }
  }
  throw new CloudError('code_taken', 'تعذر حجز كود، حاول مرة أخرى.');
}

async function createProfileDocs(
  db: Firestore,
  uid: string,
  code: string,
  name: string,
  isAdmin = false
): Promise<CloudProfile> {
  const profile: CloudProfile = {
    uid,
    code,
    name,
    nowStatus: '',
    sahifaPrivacy: 'only_me',
    giftPrivacy: 'only_me',
    ...(isAdmin ? { isAdmin: true } : {}),
  };
  const batch = writeBatch(db);
  batch.set(doc(db, 'codes', code), { uid, name, createdAt: serverTimestamp() });
  batch.set(doc(db, 'profiles', uid), { ...profile, updatedAt: serverTimestamp() });
  await batch.commit();
  return profile;
}

export async function loginWithCode(code: string, password: string): Promise<User> {
  const clean = normalizeCode(code);
  if (!isValidUserCode(clean)) throw new CloudError('code', 'الكود يتكون من 7 أحرف وأرقام.');
  try {
    const cred = await signInWithEmailAndPassword(cloud().auth, codeToEmail(clean), password);
    return cred.user;
  } catch (err) {
    throw authErrorToArabic(err);
  }
}

/** Admin sign-in (Google). Creates the admin's code and profile on first sign-in. */
export async function loginAsAdmin(nameIfNew = 'لمى'): Promise<User> {
  const { auth, db } = cloud();
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ login_hint: ADMIN_EMAIL, prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    if (!isAdminUser(cred.user)) {
      await signOut(auth);
      throw new CloudError('not_admin', 'هذا الدخول مخصص لحساب المشرفة فقط.');
    }
    const existing = await getDoc(doc(db, 'profiles', cred.user.uid));
    if (!existing.exists()) {
      let created = false;
      for (let attempt = 0; attempt < 5 && !created; attempt++) {
        const code = generateRandomUserCode();
        const taken = await getDoc(doc(db, 'codes', code));
        if (taken.exists()) continue;
        await createProfileDocs(db, cred.user.uid, code, nameIfNew, true);
        created = true;
      }
    }
    return cred.user;
  } catch (err) {
    throw authErrorToArabic(err);
  }
}

export async function logout(): Promise<void> {
  if (!isCloudConfigured) return;
  await signOut(cloud().auth);
}

export async function changePassword(code: string, oldPassword: string, newPassword: string): Promise<void> {
  const { auth } = cloud();
  const user = auth.currentUser;
  if (!user) throw new CloudError('auth', 'سجّل الدخول أولًا.');
  if (newPassword.length < MIN_PASSWORD_LENGTH)
    throw new CloudError('password', `الرقم السري ${MIN_PASSWORD_LENGTH} خانات على الأقل.`);
  try {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(codeToEmail(code), oldPassword));
    await updatePassword(user, newPassword);
  } catch (err) {
    throw authErrorToArabic(err);
  }
}

// ─────────────────────────────────────────────────────────────── profiles

export async function getProfile(uid: string): Promise<CloudProfile | null> {
  const snap = await getDoc(doc(cloud().db, 'profiles', uid));
  return snap.exists() ? (snap.data() as CloudProfile) : null;
}

export function watchProfile(uid: string, cb: (p: CloudProfile | null) => void): () => void {
  return onSnapshot(
    doc(cloud().db, 'profiles', uid),
    (snap) => cb(snap.exists() ? (snap.data() as CloudProfile) : null),
    () => cb(null)
  );
}

export async function updateMyProfile(
  uid: string,
  patch: Partial<Pick<CloudProfile, 'name' | 'nowStatus' | 'sahifaPrivacy' | 'giftPrivacy'>>
): Promise<void> {
  const { db } = cloud();
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.name !== undefined) clean.name = patch.name.trim().slice(0, 40);
  if (patch.nowStatus !== undefined) clean.nowStatus = patch.nowStatus.trim().slice(0, 120);
  if (patch.sahifaPrivacy) clean.sahifaPrivacy = patch.sahifaPrivacy;
  if (patch.giftPrivacy) clean.giftPrivacy = patch.giftPrivacy;
  await updateDoc(doc(db, 'profiles', uid), clean);
  if (patch.name !== undefined) {
    const prof = await getProfile(uid);
    if (prof?.code) await updateDoc(doc(db, 'codes', prof.code), { name: clean.name });
  }
}

export async function lookupCode(code: string): Promise<{ uid: string; name: string } | null> {
  const clean = normalizeCode(code);
  if (!isValidUserCode(clean)) return null;
  const snap = await getDoc(doc(cloud().db, 'codes', clean));
  return snap.exists() ? (snap.data() as { uid: string; name: string }) : null;
}

// ─────────────────────────────────────────────────────────────── own data (chunked)

const CHUNK_CHARS = 280_000; // ≤ ~850 KB per document even for multi-byte text

/** Saves a large JSON string under users/{uid}/blobs, split into chunks. */
export async function saveBlob(uid: string, name: string, json: string): Promise<void> {
  const { db } = cloud();
  const total = Math.max(1, Math.ceil(json.length / CHUNK_CHARS));
  const metaRef = doc(db, 'users', uid, 'blobs', `${name}_meta`);
  const prevMeta = await getDoc(metaRef);
  const prevTotal = prevMeta.exists() ? Number(prevMeta.data().total) || 0 : 0;

  // Write chunks in small batches to stay well under the request size limit.
  for (let i = 0; i < total; i += 4) {
    const batch = writeBatch(db);
    for (let j = i; j < Math.min(total, i + 4); j++) {
      batch.set(doc(db, 'users', uid, 'blobs', `${name}_c${j}`), {
        idx: j,
        data: json.slice(j * CHUNK_CHARS, (j + 1) * CHUNK_CHARS),
      });
    }
    await batch.commit();
  }
  const finish = writeBatch(db);
  finish.set(metaRef, { total, length: json.length, savedAt: Date.now() });
  for (let j = total; j < prevTotal; j++) {
    finish.delete(doc(db, 'users', uid, 'blobs', `${name}_c${j}`));
  }
  await finish.commit();
}

export async function loadBlob(uid: string, name: string): Promise<string | null> {
  const { db } = cloud();
  const meta = await getDoc(doc(db, 'users', uid, 'blobs', `${name}_meta`));
  if (!meta.exists()) return null;
  const total = Number(meta.data().total) || 0;
  const parts = await Promise.all(
    Array.from({ length: total }, (_, j) => getDoc(doc(db, 'users', uid, 'blobs', `${name}_c${j}`)))
  );
  if (parts.some((p) => !p.exists())) return null;
  return parts.map((p) => String(p.data()!.data || '')).join('');
}

// ─────────────────────────────────────────────────────────────── friends

export async function listFriends(uid: string): Promise<FriendRecord[]> {
  const snap = await getDocs(collection(cloud().db, 'users', uid, 'friends'));
  return snap.docs.map((d) => d.data() as FriendRecord).sort((a, b) => b.addedAt - a.addedAt);
}

export function watchFriends(uid: string, cb: (list: FriendRecord[]) => void): () => void {
  return onSnapshot(
    collection(cloud().db, 'users', uid, 'friends'),
    (snap) => cb(snap.docs.map((d) => d.data() as FriendRecord).sort((a, b) => b.addedAt - a.addedAt)),
    () => cb([])
  );
}

export async function addFriendByCode(me: CloudProfile, rawCode: string): Promise<FriendRecord> {
  const code = normalizeCode(rawCode);
  if (!isValidUserCode(code)) throw new CloudError('code', 'الكود يتكون من 7 أحرف وأرقام.');
  if (code === me.code) throw new CloudError('self', 'هذا كودك أنت 🙂');
  const found = await lookupCode(code);
  if (!found) throw new CloudError('not_found', 'لا يوجد حساب بهذا الكود.');
  const { db } = cloud();
  const rec: FriendRecord = { uid: found.uid, code, name: found.name, addedAt: Date.now() };
  await setDoc(doc(db, 'users', me.uid, 'friends', found.uid), rec);
  // Let them know (best effort).
  await sendInbox(found.uid, me, { type: 'friend_added' }).catch(() => undefined);
  return rec;
}

export async function removeFriend(myUid: string, friendUid: string): Promise<void> {
  await deleteDoc(doc(cloud().db, 'users', myUid, 'friends', friendUid));
}

// ─────────────────────────────────────────────────────────────── inbox (notifications)

async function sendInbox(
  toUid: string,
  me: CloudProfile,
  item: Partial<InboxItem> & { type: InboxType }
): Promise<void> {
  const { db } = cloud();
  const ref = doc(collection(db, 'users', toUid, 'inbox'));
  const payload: Record<string, unknown> = {
    type: item.type,
    fromUid: me.uid,
    fromCode: me.code,
    fromName: me.name,
    createdAt: Date.now(),
    read: false,
  };
  for (const key of ['imageDataUrl', 'note', 'planId', 'planName', 'postId', 'postTitle'] as const) {
    if (item[key] !== undefined) payload[key] = item[key];
  }
  await setDoc(ref, payload);
}

export function watchInbox(uid: string, cb: (items: InboxItem[]) => void): () => void {
  const q = query(collection(cloud().db, 'users', uid, 'inbox'), limit(200));
  return onSnapshot(
    q,
    (snap) =>
      cb(
        snap.docs
          .map((d) => ({ ...(d.data() as Omit<InboxItem, 'id'>), id: d.id }))
          .sort((a, b) => b.createdAt - a.createdAt)
      ),
    () => cb([])
  );
}

export async function markInboxRead(uid: string, ids: string[]): Promise<void> {
  if (!ids.length) return;
  const { db } = cloud();
  const batch = writeBatch(db);
  ids.forEach((id) => batch.update(doc(db, 'users', uid, 'inbox', id), { read: true }));
  await batch.commit();
}

export async function setGiftAccepted(uid: string, id: string, accepted: boolean): Promise<void> {
  await updateDoc(doc(cloud().db, 'users', uid, 'inbox', id), { accepted, read: true });
}

export async function deleteInboxItem(uid: string, id: string): Promise<void> {
  await deleteDoc(doc(cloud().db, 'users', uid, 'inbox', id));
}

export async function giftSticker(
  me: CloudProfile,
  toUid: string,
  imageDataUrl: string,
  note?: string
): Promise<void> {
  const compact = await compressImageDataUrl(imageDataUrl, 360, 0.82, 'image/webp');
  try {
    await sendInbox(toUid, me, {
      type: 'sticker_gift',
      imageDataUrl: compact,
      note: note?.trim().slice(0, 120) || undefined,
    });
  } catch (err) {
    throw authErrorToArabic(err);
  }
}

// ─────────────────────────────────────────────────────────────── plan permissions & following

export async function publishPlanPerms(
  uid: string,
  plans: Array<{ id: string; name: string; sharing: PlanSharing }>
): Promise<void> {
  const { db } = cloud();
  const existing = await getDocs(collection(db, 'users', uid, 'planPerms'));
  const keep = new Set(plans.map((p) => p.id));
  const batch = writeBatch(db);
  plans.forEach((p) =>
    batch.set(doc(db, 'users', uid, 'planPerms', p.id), { name: p.name, ...p.sharing, updatedAt: Date.now() })
  );
  existing.docs.forEach((d) => {
    if (!keep.has(d.id)) batch.delete(d.ref);
  });
  await batch.commit();
}

export async function followPlan(me: CloudProfile, ownerUid: string, planId: string, planName: string): Promise<void> {
  const { db } = cloud();
  try {
    await setDoc(doc(db, 'users', ownerUid, 'planFollowers', `${planId}__${me.uid}`), {
      planId,
      followerUid: me.uid,
      followerCode: me.code,
      followerName: me.name,
      createdAt: Date.now(),
    });
  } catch (err) {
    throw authErrorToArabic(err);
  }
  await sendInbox(ownerUid, me, { type: 'plan_follow', planId, planName }).catch(() => undefined);
}

export async function unfollowPlan(myUid: string, ownerUid: string, planId: string): Promise<void> {
  await deleteDoc(doc(cloud().db, 'users', ownerUid, 'planFollowers', `${planId}__${myUid}`));
}

export async function amIFollowing(myUid: string, ownerUid: string, planId: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(cloud().db, 'users', ownerUid, 'planFollowers', `${planId}__${myUid}`));
    return snap.exists();
  } catch {
    return false;
  }
}

async function notifyPlanFollowers(me: CloudProfile, planId: string, planName: string, postId: string, postTitle: string) {
  const { db } = cloud();
  const snap = await getDocs(query(collection(db, 'users', me.uid, 'planFollowers'), where('planId', '==', planId)));
  await Promise.all(
    snap.docs.map((d) =>
      sendInbox(String(d.data().followerUid), me, { type: 'plan_post', planId, planName, postId, postTitle }).catch(
        () => undefined
      )
    )
  );
}

// ─────────────────────────────────────────────────────────────── posts & halls

export async function publishPost(
  me: CloudProfile,
  post: Omit<SharedPost, 'id' | 'authorUid' | 'authorCode' | 'authorName' | 'createdAt'> & { id?: string }
): Promise<string> {
  const { db } = cloud();
  const ref = post.id ? doc(db, 'posts', post.id) : doc(collection(db, 'posts'));
  const isNew = !post.id;
  const image = post.imageDataUrl ? await compressImageDataUrl(post.imageDataUrl, 1080, 0.72) : undefined;
  const payload: Record<string, unknown> = {
    authorUid: me.uid,
    authorCode: me.code,
    authorName: me.name,
    title: post.title.slice(0, 160),
    text: post.text.slice(0, 4000),
    flags: post.flags.slice(0, 10),
    visibility: post.visibility,
    dateStr: post.dateStr,
    createdAt: Date.now(),
  };
  if (image) payload.imageDataUrl = image;
  if (post.planId) payload.planId = post.planId;
  if (post.planName) payload.planName = post.planName;
  try {
    await setDoc(ref, payload);
  } catch (err) {
    throw authErrorToArabic(err);
  }
  if (isNew && post.planId) {
    await notifyPlanFollowers(me, post.planId, post.planName || '', ref.id, post.title).catch(() => undefined);
  }
  return ref.id;
}

export async function deletePost(postId: string): Promise<void> {
  await deleteDoc(doc(cloud().db, 'posts', postId));
}

/** Public posts in a hall (flag), newest first. */
export async function listHallPosts(hallKey: string): Promise<SharedPost[]> {
  const q = query(
    collection(cloud().db, 'posts'),
    where('flags', 'array-contains', hallKey),
    where('visibility', '==', 'public'),
    limit(300)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ ...(d.data() as Omit<SharedPost, 'id'>), id: d.id }))
    .sort((a, b) => b.createdAt - a.createdAt);
}

/** Posts of one person that the viewer may see. */
export async function listPostsOf(ownerUid: string): Promise<SharedPost[]> {
  const { db } = cloud();
  // Friends-only posts are returned only when the rules say the viewer is a friend.
  const levels: Array<'public' | 'friends'> = ['public', 'friends'];
  const results = await Promise.all(
    levels.map((lv) =>
      getDocs(
        query(collection(db, 'posts'), where('authorUid', '==', ownerUid), where('visibility', '==', lv), limit(200))
      ).catch(() => null)
    )
  );
  return results
    .flatMap((snap) => (snap ? snap.docs.map((d) => ({ ...(d.data() as Omit<SharedPost, 'id'>), id: d.id })) : []))
    .sort((a, b) => b.createdAt - a.createdAt);
}

// ─────────────────────────────────────────────────────────────── flags (admin)

export async function listFlags(): Promise<FlagDef[]> {
  if (!isCloudConfigured) return DEFAULT_FLAGS;
  try {
    const snap = await getDocs(collection(cloud().db, 'flags'));
    if (snap.empty) return DEFAULT_FLAGS;
    return snap.docs
      .map((d) => ({ ...(d.data() as Omit<FlagDef, 'id'>), id: d.id }))
      .sort((a, b) => a.order - b.order);
  } catch {
    return DEFAULT_FLAGS;
  }
}

export async function saveFlag(flag: FlagDef): Promise<void> {
  const id = flag.id.trim().replace(/[^\p{L}\p{N}_-]/gu, '_').slice(0, 40);
  if (!id) throw new CloudError('flag', 'اكتب معرّفًا للعلم.');
  try {
    await setDoc(doc(cloud().db, 'flags', id), {
      label: flag.label.trim().slice(0, 40),
      kind: flag.kind,
      active: flag.active,
      order: flag.order,
    });
  } catch (err) {
    throw authErrorToArabic(err);
  }
}

export async function deleteFlag(id: string): Promise<void> {
  try {
    await deleteDoc(doc(cloud().db, 'flags', id));
  } catch (err) {
    throw authErrorToArabic(err);
  }
}

// ─────────────────────────────────────────────────────────────── sahifa views

export async function publishSahifaViews(
  me: CloudProfile,
  views: Partial<Record<'friends' | 'public', Omit<SahifaView, 'ownerUid' | 'ownerCode' | 'ownerName' | 'level' | 'updatedAt'> | null>>
): Promise<void> {
  const { db } = cloud();
  const batch = writeBatch(db);
  (['friends', 'public'] as const).forEach((level) => {
    const ref = doc(db, 'views', me.uid, 'levels', level);
    const v = views[level];
    if (v) {
      batch.set(ref, {
        ...v,
        ownerUid: me.uid,
        ownerCode: me.code,
        ownerName: me.name,
        level,
        updatedAt: Date.now(),
      });
    } else {
      batch.delete(ref);
    }
  });
  await batch.commit();
}

/** Loads the richest view of someone's sahifa that the viewer is allowed to read. */
export async function loadSahifaView(ownerUid: string): Promise<SahifaView | null> {
  const { db } = cloud();
  for (const level of ['friends', 'public'] as const) {
    try {
      const snap = await getDoc(doc(db, 'views', ownerUid, 'levels', level));
      if (snap.exists()) return snap.data() as SahifaView;
    } catch {
      // not allowed at this level → try the next one
    }
  }
  return null;
}

export async function isFriendOf(ownerUid: string, viewerUid: string): Promise<boolean> {
  // The viewer can't read the owner's friend list; a readable "friends" view means yes.
  try {
    const snap = await getDoc(doc(cloud().db, 'views', ownerUid, 'levels', 'friends'));
    return snap.exists() || ownerUid === viewerUid;
  } catch {
    return false;
  }
}

export async function getPlanPerms(
  ownerUid: string
): Promise<Array<{ id: string; name: string } & PlanSharing>> {
  try {
    const snap = await getDocs(collection(cloud().db, 'users', ownerUid, 'planPerms'));
    return snap.docs.map((d) => ({ ...(d.data() as { name: string } & PlanSharing), id: d.id }));
  } catch {
    return [];
  }
}

// ─────────────────────────────────────────────────────────────── images

/** Re-encodes an image data URL so it fits comfortably in a Firestore document. */
export async function compressImageDataUrl(
  dataUrl: string,
  maxDim = 1080,
  quality = 0.72,
  mime: 'image/jpeg' | 'image/webp' = 'image/jpeg'
): Promise<string> {
  if (!dataUrl.startsWith('data:image/') || typeof document === 'undefined') return dataUrl;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('image'));
      el.src = dataUrl;
    });
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return dataUrl;
    if (mime === 'image/jpeg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(img, 0, 0, w, h);
    const out = canvas.toDataURL(mime, quality);
    return out.length < dataUrl.length ? out : dataUrl;
  } catch {
    return dataUrl;
  }
}
