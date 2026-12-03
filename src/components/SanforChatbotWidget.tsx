import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Minus,
  RotateCcw,
  Send,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  detectSanforContextMode,
  generateSanforGreeting,
  generateSanforReply,
  getSanforAlertCount,
  getSanforScopeLabel,
  getSanforVisitorName,
  setSanforVisitorName,
  type SanforBrainInput,
  type SanforQuickReply,
} from '../lib/sanforBrain';
import type { DashboardTab } from './dashboard/RestaurantDashboard';
import type { MainRoute } from './TopNav';

interface SanforChatbotWidgetProps {
  currentRoute: MainRoute;
  activeDashboardTab: DashboardTab;
}

interface ChatMessage {
  id: string;
  sender: 'sanfor' | 'user';
  text: string;
  quickReplies?: SanforQuickReply[];
  timestamp: string;
}

const POS_STORAGE_KEY = 'soufra_sanfor_pos_v1';
const BUBBLE_W = 72;
const BUBBLE_H = 84;

function clampPosition(x: number, y: number): { x: number; y: number } {
  if (typeof window === 'undefined') return { x: 20, y: 20 };
  const maxX = Math.max(12, window.innerWidth - BUBBLE_W - 12);
  const maxY = Math.max(12, window.innerHeight - BUBBLE_H - 12);
  return {
    x: Math.min(Math.max(12, x), maxX),
    y: Math.min(Math.max(12, y), maxY),
  };
}

function getInitialBubblePosition(isRtl: boolean): { x: number; y: number } {
  if (typeof window === 'undefined') return { x: 20, y: 20 };
  try {
    const raw = localStorage.getItem(POS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { x?: number; y?: number };
      if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
        return clampPosition(parsed.x, parsed.y);
      }
    }
  } catch {
    // ignore storage errors
  }
  const defaultX = isRtl ? 20 : Math.max(16, window.innerWidth - BUBBLE_W - 20);
  const defaultY = Math.max(16, window.innerHeight - BUBBLE_H - 20);
  return clampPosition(defaultX, defaultY);
}

