import { http } from './api';
import type { FinanceBi, OperationsBi, PartenairesBi, CoursiersBi } from '../../mobile/packages/shared/src/bi';
import type { GraphesFinance } from './bi/graphesFinance';
export const biApi = {
  finance: (query: string) => http.request<FinanceBi>('GET', '/api/admin/finance/bi?' + query),
  /** 8 semaines + les 8 precedentes : l'ecran decoupe lui-meme 7 jours, 4 et 8 semaines. */
  graphesFinance: () => http.request<GraphesFinance>('GET', '/api/admin/finance/bi/graphes?periode=56'),
  operations: (query: string) => http.request<OperationsBi>('GET', '/api/admin/bi/operations?' + query),
  partenaires: (query: string) => http.request<PartenairesBi>('GET', '/api/admin/bi/partenaires?' + query),
  coursiers: (query: string) => http.request<CoursiersBi>('GET', '/api/admin/bi/coursiers?' + query),
};
