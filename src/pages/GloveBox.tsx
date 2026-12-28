import { useState, useMemo } from 'react';
import { Plus, FileText } from 'lucide-react';
import { useDocuments } from '../hooks/useDocuments';
import type { VehicleDocument } from '../models';
import { formatInputDate, parseLocalDate } from '../utils/formatters';
import DocumentCard from '../components/features/DocumentCard';
import EmptyState from '../components/ui/EmptyState';
import ReceiptUpload from '../components/ui/ReceiptUpload';
import ReceiptViewer from '../components/ui/ReceiptViewer';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import { FormField, Input } from '../components/ui/FormField';
import ConfirmDialog from '../components/ui/ConfirmDialog';

type DocType = VehicleDocument['type'];

const TABS: { value: DocType; label: string }[] = [
  { value: 'insurance', label: 'Insurance' },
  { value: 'registration', label: 'Registration' },
  { value: 'warranty', label: 'Warranty' },
  { value: 'other', label: 'Other' },
];

const EXPIRY_TYPES: DocType[] = ['insurance', 'registration'];

interface DocForm {
  title: string;
  expiresAt: string;
  imageData: string;
  fileName: string | undefined;
}

function emptyDocForm(type: DocType): DocForm {
  return {
    title: TABS.find((t) => t.value === type)?.label ?? '',
    expiresAt: '',
    imageData: '',
    fileName: undefined,
  };
}

type EditingDoc = { mode: 'add' } | { mode: 'edit'; doc: VehicleDocument };

interface Props {
  vehicleId: string;
  onClose: () => void;
}