export function SanforChatbotWidget({
  currentRoute,
  activeDashboardTab,
}: SanforChatbotWidgetProps) {
  const {
    lang,
    isRtl,
    isAuthenticated,
    isSuperAdmin,
    activeStaffUser,
    activeRestaurant,
    restaurants,
    categories,
    menuItems,
    orders,
    tables,
    halls,
    staff,
    stations,
    shifts,
    drawerExpenses,
    customers,
    serviceCalls,
    menuOffers,
    restaurantPromos,
    platformConfig,
  } = useApp();

  const isEn = lang === 'en';
  const [open, setOpen] = useState(false);
  const [windowMode, setWindowMode] = useState<'fullscreen' | 'compact'>('fullscreen');
  const [visitorName, setVisitorNameState] = useState<string>(() => getSanforVisitorName());
  const [nameDraft, setNameDraft] = useState('');
  const [inputText, setInputText] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pos, setPos] = useState<{ x: number; y: number }>(() => getInitialBubblePosition(isRtl));

  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const brainInput: SanforBrainInput = useMemo(
    () => ({
      lang,
      route: currentRoute,
      dashboardTab: activeDashboardTab,
      isAuthenticated,
      isSuperAdmin,
      activeStaffUser,
      activeRestaurant,
      restaurantsCount: restaurants.length,
      categories,
      menuItems,
      orders,
      tables,
      halls,
      staff,
      stations,
      shifts,
      drawerExpenses,
      customers,
      serviceCalls,
      menuOffers,
      restaurantPromos,
      sanforKnowledge: platformConfig.sanforKnowledge || [],
      showLandingOffers: platformConfig.showLandingOffers,
      landingOffers: platformConfig.landingOffers || [],
      landingSplashOffer: platformConfig.landingSplashOffer,
      heroMediaMode: platformConfig.heroMedia?.mode,
      landingCustomSections: platformConfig.landingCustomSections || [],
      visitorName,
      expectingName: currentRoute === 'landing' && !visitorName && messages.length <= 2,
    }),
    [
      lang,
      currentRoute,
      activeDashboardTab,
      isAuthenticated,
      isSuperAdmin,
      activeStaffUser,
      activeRestaurant,
      restaurants.length,
      categories,
      menuItems,
      orders,
      tables,
      halls,
      staff,
      stations,
      shifts,
      drawerExpenses,
      customers,
      serviceCalls,
      menuOffers,
      restaurantPromos,
      platformConfig.sanforKnowledge,
      platformConfig.showLandingOffers,
      platformConfig.landingOffers,
      platformConfig.landingSplashOffer,
      platformConfig.heroMedia?.mode,
      platformConfig.landingCustomSections,
      visitorName,
      messages.length,
    ],
  );

  const contextMode = useMemo(() => detectSanforContextMode(brainInput), [brainInput]);
  const scopeLabel = useMemo(() => getSanforScopeLabel(contextMode, lang), [contextMode, lang]);
  const liveAlertCount = useMemo(() => getSanforAlertCount(brainInput), [brainInput]);

  // Reset conversation cleanly when tenant, staff user, context scope, or language switches
  const scopeSignature = `${contextMode}|${activeRestaurant.id}|${activeStaffUser?.id || (isSuperAdmin ? 'sa' : 'pub')}|${lang}`;
  const lastSignatureRef = useRef<string>('');

  const initGreeting = useCallback(
    (overrideVisitorName?: string) => {
      const greeting = generateSanforGreeting(
        overrideVisitorName !== undefined ? { ...brainInput, visitorName: overrideVisitorName } : brainInput,
      );
      setMessages([
        {
          id: `sf_${Date.now()}`,
          sender: 'sanfor',
          text: greeting.text,
          quickReplies: greeting.quickReplies,
          timestamp: new Date().toLocaleTimeString(isEn ? 'en-US' : 'ar-EG', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
    },
    [brainInput, isEn],
  );

  useEffect(() => {
    if (lastSignatureRef.current !== scopeSignature) {
      lastSignatureRef.current = scopeSignature;
      initGreeting();
    }
  }, [scopeSignature, initGreeting]);

  // Re-clamp floating icon position on window resize
  useEffect(() => {
    const onResize = () => {
      setPos((prev) => clampPosition(prev.x, prev.y));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Scroll to bottom when messages update or window opens
  useEffect(() => {
    if (open) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, messages]);

  const handleOpenSanfor = () => {
    setWindowMode('fullscreen');
    setOpen(true);
  };

  // Pointer-based drag & drop handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || !drag.active || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 6) {
      drag.moved = true;
    }
    if (drag.moved) {
      setPos(clampPosition(drag.origX + dx, drag.origY + dy));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    if (drag.moved) {
      try {
        localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(pos));
      } catch {
        // ignore storage errors
      }
    } else {
      handleOpenSanfor();
    }
  };

  const sendMessage = (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed) return;
    const nowTime = new Date().toLocaleTimeString(isEn ? 'en-US' : 'ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userMsg: ChatMessage = {
      id: `usr_${Date.now()}`,
      sender: 'user',
      text: trimmed,
      timestamp: nowTime,
    };

    const reply = generateSanforReply(trimmed, brainInput);
    if (reply.capturedVisitorName) {
      setVisitorNameState(reply.capturedVisitorName);
    }

    const botMsg: ChatMessage = {
      id: `bot_${Date.now() + 1}`,
      sender: 'sanfor',
      text: reply.text,
      quickReplies: reply.quickReplies,
      timestamp: nowTime,
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInputText('');
  };

  const handleSaveVisitorName = (e: React.FormEvent) => {
    e.preventDefault();
    const saved = setSanforVisitorName(nameDraft);
    if (!saved) return;
    setVisitorNameState(saved);
    setNameDraft('');
    initGreeting(saved);
  };

  const showVisitorCaptureBar =
    (contextMode === 'landing' || contextMode === 'menu') &&
    !visitorName &&
    !activeStaffUser;

  const containerClasses =
    windowMode === 'fullscreen'
      ? 'fixed inset-0 z-50 flex flex-col bg-[#FBF7EF] dark:bg-[#090D16] text-[#0E1B3D] dark:text-[#F8FAFC]'
      : 'fixed bottom-4 end-4 z-50 w-[min(430px,calc(100vw-1.5rem))] h-[min(640px,84vh)] flex flex-col rounded-2xl border border-[#E6D9C3] dark:border-slate-700 bg-[#FBF7EF] dark:bg-[#131A29] text-[#0E1B3D] dark:text-[#F8FAFC] shadow-2xl overflow-hidden';

  return (
    <>
      {/* Draggable Floating Mascot Icon — Direct Transparent PNG (Zero Circle) */}
      {!open && (
        <button
          type="button"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => {
            dragRef.current = null;
          }}
          style={{
            left: `${pos.x}px`,
            top: `${pos.y}px`,
            touchAction: 'none',
          }}
          aria-label={isEn ? 'Open Sanfor El-Shatoor assistant' : 'فتح مساعد سنفور الشطور'}
          title={
            isEn
              ? 'Tap to open Sanfor · Drag anywhere on screen'
              : 'اضغط لفتح سنفور · اسحب لتحريكه في أي مكان'
          }
          className="fixed z-40 no-print group flex flex-col items-center gap-0.5 select-none cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8833A] rounded-lg bg-transparent p-0.5"
        >
          <div className="relative w-14 h-14 sm:w-16 sm:h-16 transition-transform duration-150 group-hover:scale-105 flex items-center justify-center">
            {/* Subtle minimal corner lines to define silhouette in Light & Dark mode without any circle */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 start-0 w-2 h-2 border-t-2 border-s-2 border-[#14285A]/55 dark:border-[#E8833A]/80"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 end-0 w-2 h-2 border-b-2 border-e-2 border-[#14285A]/55 dark:border-[#E8833A]/80"
            />
            <img
              src="/assets/aistudio/sanfor_chat_Boot_db0adac1.png"
              alt={isEn ? 'Sanfor' : 'سنفور'}
              draggable={false}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-contain pointer-events-none [filter:drop-shadow(0_0_2px_rgba(255,255,255,0.95))_drop-shadow(0_4px_10px_rgba(14,27,61,0.28))] dark:[filter:drop-shadow(0_0_2px_rgba(232,131,58,0.85))_drop-shadow(0_4px_12px_rgba(0,0,0,0.75))]"
            />
            {liveAlertCount > 0 && (
              <span className="absolute -top-1 -end-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold font-mono tabular-nums flex items-center justify-center shadow border border-white dark:border-slate-900">
                {liveAlertCount}
              </span>
            )}
          </div>
          <span className="text-[11px] font-extrabold tracking-tight text-[#0E1B3D] dark:text-[#FBF7EF] [text-shadow:0_1px_3px_rgba(255,255,255,0.95),0_0_6px_rgba(255,255,255,0.9)] dark:[text-shadow:0_1px_4px_rgba(0,0,0,0.95),0_0_8px_rgba(0,0,0,0.9)] whitespace-nowrap">
            {isEn ? 'Sanfor' : 'سنفور'}
          </span>
        </button>
      )}

      {/* Chat Modal / Fullscreen or Compact Side Window */}
      {open && (
        <div className={`${containerClasses} no-print`} dir={isRtl ? 'rtl' : 'ltr'}>
          {/* Header */}
          <header className="px-4 sm:px-6 py-3.5 bg-[#14285A] text-[#FBF7EF] border-b border-[#1E3A7A] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 shrink-0 flex items-center justify-center">
                <img
                  src="/assets/aistudio/sanfor_chat_Boot_db0adac1.png"
                  alt={isEn ? 'Sanfor El-Shatoor' : 'سنفور الشطور'}
                  className="w-full h-full object-contain [filter:drop-shadow(0_0_2px_rgba(255,255,255,0.7))]"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm sm:text-base font-extrabold truncate">
                    {isEn ? 'Sanfor El-Shatoor' : 'سنفور الشطور'}
                  </h2>
                </div>
                <div className="text-[11px] text-[#FDBA74] flex items-center gap-1.5 truncate">
                  <span>{scopeLabel}</span>
                  {(visitorName || activeStaffUser?.name) && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="truncate font-semibold text-[#FBF7EF]">
                        {activeStaffUser?.name || visitorName}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => initGreeting()}
                title={isEn ? 'New conversation' : 'محادثة جديدة'}
                aria-label={isEn ? 'Reset conversation' : 'بدء محادثة جديدة'}
                className="p-2 rounded-xl hover:bg-white/15 text-[#FBF7EF] transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() =>
                  setWindowMode((m) => (m === 'fullscreen' ? 'compact' : 'fullscreen'))
                }
                title={
                  windowMode === 'fullscreen'
                    ? isEn
                      ? 'Shrink to side window'
                      : 'تصغير لنافذة جانبية'
                    : isEn
                      ? 'Expand to fullscreen'
                      : 'تكبير بملء الشاشة'
                }
                aria-label={
                  windowMode === 'fullscreen'
                    ? isEn
                      ? 'Shrink to compact window'
                      : 'تصغير للوضع الجانبي'
                    : isEn
                      ? 'Expand fullscreen'
                      : 'ملء الشاشة'
                }
                className="p-2 rounded-xl hover:bg-white/15 text-[#FBF7EF] transition-colors"
              >
                {windowMode === 'fullscreen' ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setOpen(false)}
                title={isEn ? 'Minimize back to icon' : 'تصغير للأيقونة'}
                aria-label={isEn ? 'Minimize Sanfor' : 'تصغير سنفور'}
                className="p-2 rounded-xl hover:bg-white/15 text-[#FBF7EF] transition-colors"
              >
                <Minus className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setOpen(false)}
                title={isEn ? 'Close' : 'إغلاق'}
                aria-label={isEn ? 'Close Sanfor' : 'إغلاق سنفور'}
                className="p-2 rounded-xl bg-white/10 hover:bg-rose-500/80 text-[#FBF7EF] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Optional Cookie Name Memory Capture Bar */}
          {showVisitorCaptureBar && (
            <form
              onSubmit={handleSaveVisitorName}
              className="px-4 sm:px-6 py-2.5 bg-[#F3EBDD] dark:bg-[#131A29] border-b border-[#E6D9C3] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0"
            >
              <div className="flex items-center gap-2 text-[#0E1B3D] dark:text-slate-200 font-semibold">
                <UserCheck className="w-4 h-4 text-[#E8833A] shrink-0" />
                <span>
                  {isEn
                    ? 'Save your name so Sanfor remembers you next visit:'
                    : 'سجل اسمك عشان سنفور يفتكرك في زياراتك الجاية:'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder={isEn ? 'Your name...' : 'اكتب اسمك هنا...'}
                  className="px-3 py-1.5 rounded-lg border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-[#0E1B3D] dark:text-white focus:outline-none focus:border-[#E8833A] w-36 sm:w-44"
                />
                <button
                  type="submit"
                  disabled={!nameDraft.trim()}
                  className="px-3 py-1.5 rounded-lg bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 font-bold disabled:opacity-40 whitespace-nowrap"
                >
                  {isEn ? 'Save' : 'حفظ'}
                </button>
              </div>
            </form>
          )}

          {/* Conversation Scroll Area */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
            <div
              className={`mx-auto space-y-4 ${
                windowMode === 'fullscreen' ? 'max-w-3xl' : 'w-full'
              }`}
            >
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-2 ${
                    msg.sender === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[90%] sm:max-w-[82%] px-4 py-3 rounded-2xl text-xs sm:text-sm leading-relaxed whitespace-pre-line shadow-sm ${
                      msg.sender === 'user'
                        ? 'bg-[#14285A] text-[#FBF7EF] dark:bg-[#E8833A] dark:text-slate-950 font-semibold rounded-ee-sm'
                        : 'bg-[#F3EBDD] dark:bg-[#131A29] border border-[#E6D9C3] dark:border-slate-800 text-[#0E1B3D] dark:text-slate-100 rounded-es-sm'
                    }`}
                  >
                    {msg.text}
                    <div
                      className={`mt-1.5 text-[10px] font-mono tabular-nums opacity-70 ${
                        msg.sender === 'user' ? 'text-end' : 'text-start'
                      }`}
                    >
                      {msg.sender === 'sanfor'
                        ? `${isEn ? 'Sanfor' : 'سنفور'} · ${msg.timestamp}`
                        : msg.timestamp}
                    </div>
                  </div>

                  {/* Quick Clarification / Follow-up Chips */}
                  {msg.sender === 'sanfor' &&
                    msg.quickReplies &&
                    msg.quickReplies.length > 0 && (
                      <div className="flex flex-wrap gap-2 max-w-[95%]">
                        {msg.quickReplies.map((qr, idx) => (
                          <button
                            key={`${msg.id}_qr_${idx}`}
                            type="button"
                            onClick={() => sendMessage(qr.query)}
                            className="px-3 py-1.5 rounded-xl border border-[#14285A]/25 dark:border-[#E8833A]/40 bg-white dark:bg-slate-900 hover:bg-[#14285A] hover:text-[#FBF7EF] dark:hover:bg-[#E8833A] dark:hover:text-slate-950 text-xs font-bold text-[#14285A] dark:text-[#FDBA74] transition-colors text-start"
                          >
                            {qr.label}
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(inputText);
            }}
            className="px-4 sm:px-6 py-3.5 border-t border-[#E6D9C3] dark:border-slate-800 bg-[#F3EBDD]/70 dark:bg-[#090D16] shrink-0"
          >
            <div
              className={`mx-auto flex items-center gap-2.5 ${
                windowMode === 'fullscreen' ? 'max-w-3xl' : 'w-full'
              }`}
            >
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={
                  isEn
                    ? 'Ask Sanfor anything here...'
                    : 'اسأل سنفور الشطور عن أي حاجة...'
                }
                className="flex-1 px-4 py-3 rounded-xl border border-[#E6D9C3] dark:border-slate-700 bg-white dark:bg-slate-950 text-xs sm:text-sm text-[#0E1B3D] dark:text-white focus:outline-none focus:border-[#E8833A]"
              />
              <button
                type="submit"
                disabled={!inputText.trim()}
                aria-label={isEn ? 'Send message' : 'إرسال الرسالة'}
                className="px-4 py-3 rounded-xl bg-[#E8833A] text-slate-950 hover:opacity-90 disabled:opacity-40 font-extrabold text-xs inline-flex items-center gap-1.5 transition-opacity shrink-0 whitespace-nowrap"
              >
                <Send className="w-4 h-4" />
                <span>{isEn ? 'Send' : 'إرسال'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
