import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Maximize2,
  Minimize2,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useTygos } from '../../contexts/TygosContext';
import { INITIAL_TIGO_KNOWLEDGE } from '../../data/tygosUnits';
import { queryTigoBrain } from '../../services/tygosEngines';
import type { TigoActionLink, TygosUnitId } from '../../types/tygos';
import type { DashboardTab } from '../dashboard/RestaurantDashboard';
import type { MainRoute } from '../TopNav';

interface TigoAssistantWidgetProps {
  currentRoute: MainRoute;
  activeUnitId?: TygosUnitId;
  activeDashboardTab: DashboardTab;
  onNavigateTab?: (tab: DashboardTab) => void;
  onOpenUnit?: (unitId: TygosUnitId) => void;
  onOpenAuth?: (mode: 'signin' | 'register_restaurant' | 'staff_portal') => void;
}

interface TigoChatMsg {
  id: string;
  sender: 'tigo' | 'user';
  text: string;
  actionLinks?: TigoActionLink[];
  suggestedFollowUps?: string[];
  timestamp: string;
}

const POS_STORAGE_KEY = 'tygos_tigo_pos_v1';
const BUBBLE_W = 68;
const BUBBLE_H = 76;

function clampTigoPos(x: number, y: number): { x: number; y: number } {
  if (typeof window === 'undefined') return { x: 20, y: 20 };
  const maxX = Math.max(12, window.innerWidth - BUBBLE_W - 12);
  const maxY = Math.max(12, window.innerHeight - BUBBLE_H - 12);
  return {
    x: Math.min(Math.max(12, x), maxX),
    y: Math.min(Math.max(12, y), maxY),
  };
}

function getInitialTigoPos(isRtl: boolean): { x: number; y: number } {
  if (typeof window === 'undefined') return { x: 20, y: 20 };
  try {
    const raw = localStorage.getItem(POS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { x?: number; y?: number };
      if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
        return clampTigoPos(parsed.x, parsed.y);
      }
    }
  } catch {
    // ignore
  }
  const defaultX = isRtl ? 20 : Math.max(16, window.innerWidth - BUBBLE_W - 20);
  const defaultY = Math.max(16, window.innerHeight - BUBBLE_H - 22);
  return clampTigoPos(defaultX, defaultY);
}

