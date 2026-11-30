// Durable Local Persistence Snapshot + Deduplicated Offline Sync Outbox + Cross-Tab Broadcast Channel

export interface OfflineSyncOperation {
  id: string;
  type:
    | 'upsert_order'
    | 'guest_submit_order'
    | 'update_table_status'
    | 'manage_shift'
    | 'resolve_service_call'
    | 'guest_service_call'
    | 'update_order_item_prep';
  restaurantId: string;
  staffId?: string;
  entityKey?: string;
  payload: unknown;
  attempts?: number;
  lastError?: string;
  createdAt: string;
}

const SNAPSHOT_KEY = 'soufra_offline_snapshot_v2';
const OUTBOX_KEY = 'soufra_sync_outbox_v2';
const BROADCAST_CHANNEL_NAME = 'soufra_realtime_sync_v2';

export interface LocalOperationalSnapshot {
  savedAt: string;
  restaurants?: any[];
  stations?: any[];
  halls?: any[];
  tables?: any[];
  staff?: any[];
  categories?: any[];
  menuItems?: any[];
  orders?: any[];
  shifts?: any[];
  drawerExpenses?: any[];
  serviceCalls?: any[];
  customers?: any[];
  notifications?: any[];
}

export function saveLocalSnapshot(snapshot: LocalOperationalSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    try {
      const compact: LocalOperationalSnapshot = {
        savedAt: snapshot.savedAt,
        restaurants: snapshot.restaurants,
        halls: snapshot.halls,
        tables: snapshot.tables,
        orders: snapshot.orders,
        shifts: snapshot.shifts,
        drawerExpenses: snapshot.drawerExpenses,
        serviceCalls: snapshot.serviceCalls,
        notifications: snapshot.notifications,
      };
      localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(compact));
    } catch {
      // ignore storage quota overflow
    }
  }
}

export function loadLocalSnapshot(): LocalOperationalSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LocalOperationalSnapshot;
  } catch {
    return null;
  }
}

export function getSyncOutbox(): OfflineSyncOperation[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(OUTBOX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function setSyncOutbox(ops: OfflineSyncOperation[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(ops));
  } catch {
    // ignore storage errors
  }
}

export function enqueueSyncOperation(
  op: Omit<OfflineSyncOperation, 'id' | 'createdAt'> & { id?: string; createdAt?: string },
): OfflineSyncOperation[] {
  const current = getSyncOutbox();
  const nextOp: OfflineSyncOperation = {
    ...op,
    attempts: op.attempts ?? 0,
    id: op.id || `op_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: op.createdAt || new Date().toISOString(),
  };

  // Coalesce duplicate pending ops targeting the exact same entity so queue never bloats
  const filtered = nextOp.entityKey
    ? current.filter(
        (existing) =>
          !(
            existing.type === nextOp.type &&
            existing.restaurantId === nextOp.restaurantId &&
            existing.entityKey === nextOp.entityKey
          ),
      )
    : current;

  const next = [...filtered, nextOp];
  setSyncOutbox(next);
  return next;
}

export function broadcastStateSync(
  senderId: string,
  restaurantId: string,
  snapshot?: Partial<LocalOperationalSnapshot>,
): void {
  if (typeof window === 'undefined') return;
  try {
    if ('BroadcastChannel' in window) {
      const bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      bc.postMessage({ senderId, restaurantId, snapshot: snapshot || {}, at: Date.now() });
      bc.close();
    }
  } catch {
    // ignore BroadcastChannel restrictions
  }
}

export function subscribeStateSync(
  onMessage: (msg: {
    senderId: string;
    restaurantId: string;
    snapshot: Partial<LocalOperationalSnapshot>;
    at: number;
  }) => void,
): () => void {
  if (typeof window === 'undefined' || !('BroadcastChannel' in window)) {
    return () => {};
  }
  try {
    const bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    const handler = (ev: MessageEvent) => {
      if (ev.data && typeof ev.data === 'object') {
        onMessage(ev.data);
      }
    };
    bc.addEventListener('message', handler);
    return () => {
      bc.removeEventListener('message', handler);
      bc.close();
    };
  } catch {
    return () => {};
  }
}
