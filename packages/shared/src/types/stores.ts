import type { StateCode } from '../constants/indian-states';
import type { StoreStatus, StoreType } from '../enums';

export interface StoreItem {
  id: string;
  code: string;
  name: string;
  type: StoreType;
  status: StoreStatus;
  addressLine: string;
  locality: string | null;
  city: string;
  district: string;
  stateCode: StateCode;
  pincode: string | null;
  latitude: number;
  longitude: number;
  openedOn: string | null;
  managerName: string | null;
  managerPhone: string | null;
  areaSqft: number | null;
  monthlyCapacityKg: number | null;
  notes: string | null;
  createdAt: string;
}
