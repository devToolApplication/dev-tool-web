export type RentalStatus = 'RENTING' | 'INSTALLING' | 'READY' | 'DESTROYING' | 'FAILED' | 'RELEASED';
export type RentalReason =
  | 'REQUESTED'
  | 'IDLE'
  | 'ORPHAN'
  | 'MAX_LIFETIME'
  | 'NO_OFFER'
  | 'RENT_ERROR'
  | 'INSTALL_TIMEOUT'
  | 'UNREACHABLE';

export interface Rental {
  readonly id: string;
  readonly llmType: string;
  readonly status: RentalStatus;
  readonly instanceId: number | null;
  readonly reason: RentalReason | null;
  readonly createdAt: string;
  readonly readyAt: string | null;
}
