import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  Check,
  Copy,
  ImagePlus,
  Lock,
  QrCode,
  RefreshCw,
  Shield,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  AppState,
  FamilyMember,
  GoalVisibility,
  PrivacyLevel,
  ProfileSettings,
} from '../types';
import { RemoteFriendRecord } from '../firebase';
import { darkenHex } from '../utils/palette';
import {
  decodeFriendPayload,
  decodeQrFromImageFile,
  generateRandomUserCode,
  normalizeCode,
} from '../utils/userCodeAuth';
import { UserBarcodeCard } from './UserBarcodeCard';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  state: AppState;
  onUpdateState: (updater: (prev: AppState) => AppState) => void;
  remoteFriends: RemoteFriendRecord[];
}

const PRIVACY_OPTIONS: { id: PrivacyLevel; label: string }[] = [
  { id: 'only_me', label: 'أنا فقط' },
  { id: 'friends', label: 'الأصدقاء' },
  { id: 'public', label: 'عام' },
];

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  state,
  onUpdateState,
  remoteFriends,
}) => {
  const isDark = state.theme === 'dark';
  const dk = (hex: string) => darkenHex(hex, 0.72);

  const [activeSection, setActiveSection] = useState<'identity' | 'add_friend' | 'privacy'>('identity');

  const currentProfile: ProfileSettings = {
    raqimId: state.profileSettings?.raqimId || state.userCode || generateRandomUserCode(),
    plansPrivacy: state.profileSettings?.plansPrivacy || 'friends',
    stickersViewPrivacy: state.profileSettings?.stickersViewPrivacy || 'friends',
    stickersPlacePrivacy: state.profileSettings?.stickersPlacePrivacy || 'friends',
    nowStatus: state.profileSettings?.nowStatus || 'متواجد في رقيم',
    hasPassword: false,
  };

  const [displayNameInput, setDisplayNameInput] = useState<string>(state.userName || 'رقيم');
  const [raqimIdInput, setRaqimIdInput] = useState<string>(currentProfile.raqimId);
  const [nowStatusInput, setNowStatusInput] = useState<string>(currentProfile.nowStatus || '');
  const [copiedId, setCopiedId] = useState<boolean>(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Add Friend via QR (Copy/Paste, Image, Camera)
  const [friendMethod, setFriendMethod] = useState<'paste' | 'image' | 'camera'>('paste');
  const [friendCodeInput, setFriendCodeInput] = useState<string>('');
  const [friendNameInput, setFriendNameInput] = useState<string>('');
  const [friendStatus, setFriendStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [scanningFile, setScanningFile] = useState<boolean>(false);
  const qrFileRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setDisplayNameInput(state.userName || 'رقيم');
    setRaqimIdInput(state.profileSettings?.raqimId || state.userCode || generateRandomUserCode());
    setNowStatusInput(state.profileSettings?.nowStatus || 'متواجد في رقيم');
    setSaveMessage(null);
    setFriendStatus(null);
  }, [isOpen, state.userName, state.userCode, state.profileSettings]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (!isOpen || activeSection !== 'add_friend' || friendMethod !== 'camera') {
      stopCamera();
      return;
    }
    let cancelled = false;
    let timerId: number | undefined;

    const startCam = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setFriendStatus({ ok: false, msg: 'الكاميرا غير متوفرة على هذا الجهاز' });
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const scanCanvas = document.createElement('canvas');
        const loop = () => {
          if (cancelled) return;
          const v = videoRef.current;
          if (v && v.readyState === v.HAVE_ENOUGH_DATA && v.videoWidth > 0) {
            scanCanvas.width = v.videoWidth;
            scanCanvas.height = v.videoHeight;
            const ctx = scanCanvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(v, 0, 0, scanCanvas.width, scanCanvas.height);
              const imgData = ctx.getImageData(0, 0, scanCanvas.width, scanCanvas.height);
              const decoded = jsQR(imgData.data, scanCanvas.width, scanCanvas.height, {
                inversionAttempts: 'attemptBoth',
              });
              if (decoded?.data) {
                const parsed = decodeFriendPayload(decoded.data);
                if (parsed) {
                  setFriendCodeInput(parsed.code);
                  setFriendNameInput(parsed.name);
                  setFriendStatus({ ok: true, msg: `تمت قراءة باركود ${parsed.name}` });
                  stopCamera();
                  return;
                }
              }
            }
          }
          timerId = window.setTimeout(loop, 300);
        };
        timerId = window.setTimeout(loop, 350);
      } catch {
        if (!cancelled) {
          setFriendStatus({ ok: false, msg: 'تعذر فتح الكاميرا' });
        }
      }
    };

    void startCam();
    return () => {
      cancelled = true;
      if (timerId) window.clearTimeout(timerId);
      stopCamera();
    };
  }, [isOpen, activeSection, friendMethod]);

  if (!isOpen) return null;

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(raqimIdInput);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleRegenerateId = () => {
    const fresh = generateRandomUserCode();
    setRaqimIdInput(fresh);
  };

  const handleSaveIdentityAndPrivacy = async (
    overridePrivacy?: Partial<ProfileSettings>,
    overrideProjects?: AppState['projects']
  ) => {
    const cleanName = displayNameInput.trim().length >= 2 ? displayNameInput.trim() : 'رقيم';
    let cleanId = normalizeCode(raqimIdInput);
    if (!cleanId.startsWith('RAQIM')) {
      cleanId = `RAQIM${cleanId}`;
    }
    if (cleanId.length < 8) {
      cleanId = generateRandomUserCode();
    }
    setRaqimIdInput(cleanId);

    setIsSaving(true);
    setSaveMessage(null);
    try {
      const nextProfile: ProfileSettings = {
        ...currentProfile,
        ...overridePrivacy,
        raqimId: cleanId,
        nowStatus: nowStatusInput.trim().slice(0, 120) || 'متواجد في رقيم',
        hasPassword: false,
      };

      const nextProjects = overrideProjects || state.projects || [];

      onUpdateState((prev) => ({
        ...prev,
        userName: cleanName,
        userCode: cleanId,
        profileSettings: nextProfile,
        projects: nextProjects,
      }));

      setSaveMessage('تم حفظ البروفايل وإعدادات الخصوصية');
    } catch (err) {
      console.error(err);
      setSaveMessage('تعذر حفظ البيانات');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePrivacyToggle = (
    key: 'plansPrivacy' | 'stickersViewPrivacy' | 'stickersPlacePrivacy',
    val: PrivacyLevel
  ) => {
    void handleSaveIdentityAndPrivacy({ [key]: val });
  };

  const handleGoalVisibilityChange = (projectId: string, vis: GoalVisibility) => {
    const updatedProjects = (state.projects || []).map((p) =>
      p.id === projectId ? { ...p, visibility: vis } : p
    );
    void handleSaveIdentityAndPrivacy(undefined, updatedProjects);
  };

  const handleQrFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setScanningFile(true);
    setFriendStatus(null);
    try {
      const decoded = await decodeQrFromImageFile(file);
      if (!decoded) {
        setFriendStatus({ ok: false, msg: 'لم يُعثر على باركود واضح في الصورة' });
        return;
      }
      setFriendCodeInput(decoded.code);
      setFriendNameInput(decoded.name);
      setFriendStatus({ ok: true, msg: `تمت قراءة باركود ${decoded.name}` });
    } catch {
      setFriendStatus({ ok: false, msg: 'تعذر قراءة الصورة' });
    } finally {
      setScanningFile(false);
    }
  };

  const handlePasteDecode = (val: string) => {
    setFriendCodeInput(val);
    const decoded = decodeFriendPayload(val);
    if (decoded) {
      setFriendCodeInput(decoded.code);
      if (decoded.name && decoded.name !== decoded.code && !friendNameInput.trim()) {
        setFriendNameInput(decoded.name);
      }
    }
  };

  const handleAddFriendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFriendStatus(null);
    const parsed = decodeFriendPayload(friendCodeInput) || {
      code: normalizeCode(friendCodeInput),
      name: friendNameInput.trim(),
    };
    const cleanCode = normalizeCode(parsed.code);
    if (!cleanCode.startsWith('RAQIM') && !cleanCode.startsWith('QK-')) {
      setFriendStatus({ ok: false, msg: 'أدخل معرّف RAQIM صحيحاً أو امسح صورة QR' });
      return;
    }
    if (cleanCode === normalizeCode(raqimIdInput)) {
      setFriendStatus({ ok: false, msg: 'لا يمكنك إضافة معرّفك الشخصي كصديق' });
      return;
    }

    const resolvedName = friendNameInput.trim() || parsed.name || cleanCode;

    const existing = state.familyMembers || [];
    if (existing.some((m) => m.code && normalizeCode(m.code) === cleanCode)) {
      setFriendStatus({ ok: false, msg: 'هذا الصديق مضاف مسبقاً في قائمتك' });
      return;
    }

    const newFriend: FamilyMember = {
      id: `mem_${Date.now()}`,
      name: resolvedName,
      code: cleanCode,
      role: 'صديق',
      lastActive: 'الآن',
    };

    onUpdateState((prev) => ({
      ...prev,
      familyMembers: [...(prev.familyMembers || []), newFriend],
    }));

    setFriendCodeInput('');
    setFriendNameInput('');
    setFriendStatus({ ok: true, msg: `تمت إضافة ${resolvedName} إلى قائمة الأصدقاء` });
  };

  const handleRemoveFriend = async (m: FamilyMember) => {
    onUpdateState((prev) => ({
      ...prev,
      familyMembers: (prev.familyMembers || []).filter((item) => item.id !== m.id),
    }));
  };

  const friendsList = (state.familyMembers || []).filter(
    (m) => m.role !== 'صاحب الحساب' && m.name !== 'أنت'
  );
  const projects = state.projects || [];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1B22]/35 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        style={!isDark ? { color: dk('#FFFFFF') } : undefined}
        className="w-full max-w-xl bg-[#FFFFFF] dark:bg-[#1D1C24] rounded-2xl p-4 sm:p-5 shadow-2xl max-h-[90vh] overflow-y-auto space-y-3.5 dark:text-[#F4F4F6]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              style={{ backgroundColor: '#E6E2F0', color: dk('#E6E2F0') }}
              className="w-8 h-8 rounded-xl flex items-center justify-center font-alexandria font-bold text-xs"
            >
              {(displayNameInput || 'ر').charAt(0)}
            </span>
            <div>
              <h2 className="text-sm font-bold font-alexandria">البروفايل</h2>
              <p className="text-[11px] opacity-75">
                معرّف RAQIM · رمز QR · الأصدقاء · خصوصية الخطط والأهداف والستيكرات
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-[#EEEEF0] dark:bg-[#282631] flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 3 Profile Section Tabs */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#EEEEF0] dark:bg-[#282631]">
          {[
            { id: 'identity' as const, label: 'بياناتي و QR', icon: <QrCode className="w-3.5 h-3.5" /> },
            {
              id: 'add_friend' as const,
              label: `الأصدقاء (${Math.max(friendsList.length, remoteFriends.length)})`,
              icon: <UserPlus className="w-3.5 h-3.5" />,
            },
            { id: 'privacy' as const, label: 'الخصوصية والأهداف', icon: <Shield className="w-3.5 h-3.5" /> },
          ].map((tab) => {
            const active = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSection(tab.id)}
                style={active ? { backgroundColor: '#E6E2F0', color: dk('#E6E2F0') } : undefined}
                className={`py-1.5 px-2 rounded-lg text-xs font-alexandria flex items-center justify-center gap-1 cursor-pointer transition-all ${
                  active ? 'font-bold' : 'opacity-75 hover:opacity-100'
                }`}
              >
                {tab.icon}
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* SECTION A: Identity (ID = RAQIM..., Name, +Password, Your QR) */}
        {activeSection === 'identity' && (
          <div className="space-y-3">
            <div className="bg-[#F4F4F6] dark:bg-[#24232D] rounded-2xl p-3 space-y-2.5">
              {/* ID = RAQIM... */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-alexandria font-bold">
                    ID (يبدأ بـ RAQIM — أرقام وأحرف ورموز)
                  </label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleCopyId}
                      className="px-2 py-0.5 rounded-lg bg-[#FFFFFF] dark:bg-[#1D1C24] text-[10px] font-alexandria font-bold flex items-center gap-1 cursor-pointer"
                    >
                      {copiedId ? <Check className="w-2.5 h-2.5" /> : <Copy className="w-2.5 h-2.5" />}
                      <span>{copiedId ? 'نُسخ' : 'نسخ'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleRegenerateId}
                      className="px-2 py-0.5 rounded-lg bg-[#FFFFFF] dark:bg-[#1D1C24] text-[10px] font-alexandria font-bold flex items-center gap-1 cursor-pointer"
                      title="توليد ID جديد"
                    >
                      <RefreshCw className="w-2.5 h-2.5" />
                      <span>تجديد</span>
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  dir="ltr"
                  value={raqimIdInput}
                  onChange={(e) => setRaqimIdInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#1D1C24] font-mono text-xs font-bold tracking-wider focus:outline-none"
                />
              </div>

              {/* الاسم */}
              <div>
                <label className="text-xs font-alexandria font-bold block mb-1">الاسم</label>
                <input
                  type="text"
                  value={displayNameInput}
                  onChange={(e) => setDisplayNameInput(e.target.value)}
                  placeholder="اكتب اسمك"
                  className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#1D1C24] text-xs focus:outline-none"
                />
              </div>

              {/* ماذا أفعل الآن */}
              <div>
                <label className="text-xs font-alexandria font-bold block mb-1">
                  ماذا أفعل الآن (يظهر حسب خصوصية المخططات)
                </label>
                <input
                  type="text"
                  value={nowStatusInput}
                  onChange={(e) => setNowStatusInput(e.target.value)}
                  placeholder="مثال: أقرأ ورد سورة البقرة"
                  className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#1D1C24] text-xs focus:outline-none"
                />
              </div>

              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleSaveIdentityAndPrivacy()}
                style={{ backgroundColor: '#E4EFEA', color: dk('#E4EFEA') }}
                className="w-full py-2 rounded-xl text-xs font-alexandria font-bold cursor-pointer hover:opacity-90 disabled:opacity-60"
              >
                {isSaving ? 'جاري الحفظ...' : 'حفظ بيانات البروفايل'}
              </button>

              {saveMessage && (
                <div className="text-xs font-alexandria font-semibold text-center opacity-85">
                  {saveMessage}
                </div>
              )}
            </div>

            {/* Your QR Card (Copy + Save Image) */}
            <UserBarcodeCard code={raqimIdInput} name={displayNameInput || 'رقيم'} isDark={isDark} />
          </div>
        )}

        {/* SECTION B: Add Friend via QR (Copy/Paste or Image or Camera) */}
        {activeSection === 'add_friend' && (
          <div className="space-y-3">
            <div className="bg-[#F4F4F6] dark:bg-[#24232D] rounded-2xl p-3 space-y-2.5">
              <div className="text-xs font-alexandria font-bold">
                الإضافة عن طريق QR (نسخ أو صورة)
              </div>

              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#FFFFFF] dark:bg-[#1D1C24]">
                {[
                  { id: 'paste' as const, label: 'نسخ / لصق', icon: <Copy className="w-3 h-3" /> },
                  { id: 'image' as const, label: 'صورة QR', icon: <ImagePlus className="w-3 h-3" /> },
                  { id: 'camera' as const, label: 'كاميرا', icon: <Camera className="w-3 h-3" /> },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setFriendMethod(m.id);
                      setFriendStatus(null);
                    }}
                    style={
                      friendMethod === m.id
                        ? { backgroundColor: '#E3ECF7', color: dk('#E3ECF7') }
                        : undefined
                    }
                    className={`py-1.5 rounded-lg text-xs font-alexandria flex items-center justify-center gap-1 cursor-pointer ${
                      friendMethod === m.id ? 'font-bold' : 'opacity-75'
                    }`}
                  >
                    {m.icon}
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>

              {friendMethod === 'image' && (
                <div>
                  <input
                    ref={qrFileRef}
                    type="file"
                    accept="image/*"
                    onChange={handleQrFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => qrFileRef.current?.click()}
                    disabled={scanningFile}
                    style={{ backgroundColor: '#E6E2F0', color: dk('#E6E2F0') }}
                    className="w-full py-3 rounded-xl text-xs font-alexandria font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
                  >
                    <ImagePlus className="w-4 h-4" />
                    <span>{scanningFile ? 'جاري قراءة الصورة...' : 'اختيار صورة QR من الجهاز'}</span>
                  </button>
                </div>
              )}

              {friendMethod === 'camera' && (
                <div className="rounded-xl overflow-hidden bg-[#1D1C24]">
                  <video ref={videoRef} className="w-full h-44 object-cover" muted playsInline />
                </div>
              )}

              <form onSubmit={handleAddFriendSubmit} className="space-y-2">
                <input
                  type="text"
                  dir="ltr"
                  value={friendCodeInput}
                  onChange={(e) => handlePasteDecode(e.target.value)}
                  placeholder="RAQIM#7K4@M9!2 أو نص QR المنسوخ"
                  className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#1D1C24] font-mono text-xs focus:outline-none"
                />
                <input
                  type="text"
                  value={friendNameInput}
                  onChange={(e) => setFriendNameInput(e.target.value)}
                  placeholder="اسم الصديق (يُعبّأ تلقائياً من QR)"
                  className="w-full px-3 py-2 rounded-xl bg-[#FFFFFF] dark:bg-[#1D1C24] text-xs focus:outline-none"
                />
                <button
                  type="submit"
                  style={{ backgroundColor: '#E4EFEA', color: dk('#E4EFEA') }}
                  className="w-full py-2 rounded-xl text-xs font-alexandria font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>إضافة صديق</span>
                </button>
              </form>

              {friendStatus && (
                <div
                  style={{
                    backgroundColor: friendStatus.ok ? '#E4EFEA' : '#F6ECEE',
                    color: dk(friendStatus.ok ? '#E4EFEA' : '#F6ECEE'),
                  }}
                  className="p-2 rounded-xl text-xs font-alexandria font-semibold text-center"
                >
                  {friendStatus.msg}
                </div>
              )}
            </div>

            {/* Added Friends List */}
            <div className="bg-[#F4F4F6] dark:bg-[#24232D] rounded-2xl p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-alexandria font-bold flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" />
                  <span>قائمة الأصدقاء</span>
                </span>
                <span className="text-[11px] font-mono opacity-75">{friendsList.length}</span>
              </div>

              {friendsList.length === 0 ? (
                <div className="text-xs opacity-70 text-center py-3">
                  لم تُضف أصدقاء بعد — استخدم نسخ ID أو صورة QR بالأعلى
                </div>
              ) : (
                <div className="space-y-1.5">
                  {friendsList.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 bg-[#FFFFFF] dark:bg-[#1D1C24] rounded-xl px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-alexandria font-bold truncate">{m.name}</div>
                        {m.code && (
                          <div dir="ltr" className="text-[10px] font-mono opacity-75 truncate">
                            {m.code}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRemoveFriend(m)}
                        className="p-1.5 rounded-lg hover:bg-[#F6ECEE] text-[#8E4C57] cursor-pointer"
                        title="حذف"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* SECTION C: 3 Privacy Controls + Goal Visibility Checkboxes */}
        {activeSection === 'privacy' && (
          <div className="space-y-3">
            {/* 3 Privacy Selectors */}
            <div className="bg-[#F4F4F6] dark:bg-[#24232D] rounded-2xl p-3 space-y-3">
              {[
                {
                  key: 'plansPrivacy' as const,
                  title: 'من يرى مخططاتي وماذا أفعل الآن',
                  value: currentProfile.plansPrivacy,
                },
                {
                  key: 'stickersViewPrivacy' as const,
                  title: 'الاطلاع على ستيكراتي',
                  value: currentProfile.stickersViewPrivacy,
                },
                {
                  key: 'stickersPlacePrivacy' as const,
                  title: 'من يضع ستيكر على صحيفتي',
                  value: currentProfile.stickersPlacePrivacy,
                },
              ].map((row) => (
                <div key={row.key} className="space-y-1.5">
                  <div className="text-xs font-alexandria font-bold">{row.title}</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {PRIVACY_OPTIONS.map((opt) => {
                      const active = row.value === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handlePrivacyToggle(row.key, opt.id)}
                          style={
                            active
                              ? { backgroundColor: '#E6E2F0', color: dk('#E6E2F0') }
                              : undefined
                          }
                          className={`py-1.5 rounded-xl text-xs font-alexandria cursor-pointer transition-all ${
                            active
                              ? 'font-bold'
                              : 'bg-[#FFFFFF] dark:bg-[#1D1C24] opacity-80 hover:opacity-100'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Goals Visibility Checkboxes */}
            <div className="bg-[#F4F4F6] dark:bg-[#24232D] rounded-2xl p-3 space-y-2.5">
              <div>
                <div className="text-xs font-alexandria font-bold">
                  تحديد خصوصية الأهداف (ضع علامة تشيك)
                </div>
                <div className="text-[11px] opacity-75">
                  اختر لكل هدف: لا يطلع عليها سواي، أم يطلع عليها الأصدقاء، أم يطلع عليها العامة
                </div>
              </div>

              {projects.length === 0 ? (
                <div className="text-xs opacity-70 text-center py-3">لا توجد أهداف مضافة حالياً</div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {projects.map((goal) => {
                    const vis: GoalVisibility = goal.visibility || 'friends';
                    return (
                      <div
                        key={goal.id}
                        className="bg-[#FFFFFF] dark:bg-[#1D1C24] rounded-xl p-2.5 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-alexandria font-bold truncate">
                            {goal.name}
                          </span>
                          <span className="text-[10px] font-mono opacity-75 shrink-0">
                            {goal.durationDays} ي
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5">
                          {(
                            [
                              {
                                id: 'only_me' as const,
                                label: 'لا يطلع عليها سواي',
                                icon: <Lock className="w-3 h-3" />,
                                bg: '#EFE7D8',
                              },
                              {
                                id: 'friends' as const,
                                label: 'يطلع عليها الأصدقاء',
                                icon: <UserCheck className="w-3 h-3" />,
                                bg: '#E4EFEA',
                              },
                              {
                                id: 'public' as const,
                                label: 'يطلع عليها العامة',
                                icon: <Users className="w-3 h-3" />,
                                bg: '#E3ECF7',
                              },
                            ] as const
                          ).map((choice) => {
                            const checked = vis === choice.id;
                            return (
                              <button
                                key={choice.id}
                                type="button"
                                onClick={() => handleGoalVisibilityChange(goal.id, choice.id)}
                                style={
                                  checked
                                    ? { backgroundColor: choice.bg, color: dk(choice.bg) }
                                    : undefined
                                }
                                className={`px-2 py-1.5 rounded-lg text-[10px] font-alexandria flex items-center justify-center gap-1 cursor-pointer transition-all ${
                                  checked
                                    ? 'font-bold'
                                    : 'bg-[#F4F4F6] dark:bg-[#282631] opacity-75 hover:opacity-100'
                                }`}
                              >
                                <span
                                  className={`w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 ${
                                    checked
                                      ? 'bg-[#FFFFFF]/80'
                                      : 'bg-[#FFFFFF]/50 dark:bg-[#1D1C24]'
                                  }`}
                                >
                                  {checked && <Check className="w-2.5 h-2.5" />}
                                </span>
                                <span className="truncate">{choice.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {saveMessage && (
                <div className="text-xs font-alexandria font-semibold text-center opacity-85">
                  {saveMessage}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
