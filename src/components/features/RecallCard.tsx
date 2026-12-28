import { useState } from 'react';
import { AlertTriangle, ChevronRight, ExternalLink, ShieldCheck } from 'lucide-react';
import Card from '../ui/Card';
import Modal from '../ui/Modal';
import { useRecalls } from '../../hooks/useRecalls';
import { formatRecallDate, nhtsaCampaignUrl, parseRecallDate, type Recall } from '../../utils/recalls';
import type { Vehicle } from '../../models';

interface Props {
  vehicle: Vehicle;
  compact?: boolean;
}

export default function RecallCard({ vehicle, compact = false }: Props) {
  const { recalls, unacknowledged, hasDoNotDrive, acknowledge, unacknowledge } = useRecalls(vehicle);
  const [open, setOpen] = useState(false);

  if (unacknowledged.length === 0) return null;

  const accentText = hasDoNotDrive ? 'text-ios-red' : 'text-ios-orange';
  const accentBg = hasDoNotDrive ? 'bg-ios-red/15' : 'bg-ios-orange/15';
  const borderCls = hasDoNotDrive ? 'border-l-4 border-l-ios-red' : 'border-l-4 border-l-ios-orange';

  return (
    <>
      <Card onClick={() => setOpen(true)} className={`relative ${borderCls}`} padding={!compact}>
        <div className={`flex items-center gap-3 ${compact ? 'px-3 py-2.5' : ''}`}>
          <div className={`w-9 h-9 rounded-xl ${accentBg} flex items-center justify-center flex-shrink-0`}>
            <AlertTriangle size={18} className={accentText} />
          </div>
          <div className="min-w-0 flex-1">
            <p className={`text-[10px] font-mono font-bold uppercase tracking-wide ${accentText}`}>
              {hasDoNotDrive ? 'Do Not Drive — Recall' : 'Open NHTSA Recall'}
            </p>
            <p className="text-sm font-semibold text-stone-900 dark:text-amber-50 truncate">
              {unacknowledged.length} active recall{unacknowledged.length === 1 ? '' : 's'} · {unacknowledged[0].component.toLowerCase()}
            </p>
          </div>
          <ChevronRight size={16} className="text-stone-400 dark:text-stone-600 flex-shrink-0" />
        </div>
      </Card>

      <RecallModal
        isOpen={open}
        recalls={recalls}
        unacknowledgedIds={new Set(unacknowledged.map((r) => r.campaignNumber))}
        onAcknowledge={acknowledge}
        onUnacknowledge={unacknowledge}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

function RecallModal({
  isOpen,
  recalls,
  unacknowledgedIds,
  onAcknowledge,
  onUnacknowledge,
  onClose,
}: {
  isOpen: boolean;
  recalls: Recall[];
  unacknowledgedIds: Set<string>;
  onAcknowledge: (id: string) => void;
  onUnacknowledge: (id: string) => void;
  onClose: () => void;
}) {
  const sorted = [...recalls].sort((a, b) => {
    const aOpen = unacknowledgedIds.has(a.campaignNumber);
    const bOpen = unacknowledgedIds.has(b.campaignNumber);
    if (aOpen !== bOpen) return aOpen ? -1 : 1;
    if (a.parkIt !== b.parkIt) return a.parkIt ? -1 : 1;
    return parseRecallDate(b.reportReceivedDate) - parseRecallDate(a.reportReceivedDate);
  });

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="NHTSA Recalls">
      <div className="p-4 space-y-3">
        {sorted.map((r) => (
          <RecallItem
            key={r.campaignNumber}
            recall={r}
            isOpen={unacknowledgedIds.has(r.campaignNumber)}
            onAcknowledge={() => onAcknowledge(r.campaignNumber)}
            onUnacknowledge={() => onUnacknowledge(r.campaignNumber)}
          />
        ))}
        <p className="text-[11px] font-mono text-stone-500 leading-relaxed pt-1">
          Marking a recall resolved syncs across your devices and hides it from the alert banner.
        </p>
      </div>
    </Modal>
  );
}

function RecallItem({
  recall,
  isOpen,
  onAcknowledge,
  onUnacknowledge,
}: {
  recall: Recall;
  isOpen: boolean;
  onAcknowledge: () => void;
  onUnacknowledge: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div
      className={`rounded-xl border ${
        isOpen
          ? `bg-white dark:bg-[#1a140f] border-stone-200 dark:border-[#3a2b1d] border-l-4 ${
              recall.parkIt ? 'border-l-ios-red' : 'border-l-ios-orange'
            }`
          : 'bg-stone-50 dark:bg-[#120e0a] border-stone-200 dark:border-[#2a1f16] opacity-70'
      }`}
    >
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        className="w-full text-left p-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            {recall.parkIt && isOpen && (
              <p className="text-[10px] font-mono font-bold uppercase text-ios-red mb-0.5">
                Do Not Drive
              </p>
            )}
            <p className="text-sm font-semibold text-stone-900 dark:text-amber-50">
              {recall.component}
            </p>
            <p className="text-[11px] font-mono text-stone-500 mt-0.5">
              Campaign {recall.campaignNumber}
              {recall.reportReceivedDate ? ` · ${formatRecallDate(recall.reportReceivedDate)}` : ''}
            </p>
          </div>
          {!isOpen && <ShieldCheck size={16} className="text-ios-green flex-shrink-0 mt-0.5" />}
        </div>
        {expanded && (
          <div className="mt-2.5 space-y-2 text-xs leading-relaxed text-stone-600 dark:text-stone-300">
            <p><strong className="uppercase text-[10px] font-mono text-stone-500 block">Summary</strong>{recall.summary}</p>
            {recall.consequence && (
              <p><strong className="uppercase text-[10px] font-mono text-stone-500 block">Consequence</strong>{recall.consequence}</p>
            )}
            {recall.remedy && (
              <p><strong className="uppercase text-[10px] font-mono text-stone-500 block">Remedy</strong>{recall.remedy}</p>
            )}
          </div>
        )}
      </button>
      <div className="flex items-center gap-2 px-3 pb-3">
        <a
          href={nhtsaCampaignUrl(recall.campaignNumber)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-mono font-bold bg-stone-100 dark:bg-[#120e0a] text-ios-blue"
        >
          <ExternalLink size={12} /> NHTSA
        </a>
        {isOpen ? (
          <button
            type="button"
            onClick={onAcknowledge}
            className="ml-auto px-3 py-1.5 rounded-lg text-xs font-mono font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400"
          >
            Mark Resolved
          </button>
        ) : (
          <button
            type="button"
            onClick={onUnacknowledge}
            className="ml-auto px-3 py-1.5 rounded-lg text-xs font-mono font-bold bg-stone-100 dark:bg-[#120e0a] text-stone-500"
          >
            Re-open
          </button>
        )}
      </div>
    </div>
  );
}
