import { useGarage } from '../context/GarageContext';

export function useDocuments(_vehicleId?: string) {
  const g = useGarage();
  return {
    documents: g.documents,
    addDocument: g.addDocument,
    updateDocument: g.updateDocument,
    deleteDocument: g.deleteDocument,
  };
}
