import React, { useEffect, useRef, useState } from 'react';
import HanziWriter from 'hanzi-writer';
import { speakChinese } from '../lib/audioEngine';
import { getCharBreakdownInfo } from '../lib/dataLoader';
import { getAutoPinyin, hanOnly, Sound } from '../lib/pinyinUtils';
import { HSK_LEVEL_META } from '../lib/storageAndSync';

export const cx = (...classes) => classes.filter(Boolean).join(' ');

export const CARD =
  'rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm';

export const ADMIN_DEFAULT_PW = '0901379822';

export function Btn({
  children,
  variant = 'primary',
  icon,
  className = '',
  disabled = false,
  onClick,
  type = 'button',
  title,
}) {
  const styles = {
    primary:
      'bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-600/20 disabled:opacity-50',
    soft: 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:hover:bg-indigo-500/25 dark:text-indigo-300',
    success:
      'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20 disabled:opacity-50',
    amber:
      'bg-amber-500 hover:bg-amber-600 text-white shadow-md shadow-amber-500/20 disabled:opacity-50',
    rose: 'bg-rose-600 hover:bg-rose-700 text-white shadow-md shadow-rose-600/20 disabled:opacity-50',
    outline:
      'border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200',
    ghost:
      'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300',
  };
  return (
    <button
      type={type}
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={cx(
        'inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold transition active:scale-[0.98] disabled:pointer-events-none',
        styles[variant] || styles.primary,
        className
      )}
    >
      {icon && <i className={cx('fa-solid', icon)} />}
      {children}
    </button>
  );
}

/**
 * Mobile-compact 1-row horizontal scrollable Segmented bar
 */
