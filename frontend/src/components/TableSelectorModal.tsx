import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, RefreshCw, Users, X } from 'lucide-react';
import { api } from '@/services/api';
import { useTableStore } from '@/store/useTableStore';
import { useToastStore } from '@/store/useToastStore';
import type { PublicTableInfo, TableInfo, TableSessionInfo } from '@/types';
import { formatTableNumber } from '@/utils/format';

export function TableSelectorModal() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    table,
    session,
    isTableSelectorOpen,
    closeTableSelector,
    setTableSession,
  } = useTableStore();
  const pushToast = useToastStore((s) => s.pushToast);

  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [selectError, setSelectError] = useState<string | null>(null);

  const {
    data: tables = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['public-tables'],
    queryFn: () => api.get<PublicTableInfo[]>('/tables'),
    enabled: isTableSelectorOpen,
    staleTime: 0,
    refetchOnMount: 'always',
  });

  useEffect(() => {
    if (!isTableSelectorOpen) return;
    setSelectError(null);
    if (table?.id) {
      setSelectedTableId(table.id);
    } else if (table?.tableNumber && tables.length > 0) {
      const matched = tables.find((t) => t.tableNumber === table.tableNumber);
      setSelectedTableId(matched?.id ?? null);
    } else {
      setSelectedTableId(null);
    }
  }, [isTableSelectorOpen, table?.id, table?.tableNumber, tables]);

  useEffect(() => {
    if (!isTableSelectorOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeTableSelector();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isTableSelectorOpen, closeTableSelector]);

  const selectMutation = useMutation({
    mutationFn: (chosen: PublicTableInfo) =>
      api.post<{ table: TableInfo; session: TableSessionInfo }>('/tables/select', {
        tableId: chosen.id,
        tableNumber: chosen.tableNumber,
        sessionToken: session?.sessionToken,
      }),
    onSuccess: (res) => {
      setTableSession(res.table, res.session);
      if (searchParams.has('table')) {
        const next = new URLSearchParams(searchParams);
        next.set('table', res.table.qrToken);
        setSearchParams(next, { replace: true });
      }
      queryClient.invalidateQueries({ queryKey: ['session-orders'] });
      queryClient.invalidateQueries({ queryKey: ['public-tables'] });
      pushToast({
        title: `Table updated to ${formatTableNumber(res.table.tableNumber)}`,
        description: `${res.table.zone} • Your tray items have been preserved.`,
        variant: 'success',
      });
      closeTableSelector();
    },
    onError: (err) => {
      setSelectError(err instanceof Error ? err.message : 'Unable to switch table.');
      void refetch();
    },
  });

  const selectedTable = tables.find((t) => t.id === selectedTableId) || null;
  const isSameAsCurrent = Boolean(
    selectedTable &&
      table &&
      (selectedTable.id === table.id || selectedTable.tableNumber === table.tableNumber)
  );

  const handleConfirm = () => {
    if (!selectedTable || selectMutation.isPending) return;
    setSelectError(null);
    selectMutation.mutate(selectedTable);
  };

  return (
    <AnimatePresence>
      {isTableSelectorOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={closeTableSelector}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-4 backdrop-blur-[2px]"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="table-selector-title"
            initial={{ opacity: 0, scale: 0.96, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-earth/25 bg-ivory shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-earth/15 bg-ivory-50 px-6 py-4">
              <div>
                <h2 id="table-selector-title" className="font-serif text-2xl font-bold text-ink">
                  {table ? 'Change Dining Table' : 'Select Dining Table'}
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {table
                    ? `Currently seated at ${formatTableNumber(table.tableNumber)} (${table.zone}). Your tray items will be preserved.`
                    : 'Choose an available active dining table to bind your tray and place kitchen orders.'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeTableSelector}
                aria-label="Close table selector"
                className="rounded-md p-2 text-ink-muted hover:bg-ivory-200 hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              {isLoading ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {Array.from({ length: 8 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="h-24 animate-pulse rounded-lg border border-earth/10 bg-ivory-200/70"
                    />
                  ))}
                </div>
              ) : isError ? (
                <div
                  role="alert"
                  className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-900"
                >
                  <p className="font-semibold">Could not load active tables</p>
                  <p className="mt-1 text-xs">
                    {error instanceof Error ? error.message : 'Unable to fetch table list.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => void refetch()}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-earth px-3 py-1.5 text-xs font-semibold text-ivory"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Retry
                  </button>
                </div>
              ) : tables.length === 0 ? (
                <div className="rounded-lg border border-dashed border-earth/25 bg-ivory-50 p-8 text-center text-sm text-ink-muted">
                  No active tables are currently available. Please ask restaurant staff for assistance.
                </div>
              ) : (
                <div
                  className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4"
                  role="listbox"
                  aria-label="Available active tables"
                >
                  {tables.map((t) => {
                    const isCurrent = Boolean(
                      table && (table.id === t.id || table.tableNumber === t.tableNumber)
                    );
                    const isSelected = selectedTableId === t.id;
                    const formatted = formatTableNumber(t.tableNumber);

                    return (
                      <button
                        key={t.id}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setSelectedTableId(t.id);
                          setSelectError(null);
                        }}
                        className={`relative flex flex-col items-start justify-between rounded-lg border p-3.5 text-left transition-all ${
                          isSelected
                            ? 'border-earth bg-earth text-ivory shadow-card'
                            : isCurrent
                              ? 'border-amber-gold bg-amber-light/45 text-ink ring-1 ring-amber-gold/50 hover:bg-amber-light/70'
                              : 'border-earth/20 bg-ivory-50 text-ink hover:border-earth/50 hover:bg-ivory-200/70'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-1.5">
                          <span className="font-mono text-sm font-bold">{formatted}</span>
                          {isSelected ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-light" />
                          ) : isCurrent ? (
                            <span className="rounded bg-sage-dark px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ivory">
                              Current
                            </span>
                          ) : null}
                        </div>

                        <div className="mt-2 w-full">
                          <p
                            className={`truncate text-xs font-medium ${
                              isSelected ? 'text-ivory/90' : 'text-ink-muted'
                            }`}
                          >
                            {t.zone}
                          </p>
                          <p
                            className={`mt-1 inline-flex items-center gap-1 text-[11px] ${
                              isSelected ? 'text-ivory/80' : 'text-ink-subtle'
                            }`}
                          >
                            <Users className="h-3 w-3" /> {t.capacity} seats
                            {isCurrent && isSelected ? ' · Current' : ''}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {selectError && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-900"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                  <span>{selectError}</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-earth/15 bg-ivory-50 px-6 py-4">
              <p className="text-xs text-ink-muted">
                {selectedTable
                  ? isSameAsCurrent
                    ? `${formatTableNumber(selectedTable.tableNumber)} is currently active.`
                    : `Switching to ${formatTableNumber(selectedTable.tableNumber)} (${selectedTable.zone})`
                  : 'Select a table from the grid above'}
              </p>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={closeTableSelector}
                  className="rounded-md border border-earth/25 bg-ivory px-4 py-2 text-xs font-semibold text-ink hover:bg-ivory-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  disabled={!selectedTable || isSameAsCurrent || selectMutation.isPending}
                  className="rounded-md bg-earth px-4 py-2 text-xs font-semibold text-ivory transition-colors hover:bg-earth-dark disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {selectMutation.isPending
                    ? 'Confirming...'
                    : selectedTable && !isSameAsCurrent
                      ? `Confirm ${formatTableNumber(selectedTable.tableNumber)}`
                      : 'Confirm Table'}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