export default function GloveBox({ vehicleId, onClose }: Props) {
  const { documents, addDocument, updateDocument, deleteDocument } = useDocuments(vehicleId);
  const [activeTab, setActiveTab] = useState<DocType>('insurance');
  const [editingDoc, setEditingDoc] = useState<EditingDoc | null>(null);
  const [docForm, setDocForm] = useState<DocForm>(emptyDocForm('insurance'));
  const [viewingDoc, setViewingDoc] = useState<VehicleDocument | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const tabStats = useMemo(() => {
    const now = Date.now();
    const map = new Map<DocType, { count: number; hasExpiring: boolean }>(
      TABS.map((t) => [t.value, { count: 0, hasExpiring: false }]),
    );
    for (const d of documents) {
      const s = map.get(d.type);
      if (!s) continue;
      s.count++;
      if (!s.hasExpiring && d.expiresAt && (new Date(d.expiresAt).getTime() - now) / 86400000 <= 30) {
        s.hasExpiring = true;
      }
    }
    return map;
  }, [documents]);

  const tabDocs = useMemo(() => documents.filter((d) => d.type === activeTab), [documents, activeTab]);
  const showExpiry = EXPIRY_TYPES.includes(activeTab);
  const activeTabLabel = TABS.find((t) => t.value === activeTab)?.label ?? '';

  const openAdd = () => {
    setDocForm(emptyDocForm(activeTab));
    setEditingDoc({ mode: 'add' });
  };

  const openEdit = (doc: VehicleDocument) => {
    setDocForm({
      title: doc.title,
      expiresAt: doc.expiresAt ? formatInputDate(doc.expiresAt) : '',
      imageData: doc.imageData,
      fileName: doc.fileName,
    });
    setEditingDoc({ mode: 'edit', doc });
  };

  const closeForm = () => setEditingDoc(null);

  const handleSave = async () => {
    if (!docForm.imageData || !docForm.title.trim()) return;
    setSaving(true);
    try {
      const data = {
        vehicleId,
        type: activeTab,
        title: docForm.title.trim(),
        imageData: docForm.imageData,
        fileName: docForm.fileName,
        expiresAt: docForm.expiresAt ? parseLocalDate(docForm.expiresAt) : undefined,
      };
      if (editingDoc?.mode === 'add') await addDocument(data);
      else if (editingDoc?.mode === 'edit') await updateDocument(editingDoc.doc.id, data);
      closeForm();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (editingDoc?.mode === 'edit') {
      await deleteDocument(editingDoc.doc.id);
      closeForm();
    }
    setConfirmDelete(false);
  };

  return (
    <>
      <Modal
        isOpen
        onClose={editingDoc ? closeForm : onClose}
        title={editingDoc ? (editingDoc.mode === 'add' ? `Add ${activeTabLabel}` : 'Edit Document') : 'Documents (GloveBox)'}
        subtitle={`${documents.length} stored`}
      >
        {editingDoc === null && (
          <div className="flex border-b border-stone-200 dark:border-[#2a1f16]">
            {TABS.map((t) => {
              const { count, hasExpiring } = tabStats.get(t.value) ?? { count: 0, hasExpiring: false };
              return (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setActiveTab(t.value)}
                  className={`flex-1 py-2.5 text-xs font-mono font-bold relative whitespace-nowrap transition-colors ${
                    activeTab === t.value
                      ? 'text-ios-blue border-b-2 border-ios-blue'
                      : 'text-stone-500 dark:text-stone-400'
                  }`}
                >
                  {t.label}
                  {count > 0 && <span className="ml-1 opacity-70">{count}</span>}
                  {hasExpiring && (
                    <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-ios-orange" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className="p-4">
          {editingDoc !== null ? (
            <div className="space-y-3.5">
              <FormField label="Title" required>
                <Input
                  value={docForm.title}
                  onChange={(e) => setDocForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g. Auto Insurance Pink Slip"
                />
              </FormField>

              {showExpiry && (
                <FormField label="Expiry Date" hint="Warns when within 30 days">
                  <Input
                    type="date"
                    value={docForm.expiresAt}
                    onChange={(e) => setDocForm((p) => ({ ...p, expiresAt: e.target.value }))}
                  />
                </FormField>
              )}

              <FormField label="Document" required>
                <ReceiptUpload
                  value={docForm.imageData || undefined}
                  fileName={docForm.fileName}
                  onChange={(dataUrl, name) => setDocForm((p) => ({ ...p, imageData: dataUrl, fileName: name }))}
                  onRemove={() => setDocForm((p) => ({ ...p, imageData: '', fileName: undefined }))}
                />
              </FormField>

              <div className="flex items-center gap-2 pt-1">
                {editingDoc.mode === 'edit' && (
                  <Button onClick={() => setConfirmDelete(true)} variant="danger" size="lg">
                    Delete
                  </Button>
                )}
                <Button onClick={closeForm} variant="secondary" size="lg">
                  Cancel
                </Button>
                <Button
                  onClick={handleSave}
                  fullWidth
                  loading={saving}
                  size="lg"
                  disabled={!docForm.imageData || !docForm.title.trim()}
                >
                  Save
                </Button>
              </div>
            </div>
          ) : tabDocs.length === 0 ? (
            <EmptyState
              icon={FileText}
              title={`No ${activeTabLabel} documents`}
              description="Store a photo or PDF of your insurance, registration, or warranty."
              action={{ label: `Add ${activeTabLabel}`, onClick: openAdd }}
            />
          ) : (
            <div className="space-y-3">
              <div className="divide-y divide-stone-200 dark:divide-[#2a1f16] rounded-xl border border-stone-200 dark:border-[#302317] overflow-hidden">
                {tabDocs.map((doc) => (
                  <DocumentCard
                    key={doc.id}
                    doc={doc}
                    onTap={() => setViewingDoc(doc)}
                    onEdit={() => openEdit(doc)}
                  />
                ))}
              </div>
              <Button variant="secondary" fullWidth onClick={openAdd}>
                <Plus size={15} className="mr-1.5" /> Add {activeTabLabel}
              </Button>
            </div>
          )}
        </div>
      </Modal>

      {viewingDoc && (
        <ReceiptViewer
          dataUrl={viewingDoc.imageData}
          fileName={viewingDoc.fileName ?? viewingDoc.title}
          onClose={() => setViewingDoc(null)}
        />
      )}

      <ConfirmDialog
        isOpen={confirmDelete}
        title="Delete Document?"
        message="This removes the document across synced devices."
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}
