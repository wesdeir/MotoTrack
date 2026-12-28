import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { LOCAL_WRITE_EVENT } from './GarageContext';
import {
  clearSyncConfig,
  getOrCreateDeviceId,
  loadSyncConfig,
  runSync,
  saveSyncConfig,
  type SyncConfig,
} from '../services/syncEngine';

export type SyncStatus = 'unconfigured' | 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

interface SyncContextValue {
  config: SyncConfig | null;
  status: SyncStatus;
  lastSyncedAt: string | null;
  error: string | null;
  syncNow: () => Promise<boolean>;
  configureSync: (endpointUrl: string, syncKey: string) => Promise<boolean>;
  disconnectSync: () => void;
}

const SyncContext = createContext<SyncContextValue | null>(null);

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<SyncConfig | null>(() => loadSyncConfig());
  const [status, setStatus] = useState<SyncStatus>(() => {
    const cfg = loadSyncConfig();
    if (!cfg) return 'unconfigured';
    return typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'idle';
  });
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(() => loadSyncConfig()?.lastSyncedAt ?? null);
  const [error, setError] = useState<string | null>(null);

  const syncingRef = useRef(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const executeSync = useCallback(async (activeConfig: SyncConfig | null): Promise<boolean> => {
    if (!activeConfig) {
      setStatus('unconfigured');
      return false;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setStatus('offline');
      return false;
    }
    if (syncingRef.current) return false;

    syncingRef.current = true;
    setStatus('syncing');
    setError(null);
    try {
      const result = await runSync(activeConfig);
      const updated: SyncConfig = { ...activeConfig, lastSyncedAt: result.serverTime };
      setConfig(updated);
      setLastSyncedAt(result.serverTime);
      setStatus('synced');
      return true;
    } catch (err) {
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Sync failed');
      return false;
    } finally {
      syncingRef.current = false;
    }
  }, []);

  const syncNow = useCallback(() => executeSync(config), [executeSync, config]);

  const configureSync = useCallback(
    async (endpointUrl: string, syncKey: string) => {
      const next: SyncConfig = {
        endpointUrl: endpointUrl.trim().replace(/\/+$/, ''),
        syncKey: syncKey.trim(),
        deviceId: getOrCreateDeviceId(),
        lastSyncedAt: null,
      };
      saveSyncConfig(next);
      setConfig(next);
      return executeSync(next);
    },
    [executeSync],
  );

  const disconnectSync = useCallback(() => {
    clearSyncConfig();
    setConfig(null);
    setLastSyncedAt(null);
    setError(null);
    setStatus('unconfigured');
  }, []);

  // Auto-sync on mount if configured
  useEffect(() => {
    if (config && navigator.onLine) {
      void executeSync(config);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-sync 2s after local writes
  useEffect(() => {
    if (!config) return;
    const onWrite = () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        void executeSync(config);
      }, 2000);
    };
    window.addEventListener(LOCAL_WRITE_EVENT, onWrite);
    return () => {
      window.removeEventListener(LOCAL_WRITE_EVENT, onWrite);
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [config, executeSync]);

  // Auto-sync when coming back online (e.g. CarlinKit joining home Wi-Fi)
  useEffect(() => {
    const onOnline = () => {
      if (config) void executeSync(config);
    };
    const onOffline = () => {
      if (config) setStatus('offline');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [config, executeSync]);

  const value = useMemo<SyncContextValue>(
    () => ({ config, status, lastSyncedAt, error, syncNow, configureSync, disconnectSync }),
    [config, status, lastSyncedAt, error, syncNow, configureSync, disconnectSync],
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync(): SyncContextValue {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error('useSync must be used within SyncProvider');
  return ctx;
}
