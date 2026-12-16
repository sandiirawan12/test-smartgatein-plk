export type TicketStatus = "PENDING" | "SCANNED_IN";
export type ScanMethod = "CAMERA" | "KEYBOARD" | "IMAGE_FILE" | "API";

export type IntegrationService = "COARRI_WEBHOOK" | "BARRIER_GATE";
export type IntegrationStatus = "QUEUED" | "RETRYING" | "SUCCESS" | "FAILED";

export interface IntegrationLog {
  id: number;
  ticket_id: number;
  correlation_id: string;
  service_name: IntegrationService;
  endpoint: string;
  request_payload: Record<string, unknown>;
  response_payload: Record<string, unknown> | null;
  http_status: number | null;
  status: IntegrationStatus;
  retry_count: number;
  error_message: string | null;
  processed_at: string | null;
  created_at: string;
  updated_at: string;
  ticket?: Pick<
    Ticket,
    "id" | "ticket_code" | "container_number" | "plate_number" | "driver_name" | "status"
  >;
}

export interface Ticket {
  id: number;
  ticket_code: string;
  container_number: string;
  plate_number: string;
  driver_name: string;
  cargo_type: string | null;
  notes: string | null;
  status: TicketStatus;
  gate_lane: string | null;
  scan_method: ScanMethod | null;
  scanned_in_at: string | null;
  created_at: string;
  updated_at: string;
  qr_data_uri?: string;
  integration_logs?: IntegrationLog[];
}

export interface TicketStats {
  total_tickets: number;
  pending_tickets: number;
  scanned_in_tickets: number;
  integration_success: number;
  integration_failed: number;
}

export interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  stats?: TicketStats;
}

export interface ApiEnvelope<T> {
  success: boolean;
  code: string;
  message: string;
  data: T;
  meta?: PaginationMeta;
  errors?: Record<string, string[]>;
}
