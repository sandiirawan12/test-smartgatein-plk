import type {
  ApiEnvelope,
  IntegrationLog,
  Ticket,
} from "./types";

async function parseJson<T>(res: Response): Promise<ApiEnvelope<T>> {
  const data = (await res.json()) as ApiEnvelope<T>;
  return data;
}

export async function fetchTickets(params: {
  page?: number;
  per_page?: number;
  status?: string;
  search?: string;
}): Promise<ApiEnvelope<Ticket[]>> {
  const sp = new URLSearchParams();
  if (params.page) sp.set("page", String(params.page));
  if (params.per_page) sp.set("per_page", String(params.per_page));
  if (params.status) sp.set("status", params.status);
  if (params.search) sp.set("search", params.search);

  const res = await fetch(`/api/tickets?${sp.toString()}`, {
    cache: "no-store",
  });
  return parseJson<Ticket[]>(res);
}

export async function createTicket(payload: {
  container_number: string;
  plate_number: string;
  driver_name: string;
  cargo_type?: string;
  notes?: string;
}): Promise<{ status: number; body: ApiEnvelope<Ticket> }> {
  const res = await fetch("/api/tickets", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  return { status: res.status, body: await parseJson<Ticket>(res) };
}

export async function fetchTicketDetail(
  idOrCode: number | string
): Promise<ApiEnvelope<Ticket>> {
  const res = await fetch(`/api/tickets/${encodeURIComponent(String(idOrCode))}`, {
    cache: "no-store",
  });
  return parseJson<Ticket>(res);
}

export async function scanGate(payload: {
  ticket_code: string;
  gate_lane?: string;
  scan_method?: "CAMERA" | "KEYBOARD" | "IMAGE_FILE" | "API";
}): Promise<{
  status: number;
  body: ApiEnvelope<{ ticket: Ticket; integration_logs?: IntegrationLog[] } | null>;
}> {
  const res = await fetch("/api/gate/scan", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  return {
    status: res.status,
    body: await parseJson<{ ticket: Ticket; integration_logs?: IntegrationLog[] } | null>(res),
  };
}

export async function fetchIntegrationLogs(params: {
  page?: number;
  per_page?: number;
  service_name?: string;
  status?: string;
  search?: string;
}): Promise<ApiEnvelope<IntegrationLog[]>> {
  const sp = new URLSearchParams();
  if (params.page) sp.set("page", String(params.page));
  if (params.per_page) sp.set("per_page", String(params.per_page));
  if (params.service_name) sp.set("service_name", params.service_name);
  if (params.status) sp.set("status", params.status);
  if (params.search) sp.set("search", params.search);

  const res = await fetch(`/api/integration-logs?${sp.toString()}`, {
    cache: "no-store",
  });
  return parseJson<IntegrationLog[]>(res);
}

export function getGatePassPdfUrl(id: number | string): string {
  return `/api/tickets/${encodeURIComponent(String(id))}/gate-pass`;
}