export function Segmented({ value, onChange, options, className = '' }) {
  return (
    <div
      className={cx(
        'inline-flex max-w-full overflow-x-auto no-scrollbar gap-0.5 rounded-xl bg-slate-200/70 dark:bg-slate-800/90 p-1',
        className
      )}
    >
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cx(
              'shrink-0 whitespace-nowrap inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition',
              active
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            )}
          >
            {opt.icon && <i className={cx('fa-solid text-[11px]', opt.icon)} />}
            <span>{opt.label}</span>
            {opt.badge !== undefined && opt.badge !== null && opt.badge > 0 && (
              <span
                className={cx(
                  'ml-0.5 rounded-full px-1.5 py-0.2 text-[10px] font-extrabold leading-tight',
                  active ? 'bg-white text-indigo-700' : 'bg-amber-500 text-white'
                )}
              >
                {opt.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Ultra-Compact HSK Picker: Narrow font, tight footprint, zero redundant outside label!
 */
export function HskStepperPicker({ value = 1, onChange, variant = 'light' }) {
  const lvl = Math.max(1, Math.min(9, Number(value) || 1));
  const isHero = variant === 'hero';
  const shortTier = (n) => (n <= 3 ? 'Sơ cấp' : n <= 6 ? 'Trung cấp' : 'Cao cấp');

  return (
    <div className="inline-flex items-center gap-1.5 shrink-0">
      <span
        className={cx(
          'text-[11px] font-bold tracking-tight uppercase',
          isHero ? 'text-indigo-200' : 'text-slate-400 dark:text-slate-500'
        )}
      >
        HSK
      </span>

      <div
        className={cx(
          'inline-flex items-center rounded-lg p-0.5 border',
          isHero
            ? 'bg-white/15 border-white/25 text-white'
            : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
        )}
      >
        <button
          type="button"
          title="Giảm 1 cấp"
          disabled={lvl <= 1}
          onClick={() => onChange?.(Math.max(1, lvl - 1))}
          className={cx(
            'w-5 h-6 rounded flex items-center justify-center text-[10px] font-bold transition disabled:opacity-35',
            isHero ? 'hover:bg-white/20' : 'hover:bg-white dark:hover:bg-slate-700'
          )}
        >
          <i className="fa-solid fa-minus" />
        </button>

        <div className="relative flex items-center">
          <select
            aria-label="Chọn cấp HSK"
            value={lvl}
            onChange={(e) => onChange?.(Number(e.target.value))}
            className={cx(
              'appearance-none bg-transparent font-bold tracking-tight pl-1.5 pr-4 py-0 cursor-pointer focus:outline-none leading-tight',
              isHero ? 'text-white text-xs' : 'text-indigo-600 dark:text-indigo-300 text-xs'
            )}
          >
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
              <option key={n} value={n} className="text-slate-900 bg-white">
                {n} · {shortTier(n)} ({HSK_LEVEL_META[n].sub})
              </option>
            ))}
          </select>
          <i
            className={cx(
              'fa-solid fa-caret-down text-[9px] pointer-events-none absolute right-1',
              isHero ? 'text-indigo-200' : 'text-slate-400'
            )}
          />
        </div>

        <button
          type="button"
          title="Tăng 1 cấp"
          disabled={lvl >= 9}
          onClick={() => onChange?.(Math.min(9, lvl + 1))}
          className={cx(
            'w-5 h-6 rounded flex items-center justify-center text-[10px] font-bold transition disabled:opacity-35',
            isHero ? 'hover:bg-white/20' : 'hover:bg-white dark:hover:bg-slate-700'
          )}
        >
          <i className="fa-solid fa-plus" />
        </button>
      </div>
    </div>
  );
}

export function LevelChangeConfirmBanner({
  currentHsk,
  suggestedHsk,
  reason = '',
  onAccept,
  onDecline,
}) {
  if (!suggestedHsk || suggestedHsk === currentHsk) return null;
  const meta = HSK_LEVEL_META[suggestedHsk] || HSK_LEVEL_META[1];
  return (
    <div className="rounded-2xl border border-amber-300 dark:border-amber-500/40 bg-amber-50/95 dark:bg-amber-500/10 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 anim-pop">
      <div className="flex items-start gap-2.5">
        <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 text-xs">
          <i className="fa-solid fa-trophy" />
        </div>
        <div className="text-xs">
          <div className="font-extrabold text-slate-900 dark:text-white">
            Đề xuất lên HSK {suggestedHsk} ({meta.tier})
          </div>
          <div className="text-slate-600 dark:text-slate-300">{reason}</div>
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
        <Btn variant="ghost" className="text-xs py-1 px-2" onClick={onDecline}>
          Giữ HSK {currentHsk}
        </Btn>
        <Btn variant="amber" icon="fa-check" className="text-xs py-1 px-2.5" onClick={onAccept}>
          Đồng ý
        </Btn>
      </div>
    </div>
  );
}

export function ScoreRing({ score = 0, size = 86 }) {
  const stroke = 8;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.max(0, Math.min(100, score)) / 100) * c;
  const color =
    score >= 85 ? 'stroke-emerald-500' : score >= 60 ? 'stroke-amber-500' : 'stroke-rose-500';
  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className="stroke-slate-200 dark:stroke-slate-800"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className={cx('transition-all duration-500', color)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-extrabold tabular-nums">{score}</span>
        <span className="text-[10px] uppercase tracking-wider text-slate-400">điểm</span>
      </div>
    </div>
  );
}

export function SpeakButton({ text, rate = 1.0, voice, label, size = 'md' }) {
  const [busy, setBusy] = useState(false);
  const run = async (e) => {
    e?.stopPropagation?.();
    if (!text) return;
    setBusy(true);
    try {
      await speakChinese(text, { rate, voice });
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      onClick={run}
      title={`Nghe phát âm: ${text}`}
      className={cx(
        'inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:hover:bg-indigo-500/25 dark:text-indigo-300 font-semibold transition active:scale-95',
        size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-2 text-sm'
      )}
    >
      <i className={cx('fa-solid', busy ? 'fa-volume-high animate-pulse' : 'fa-volume-low')} />
      {label && <span>{label}</span>}
    </button>
  );
}

export function InteractiveHanziSentence({
  hanzi = '',
  showAllPinyin = false,
  onInspectChar,
  sizeClass = 'text-2xl',
}) {
  const [peekIdx, setPeekIdx] = useState(null);
  const timerRef = useRef(null);

  const handleTap = (ch, idx) => {
    if (!/[\u4e00-\u9fff]/.test(ch)) return;
    setPeekIdx(idx);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setPeekIdx(null), 2200);
  };

  const chars = Array.from(hanzi);
  return (
    <div className="inline-flex flex-wrap items-end gap-x-0.5 gap-y-2 leading-snug">
      {chars.map((ch, idx) => {
        const isHan = /[\u4e00-\u9fff]/.test(ch);
        if (!isHan) {
          return (
            <span key={idx} className={cx('font-han pb-0.5 text-slate-500', sizeClass)}>
              {ch}
            </span>
          );
        }
        const showPy = showAllPinyin || peekIdx === idx;
        return (
          <span
            key={idx}
            onClick={() => handleTap(ch, idx)}
            onDoubleClick={() => onInspectChar && onInspectChar(ch)}
            title="Chạm 1 lần hiện Pinyin 2 giây · Nhấp đúp mở Chiết tự & Viết nét"
            className="group inline-flex flex-col items-center cursor-pointer select-none rounded-lg px-0.5 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 transition"
          >
            <span
              className={cx(
                'text-[11px] font-medium text-indigo-600 dark:text-indigo-300 h-4 leading-4 transition-opacity',
                showPy ? 'opacity-100' : 'opacity-0'
              )}
            >
              {showPy ? getAutoPinyin(ch) : '·'}
            </span>
            <span className={cx('font-han font-medium text-slate-900 dark:text-slate-100', sizeClass)}>
              {ch}
            </span>
          </span>
        );
      })}
    </div>
  );
}