export const TigoAssistantWidget: React.FC<TigoAssistantWidgetProps> = ({
  currentRoute,
  activeUnitId,
  activeDashboardTab,
  onNavigateTab,
  onOpenUnit,
  onOpenAuth,
}) => {
  const { lang, isRtl, activeRestaurant, platformConfig, orders } = useApp();
  const {
    financialSummary,
    inventoryItems,
    wasteLogs,
    hrProfiles,
    operatingBlueprint,
    requisitions,
    auto86Alerts,
    subRecipes,
    hotelRooms,
  } = useTygos();
  const isEn = lang === 'en';
  const ArrowIcon = isEn ? ArrowRight : ArrowLeft;

  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [inputVal, setInputVal] = useState('');
  const [pos, setPos] = useState<{ x: number; y: number }>(() => getInitialTigoPos(isRtl));

  const dragRef = useRef<{
    dragging: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  const knowledgeBase = useMemo(
    () =>
      platformConfig.tigoKnowledge && platformConfig.tigoKnowledge.length > 0
        ? platformConfig.tigoKnowledge
        : INITIAL_TIGO_KNOWLEDGE,
    [platformConfig.tigoKnowledge],
  );

  const lowStockCount = useMemo(
    () => inventoryItems.filter((i) => i.currentStock <= i.minStockAlert).length,
    [inventoryItems],
  );

  const buildGreeting = useCallback((): TigoChatMsg => {
    const scopeText =
      currentRoute === 'landing'
        ? isEn
          ? 'TYGOS Ecosystem Hub'
          : 'منصة TYGOS الرئيسية'
        : currentRoute === 'unit' && activeUnitId
          ? activeUnitId
          : activeDashboardTab;

    const greetingText = isEn
      ? `Hi! I'm Tigo, your TYGOS assistant (${scopeText}). Ask me about food cost %, net profit, VAT, low stock, payroll, module links, or building the right stack.`
      : `أهلاً بيك يا غالي! أنا تيجو، مساعدك الذكي في TYGOS (${scopeText}). اسألني عن صافي الربح، تكلفة الأكل، الضرايب، نواقص المخزن، الرواتب، أو إزاي تختار باقتك وتشتغل فوراً.`;

    const defaultQuestions = isEn
      ? [
          'Where do I start step by step?',
          'How is my branch doing & any issues?',
          'Check requisitions & shortages',
          'Cost controller & sub-recipes guide',
        ]
      : [
          'أبدأ منين خطوة بخطوة؟',
          'الفرع عامل إيه وإيه المشاكل؟',
          'طلبيات الإدارات والنواقص',
          'أعمل إيه كمحاسب تكاليف؟',
        ];

    return {
      id: `tigo_init_${Date.now()}`,
      sender: 'tigo',
      text: greetingText,
      suggestedFollowUps: defaultQuestions,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
  }, [activeDashboardTab, activeUnitId, currentRoute, isEn]);

  const [messages, setMessages] = useState<TigoChatMsg[]>(() => [buildGreeting()]);

  useEffect(() => {
    setMessages((prev) => {
      if (prev.some((m) => m.sender === 'user')) return prev;
      return [buildGreeting()];
    });
  }, [buildGreeting]);

  useEffect(() => {
    const onResize = () => setPos((prev) => clampTigoPos(prev.x, prev.y));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  const handleResetChat = () => {
    setMessages([buildGreeting()]);
  };

  const handleSendRef = useRef<(rawQuery?: string) => void>(() => {});

  const handleSend = (rawQuery?: string) => {
    const query = (rawQuery ?? inputVal).trim();
    if (!query) return;

    const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: TigoChatMsg = {
      id: `u_${Date.now()}`,
      sender: 'user',
      text: query,
      timestamp: nowStr,
    };

    const pendingRequisitionsCount = requisitions.filter(
      (r) => r.status === 'submitted' || r.status === 'dispatched',
    ).length;
    const shortageLinesCount = requisitions.reduce(
      (sum, r) =>
        sum + r.lines.filter((l) => l.status === 'not_available' || l.status === 'partial').length,
      0,
    );
    const hotelOccupiedRooms = hotelRooms.filter((r) => r.status === 'occupied').length;

    const reply = queryTigoBrain(
      {
        lang,
        question: query,
        establishmentName: isEn ? activeRestaurant.nameEn : activeRestaurant.nameAr,
        summary: financialSummary,
        lowStockCount,
        openOrdersCount: orders.filter((o) => o.status !== 'completed' && o.status !== 'cancelled').length,
        wasteLogsCount: wasteLogs.length,
        staffCount: hrProfiles.length,
        subscribedUnits: activeRestaurant.subscribedUnits || ['soufra'],
        scalePreset: operatingBlueprint.scalePreset,
        pendingRequisitionsCount,
        shortageLinesCount,
        auto86Count: auto86Alerts.length,
        subRecipesCount: subRecipes.length,
        hotelOccupiedRooms,
        hotelTotalRooms: hotelRooms.length,
        branchCount: activeRestaurant.branches?.length || 1,
      },
      knowledgeBase,
    );

    const botMsg: TigoChatMsg = {
      id: `b_${Date.now() + 1}`,
      sender: 'tigo',
      text: reply.answer,
      actionLinks: reply.actionLinks,
      suggestedFollowUps: reply.suggestedFollowUps,
      timestamp: nowStr,
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    if (!rawQuery) setInputVal('');
  };

  handleSendRef.current = handleSend;

  useEffect(() => {
    const onOpenTigo = (ev: Event) => {
      const detail = (ev as CustomEvent<{ prompt?: string }>).detail;
      setIsOpen(true);
      if (detail?.prompt) {
        handleSendRef.current(detail.prompt);
      }
    };
    window.addEventListener('tygos:open-tigo', onOpenTigo);
    return () => window.removeEventListener('tygos:open-tigo', onOpenTigo);
  }, []);

  const handleActionLink = (link: TigoActionLink) => {
    if (link.targetRoute === 'admin' && link.targetTab && onNavigateTab) {
      onNavigateTab(link.targetTab as DashboardTab);
      setIsOpen(false);
      return;
    }
    if (link.targetRoute === 'unit' && link.targetUnit && onOpenUnit) {
      onOpenUnit(link.targetUnit);
      setIsOpen(false);
      return;
    }
    if (link.targetRoute === 'register' && onOpenAuth) {
      onOpenAuth('register_restaurant');
      setIsOpen(false);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    dragRef.current = {
      dragging: true,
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
    if (!drag || !drag.dragging || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 6) {
      drag.moved = true;
    }
    if (drag.moved) {
      setPos(clampTigoPos(drag.origX + dx, drag.origY + dy));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
    dragRef.current = null;
    if (drag.moved) {
      try {
        localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(pos));
      } catch {
        // ignore
      }
    } else {
      setIsOpen((v) => !v);
    }
  };

  return (
    <>
      {/* Draggable Floating Tigo Mascot Button (Matches Sanfor 4-way drag + touchAction: none + living float motion) */}
      {!isOpen && (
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
          aria-label={isEn ? 'Open Tigo Executive Assistant' : 'فتح المساعد الذكي تيجو'}
          title={
            isEn
              ? 'Tap to open Tigo · Drag anywhere on screen'
              : 'اضغط لفتح تيجو · اسحب لتحريكه في أي مكان'
          }
          className="fixed z-40 no-print group flex flex-col items-center gap-0.5 select-none cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316] rounded-xl bg-transparent p-0.5"
        >
          <div className="relative w-14 h-14 sm:w-16 sm:h-16 transition-transform duration-150 group-hover:scale-105 flex items-center justify-center animate-sanfor-float">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 start-0 w-2 h-2 border-t-2 border-s-2 border-[#0E2356]/55 dark:border-[#F97316]/85"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 end-0 w-2 h-2 border-b-2 border-e-2 border-[#0E2356]/55 dark:border-[#F97316]/85"
            />
            <img
              src="/assets/aistudio/Tygos_chat_icon_f27f2f19.png"
              alt="Tigo"
              referrerPolicy="no-referrer"
              draggable={false}
              className="w-full h-full object-contain pointer-events-none tygos-mascot-contour"
            />
          </div>
          <span className="px-2 py-0.5 rounded-md bg-[#0E2356] text-[#FAF6EE] dark:bg-[#F97316] dark:text-slate-950 text-[10px] font-extrabold shadow-sm whitespace-nowrap pointer-events-none">
            {isEn ? 'Tigo' : 'تيجو'}
          </span>
        </button>
      )}

      {/* Chat Panel */}
      {isOpen && (
        <div
          className={`fixed z-50 no-print flex flex-col rounded-2xl border border-[#D8CBB4] dark:border-slate-700 bg-[#FAF6EE] dark:bg-[#0D162B] shadow-2xl overflow-hidden transition-all ${
            isExpanded
              ? 'inset-3 sm:inset-8'
              : 'bottom-20 end-4 sm:end-6 w-[calc(100vw-2rem)] sm:w-[390px] h-[520px] max-h-[82vh]'
          }`}
        >
          {/* Header */}
          <div className="px-4 py-3 bg-[#0E2356] text-[#FAF6EE] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/assets/aistudio/Tygos_chat_icon_f27f2f19.png"
                alt="Tigo"
                referrerPolicy="no-referrer"
                className="w-8 h-8 object-contain shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate">
                  {isEn ? 'Tigo — TYGOS Intelligence' : 'تيجو — مساعد منظومة TYGOS'}
                </div>
                <div className="text-[10px] text-slate-300 truncate">
                  {isEn ? 'Operations, Cost, Finance & Strategy' : 'العمليات، التكلفة، الحسابات والقرارات'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleResetChat}
                title={isEn ? 'Reset Conversation' : 'محادثة جديدة'}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-200"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsExpanded((v) => !v)}
                title={isExpanded ? (isEn ? 'Minimize' : 'تصغير') : isEn ? 'Expand' : 'تكبير'}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-200"
              >
                {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title={isEn ? 'Close' : 'إغلاق'}
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'} gap-1.5`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                    msg.sender === 'user'
                      ? 'bg-[#0E2356] text-white dark:bg-[#F97316] dark:text-slate-950 font-semibold'
                      : 'bg-white dark:bg-[#13203E] border border-[#E4D8C5] dark:border-slate-700 text-[#0E2356] dark:text-slate-100'
                  }`}
                >
                  {msg.text}
                </div>

                {msg.actionLinks && msg.actionLinks.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {msg.actionLinks.map((lnk, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleActionLink(lnk)}
                        className="px-2.5 py-1 rounded-lg bg-[#F97316] text-slate-950 text-[11px] font-extrabold inline-flex items-center gap-1 hover:opacity-90"
                      >
                        <span>{isEn ? lnk.labelEn : lnk.labelAr}</span>
                        <ArrowIcon className="w-3 h-3" />
                      </button>
                    ))}
                  </div>
                )}

                {msg.suggestedFollowUps && msg.suggestedFollowUps.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {msg.suggestedFollowUps.map((q, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSend(q)}
                        className="px-2.5 py-1 rounded-lg border border-[#D8CBB4] dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold text-[#0E2356] dark:text-slate-200 hover:border-[#F97316] transition-colors"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            <div ref={scrollEndRef} />
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-2.5 border-t border-[#E4D8C5] dark:border-slate-800 bg-white dark:bg-[#0B1120] flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder={isEn ? 'Ask Tigo about profits, cost, or units...' : 'اسأل تيجو عن الأرباح أو التكلفة أو الوحدات...'}
              className="flex-1 px-3 py-2 text-xs rounded-xl border border-[#D8CBB4] dark:border-slate-700 bg-[#FAF6EE] dark:bg-slate-950 text-[#0E2356] dark:text-white focus:outline-none focus:border-[#F97316]"
            />
            <button
              type="submit"
              className="p-2.5 rounded-xl bg-[#0E2356] text-white dark:bg-[#F97316] dark:text-slate-950 hover:opacity-90 shrink-0"
              aria-label={isEn ? 'Send' : 'إرسال'}
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
