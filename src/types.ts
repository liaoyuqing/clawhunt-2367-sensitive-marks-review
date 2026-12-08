export type MarkType = 'pii' | 'commercial' | 'brand' | 'other';
export type MarkSource = 'rule' | 'model' | 'both' | 'manual';
export type MarkStatus = 'pending' | 'kept' | 'deleted' | 'need_license';
export type DispositionAction = 'keep' | 'delete' | 'need_license';

export interface Mark {
  id: string;
  start: number;
  end: number;
  type: MarkType;
  source: MarkSource;
  reason: string;
  confidence: number;
  status: MarkStatus;
  note: string;
  updated_by: string;
  updated_at: string;
}

export interface Transcript {
  project_id: string;
  text: string;
  marks: Mark[];
}

export interface Permissions {
  permissions: string[];
}