export function CharInspectorModal({ charOrWord, decomp, dark, onClose, onAddWeakWord }) {
  const chars = Array.from(new Set(Array.from(hanOnly(charOrWord || ''))));
  const [activeChar, setActiveChar] = useState(chars[0] || '');
  const boxRef = useRef(null);

  useEffect(() => {
    setActiveChar(chars[0] || '');
  }, [charOrWord]);

  useEffect(() => {
    if (!activeChar || !boxRef.current) return;
    boxRef.current.innerHTML = '';
    try {
      const writer = HanziWriter.create(boxRef.current, activeChar, {
        width: 152,
        height: 152,
        padding: 10,
        showOutline: true,
        strokeAnimationSpeed: 1.15,
        delayBetweenStrokes: 220,
        strokeColor: dark ? '#e2e8f0' : '#1e293b',
        radicalColor: '#4f46e5',
        outlineColor: dark ? '#334155' : '#cbd5e1',
      });
      writer.loopCharacterAnimation();
    } catch {}
  }, [activeChar, dark]);

  if (!charOrWord || !chars.length) return null;
  const info = getCharBreakdownInfo(activeChar, decomp);
  const py = getAutoPinyin(activeChar);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={cx(CARD, 'w-full max-w-lg p-5 space-y-4 anim-pop max-h-[90vh] overflow-y-auto')}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
              <i className="fa-solid fa-magnifying-glass" />
            </span>
            <div>
              <h3 className="font-bold text-base">Giải phẫu Mặt chữ & Nét viết</h3>
              <p className="text-xs text-slate-500">Màu tím Indigo là bộ thủ gốc của chữ</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        {chars.length > 1 && (
          <div className="flex gap-1.5 flex-wrap">
            {chars.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setActiveChar(c)}
                className={cx(
                  'font-han w-10 h-10 rounded-xl text-xl font-bold transition',
                  c === activeChar
                    ? 'bg-indigo-600 text-white shadow'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                )}
              >
                {c}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="relative rounded-2xl bg-slate-50 dark:bg-slate-950 border border-rose-200 dark:border-rose-500/30 p-1 shrink-0">
            <div ref={boxRef} className="writer-target" />
          </div>

          <div className="flex-1 space-y-2 text-sm w-full">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-han text-3xl font-bold mr-2">{activeChar}</span>
                <span className="text-indigo-600 dark:text-indigo-300 font-bold text-lg">{py}</span>
              </div>
              <SpeakButton text={activeChar} size="sm" label="Đọc" />
            </div>

            {info?.radical && (
              <div className="rounded-xl bg-indigo-50 dark:bg-indigo-500/10 px-3 py-2 text-xs">
                <span className="font-semibold text-indigo-700 dark:text-indigo-300">Bộ thủ gốc: </span>
                <span className="font-han text-base font-bold mx-1">{info.radical.ch}</span>
                {info.radical.hv && <b className="uppercase">{info.radical.hv}</b>}
                {info.radical.vi && <span> · {info.radical.vi}</span>}
              </div>
            )}

            {info?.layoutLabel && (
              <div className="text-xs text-slate-500">
                <b>Bố cục:</b> {info.layoutLabel}
              </div>
            )}

            {info?.parts?.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-slate-400 mb-1">Các mảnh ghép cấu thành:</div>
                <div className="flex flex-wrap gap-1.5">
                  {info.parts.map((pt, i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-2.5 py-1.5 text-xs flex items-center gap-1.5"
                    >
                      <span className="font-han text-lg font-bold">{pt.ch}</span>
                      <div>
                        <div className="font-semibold text-indigo-600 dark:text-indigo-300 leading-none">
                          {pt.hv || pt.py || 'bộ phận'}
                        </div>
                        {pt.vi && <div className="text-[11px] text-slate-500">{pt.vi}</div>}
                      </div>
                      {pt.role && (
                        <span
                          className={cx(
                            'text-[10px] font-bold px-1.5 py-0.5 rounded',
                            pt.role === 'nghĩa'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                              : 'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300'
                          )}
                        >
                          {pt.role === 'nghĩa' ? 'Nghĩa' : 'Âm'}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          {onAddWeakWord && (
            <Btn
              variant="amber"
              icon="fa-bookmark"
              onClick={() => {
                Sound.play('correct');
                onAddWeakWord(charOrWord);
                onClose();
              }}
            >
              Lưu vào Sổ tay từ hay nhầm
            </Btn>
          )}
          <Btn variant="outline" onClick={onClose}>
            Đóng
          </Btn>
        </div>
      </div>
    </div>
  );
}

/**
 * Profile Selector Modal ("Chọn người học") — Matches exact Page 1 wireframe from User PDF!
 * Layout from top to bottom:
 *   1. User 1 / User 2 / User 3 cards (with 🔑 password setup)
 *   2. Guest Mode row ("Chế độ Guest · Học thử không lưu dữ liệu")
 *   3. Side-by-side Data Management table right below Guest:
 *        [ Xóa dữ liệu người dùng ] | [ Khôi phục dữ liệu người dùng ]
 *        [                Lựa chọn User (Dropdown)                   ]
 *      - Clicking Delete/Restore when no User is selected shows notice: "Lựa chọn User để sử dụng tính năng."
 *      - Once a User is selected, prompts for Admin password (`0901379822`), showing author phone number hint after 3 wrong attempts!
 */
export function ProfilePickerModal({
  profiles,
  activeId,
  isGuest = false,
  backupMap = {}, // { 1: snapOrNull, 2: snapOrNull, 3: snapOrNull }
  onSelect,
  onSelectGuest,
  onUpdateProfileMeta,
  onAdminResetUser,
  onAdminRestoreUser,
  allowClose,
  onClose,
}) {
  const [pwTarget, setPwTarget] = useState(null);
  const [pwInput, setPwInput] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', avatar: '🔥', pin: '', oldPw: '' });
  const [editErr, setEditErr] = useState('');

  // Admin Delete / Restore section right below Guest!
  const [adminTargetId, setAdminTargetId] = useState(0); // 0 = chưa chọn -> nhắc "Lựa chọn User"
  const [adminAction, setAdminAction] = useState(''); // '' | 'reset' | 'restore'
  const [adminNotice, setAdminNotice] = useState('');
  const [adminPw, setAdminPw] = useState('');
  const [wrongCount, setWrongCount] = useState(0);
  const [adminErr, setAdminErr] = useState('');
  const [adminSuccess, setAdminSuccess] = useState('');

  const AVATARS = ['🔥', '🌸', '⚡', '🐉', '🐼', '🎯', '🚀', '📚'];

  const chooseProfile = (p) => {
    if (p.pin && (p.id !== activeId || isGuest)) {
      setPwTarget(p);
      setPwInput('');
      setPwErr('');
      return;
    }
    onSelect(p.id);
  };

  const confirmPassword = (e) => {
    e.preventDefault();
    if (!pwTarget) return;
    if (pwInput.trim() === pwTarget.pin || pwInput.trim() === ADMIN_DEFAULT_PW) {
      onSelect(pwTarget.id);
      setPwTarget(null);
    } else {
      Sound.play('wrong');
      setPwErr('Mật khẩu chưa đúng!');
    }
  };

  const startEdit = (e, p) => {
    e.stopPropagation();
    setEditingId(p.id);
    setEditErr('');
    setEditForm({ name: p.name, avatar: p.avatar, pin: p.pin || '', oldPw: '' });
  };

  const saveEdit = (e) => {
    e.preventDefault();
    const existing = profiles.find((x) => x.id === editingId);
    if (existing?.pin && editForm.oldPw.trim() !== existing.pin && editForm.oldPw.trim() !== ADMIN_DEFAULT_PW) {
      Sound.play('wrong');
      setEditErr('Vui lòng nhập đúng mật khẩu hiện tại (hoặc mật khẩu Admin)!');
      return;
    }
    onUpdateProfileMeta(editingId, {
      name: editForm.name.trim() || `User ${editingId}`,
      avatar: editForm.avatar,
      pin: editForm.pin.trim(),
    });
    setEditingId(null);
  };

  const triggerAdminMode = (mode) => {
    setAdminSuccess('');
    setAdminErr('');
    if (!adminTargetId) {
      Sound.play('wrong');
      setAdminAction('');
      setAdminNotice('Vui lòng “Lựa chọn User” ở ô bên dưới trước để sử dụng tính năng này!');
      return;
    }
    if (mode === 'restore' && !backupMap[adminTargetId]) {
      Sound.play('wrong');
      setAdminAction('');
      const uName = profiles.find((p) => p.id === adminTargetId)?.name || `User ${adminTargetId}`;
      setAdminNotice(`${uName} hiện chưa có bản sao lưu trước khi xóa nào để khôi phục.`);
      return;
    }
    setAdminNotice('');
    setAdminAction(mode);
    setAdminPw('');
  };

  const submitAdminAction = async (e) => {
    e.preventDefault();
    if (adminPw.trim() !== ADMIN_DEFAULT_PW) {
      const nextWrong = wrongCount + 1;
      setWrongCount(nextWrong);
      Sound.play('wrong');
      setAdminErr(`Mật khẩu Admin chưa đúng (sai ${nextWrong} lần).`);
      return;
    }
    const targetUser = profiles.find((p) => p.id === adminTargetId)?.name || `User ${adminTargetId}`;
    if (adminAction === 'reset') {
      await onAdminResetUser?.(adminTargetId);
      Sound.play('perfect');
      setAdminSuccess(`✅ Đã xóa toàn bộ dữ liệu học của ${targetUser} (đã giữ 1 bản sao dự phòng).`);
    } else if (adminAction === 'restore') {
      await onAdminRestoreUser?.(adminTargetId);
      Sound.play('perfect');
      setAdminSuccess(`✅ Đã khôi phục dữ liệu gần nhất của ${targetUser} thành công!`);
    }
    setAdminAction('');
    setAdminPw('');
    setWrongCount(0);
    setAdminErr('');
  };

  const selectedAdminUser = profiles.find((p) => p.id === adminTargetId);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4">
      <div className={cx(CARD, 'w-full max-w-xl p-4 sm:p-6 text-center space-y-4 anim-pop max-h-[94vh] overflow-y-auto')}>
        <div className="flex items-center justify-between">
          <div className="text-left">
            <div className="text-[11px] font-bold uppercase tracking-widest text-indigo-500">Chinese by Phoenix</div>
            <h2 className="text-lg sm:text-2xl font-extrabold mt-0.5">Chọn người học</h2>
          </div>
          {allowClose && (
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
            >
              <i className="fa-solid fa-xmark" />
            </button>
          )}
        </div>

        {pwTarget ? (
          <form onSubmit={confirmPassword} className="max-w-xs mx-auto space-y-4 py-3">
            <div className="text-4xl">{pwTarget.avatar}</div>
            <div className="font-bold text-base sm:text-lg">Nhập mật khẩu của {pwTarget.name}</div>
            <input
              type="password"
              autoFocus
              value={pwInput}
              onChange={(e) => {
                setPwInput(e.target.value);
                setPwErr('');
              }}
              placeholder="Nhập mật khẩu..."
              className="w-full text-center text-lg font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {pwErr && <div className="text-xs font-semibold text-rose-500 anim-shake">{pwErr}</div>}
            <div className="flex justify-center gap-2">
              <Btn variant="ghost" onClick={() => setPwTarget(null)}>
                Quay lại
              </Btn>
              <Btn type="submit" icon="fa-unlock">
                Vào học
              </Btn>
            </div>
          </form>
        ) : editingId ? (
          <form onSubmit={saveEdit} className="max-w-sm mx-auto space-y-3 text-left">
            <h3 className="font-bold text-center text-base">Cài đặt tên & mật khẩu Hồ sơ #{editingId}</h3>

            {profiles.find((x) => x.id === editingId)?.pin && (
              <div>
                <label className="text-xs font-semibold text-rose-500">Mật khẩu hiện tại *</label>
                <input
                  type="password"
                  value={editForm.oldPw}
                  onChange={(e) => setEditForm({ ...editForm, oldPw: e.target.value })}
                  placeholder="Nhập mật khẩu cũ..."
                  className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-slate-500">Tên hiển thị</label>
              <input
                type="text"
                maxLength={20}
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm font-semibold"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-500">Biểu tượng</label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {AVATARS.map((av) => (
                  <button
                    key={av}
                    type="button"
                    onClick={() => setEditForm({ ...editForm, avatar: av })}
                    className={cx(
                      'w-9 h-9 rounded-xl text-lg flex items-center justify-center border transition',
                      editForm.avatar === av
                        ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-500/20 scale-105'
                        : 'border-slate-200 dark:border-slate-700'
                    )}
                  >
                    {av}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-500">
                Mật khẩu riêng (để trống nếu không khóa)
              </label>
              <input
                type="password"
                maxLength={24}
                placeholder="Nhập mật khẩu mới..."
                value={editForm.pin}
                onChange={(e) => setEditForm({ ...editForm, pin: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>

            {editErr && <div className="text-xs font-semibold text-rose-500">{editErr}</div>}

            <div className="flex justify-end gap-2 pt-1">
              <Btn variant="ghost" onClick={() => setEditingId(null)}>
                Hủy
              </Btn>
              <Btn type="submit" icon="fa-check">
                Lưu hồ sơ
              </Btn>
            </div>
          </form>
        ) : (
          <div className="space-y-3">
            {/* 1. User 1, User 2, User 3 Cards */}
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
              {profiles.map((p) => {
                const isCurrent = !isGuest && p.id === activeId;
                return (
                  <div
                    key={p.id}
                    onClick={() => chooseProfile(p)}
                    className={cx(
                      'group relative cursor-pointer rounded-2xl border p-3 sm:p-4 transition hover:-translate-y-0.5 hover:shadow-md',
                      isCurrent
                        ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-500/10 ring-2 ring-indigo-500/30'
                        : 'border-slate-200 dark:border-slate-800 hover:border-indigo-400'
                    )}
                  >
                    <button
                      type="button"
                      title="Đặt mật khẩu / Đổi tên"
                      onClick={(e) => startEdit(e, p)}
                      className="absolute top-2 right-2 w-6 h-6 rounded-lg bg-white/90 dark:bg-slate-800 text-slate-400 hover:text-indigo-600 text-xs shadow-sm"
                    >
                      <i className="fa-solid fa-key" />
                    </button>
                    <div
                      className={cx(
                        'w-11 h-11 sm:w-14 sm:h-14 mx-auto rounded-2xl bg-gradient-to-br flex items-center justify-center text-2xl sm:text-3xl shadow-sm',
                        p.color
                      )}
                    >
                      {p.avatar}
                    </div>
                    <div className="mt-2 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1 truncate">
                      <span className="truncate">{p.name}</span>
                      {p.pin && <i className="fa-solid fa-lock text-[10px] text-amber-500" title="Đã đặt mật khẩu" />}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {p.pin ? 'Có mật khẩu' : 'Chạm 🔑 đặt MK'}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 2. Guest Mode Row */}
            <button
              type="button"
              onClick={onSelectGuest}
              className={cx(
                'w-full rounded-2xl border p-3 flex items-center justify-between gap-3 transition text-left',
                isGuest
                  ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-500/10'
                  : 'border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
              )}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center text-base shrink-0">
                  👤
                </span>
                <div className="min-w-0">
                  <div className="font-extrabold text-xs sm:text-sm truncate">
                    Chế độ Guest (Khách học thử — Không lưu dữ liệu)
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    Dùng thử đầy đủ 100% tính năng mà không ghi vào lịch sử của User 1, 2, 3.
                  </div>
                </div>
              </div>
              <i className="fa-solid fa-arrow-right text-slate-400 shrink-0 text-xs" />
            </button>

            {/* 3. Side-by-Side Delete & Restore Box + User Selector right below Guest! */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50/60 dark:bg-slate-900/60 text-xs">
              <div className="grid grid-cols-2 divide-x divide-slate-200 dark:divide-slate-800 border-b border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => triggerAdminMode('reset')}
                  className={cx(
                    'py-2.5 px-2 font-bold transition flex items-center justify-center gap-1.5',
                    adminAction === 'reset'
                      ? 'bg-rose-600 text-white'
                      : 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10'
                  )}
                >
                  <i className="fa-solid fa-trash-can text-[11px]" />
                  <span>Xóa dữ liệu người dùng</span>
                </button>

                <button
                  type="button"
                  onClick={() => triggerAdminMode('restore')}
                  className={cx(
                    'py-2.5 px-2 font-bold transition flex items-center justify-center gap-1.5',
                    adminAction === 'restore'
                      ? 'bg-emerald-600 text-white'
                      : 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10'
                  )}
                >
                  <i className="fa-solid fa-clock-rotate-left text-[11px]" />
                  <span>Khôi phục dữ liệu người dùng</span>
                </button>
              </div>

              {/* Bottom full-width row: Lựa chọn User */}
              <div className="p-2 flex items-center justify-center gap-2">
                <select
                  value={adminTargetId}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setAdminTargetId(v);
                    setAdminNotice('');
                    setAdminErr('');
                    setAdminSuccess('');
                    if (!v) setAdminAction('');
                  }}
                  className="w-full max-w-xs text-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer focus:outline-none focus:border-indigo-500"
                >
                  <option value={0}>— Lựa chọn User —</option>
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.avatar} {p.name} {backupMap[p.id] ? '(Có bản khôi phục)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              {adminNotice && (
                <div className="px-3 pb-2.5 text-amber-600 dark:text-amber-300 font-semibold anim-fade-up">
                  <i className="fa-solid fa-circle-info mr-1" />
                  {adminNotice}
                </div>
              )}

              {adminSuccess && (
                <div className="px-3 pb-2.5 text-emerald-600 dark:text-emerald-400 font-semibold anim-fade-up">
                  {adminSuccess}
                </div>
              )}

              {adminAction && selectedAdminUser && (
                <form
                  onSubmit={submitAdminAction}
                  className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-left space-y-2.5 anim-fade-up"
                >
                  {adminAction === 'reset' ? (
                    <div className="rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 p-2.5 text-rose-800 dark:text-rose-200">
                      <b>⚠️ Cảnh báo:</b> Toàn bộ dữ liệu học tập của <b>{selectedAdminUser.name}</b> sẽ bị xóa sạch về 0! (Vẫn lưu lại 1 bản trạng thái gần nhất để khôi phục nếu lỡ xóa).
                    </div>
                  ) : (
                    <div className="rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 p-2.5 text-emerald-800 dark:text-emerald-200">
                      Khôi phục trạng thái gần nhất của <b>{selectedAdminUser.name}</b> (lúc{' '}
                      {backupMap[adminTargetId]?.savedAt
                        ? new Date(backupMap[adminTargetId].savedAt).toLocaleString('vi-VN')
                        : 'trước khi xóa'}
                      ).
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="password"
                      inputMode="numeric"
                      autoFocus
                      value={adminPw}
                      onChange={(e) => {
                        setAdminPw(e.target.value);
                        setAdminErr('');
                      }}
                      placeholder="Nhập mật khẩu Admin..."
                      className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs font-mono focus:outline-none focus:border-indigo-500"
                    />
                    <div className="flex gap-1.5 justify-end">
                      <Btn
                        variant="ghost"
                        className="py-1.5 px-2.5 text-xs"
                        onClick={() => {
                          setAdminAction('');
                          setAdminErr('');
                        }}
                      >
                        Hủy
                      </Btn>
                      <Btn
                        type="submit"
                        variant={adminAction === 'reset' ? 'rose' : 'success'}
                        className="py-1.5 px-3 text-xs"
                      >
                        {adminAction === 'reset' ? 'Xác nhận Xóa' : 'Khôi phục'}
                      </Btn>
                    </div>
                  </div>

                  {adminErr && (
                    <div className="text-rose-500 font-semibold space-y-1">
                      <div>{adminErr}</div>
                      {wrongCount >= 3 && (
                        <div className="text-amber-600 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 rounded-lg px-2.5 py-1.5">
                          💡 <b>Gợi ý:</b> Nhập <b>số điện thoại của tác giả</b> (10 chữ số).
                        </div>
                      )}
                    </div>
                  )}
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
